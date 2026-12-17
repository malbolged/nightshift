'use node';

// The night crew: key resolution, the Mastra agents, and partner clients.
// No Convex functions live here; pipeline.ts calls these helpers.

import { Agent } from '@mastra/core/agent';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAI } from '@ai-sdk/openai';
import Firecrawl, { type Document } from '@mendable/firecrawl-js';
import { AssemblyAI } from 'assemblyai';
import { Daytona } from '@daytona/sdk';
import { decryptSecret } from './lib/crypto';

export type LlmProvider = 'gemini' | 'anthropic' | 'openai' | 'openrouter';
type Partner = 'assemblyai' | 'firecrawl' | 'daytona' | 'anchorbrowser';

type LlmChoice = { provider: LlmProvider; key: string; models: string[]; own: boolean };

export type CrewKeys = {
  llm: LlmChoice;
  // Tried in order after `llm` runs out. Only the free crew has these.
  fallbacks: LlmChoice[];
  partners: Partial<Record<Partner, { key: string; own: boolean }>>;
};

const DEFAULT_MODELS: Record<LlmProvider, string[]> = {
  // Each Gemini model has its own free-tier daily quota, so a longer list
  // keeps the free crew working after the first model runs out.
  gemini: ['gemini-4-hydrogen', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'],
  anthropic: ['claude-sonnet-5-5'],
  openai: ['gpt-5.5'],
  openrouter: ['openrouter/auto'],
};

// OpenRouter's free models, used by the free crew once Gemini's daily quota is
// gone. `openrouter/free` picks whichever free model is up.
const FREE_FALLBACK_MODELS = ['openrouter/free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'z-ai/glm-5.3:free'];

const APP_ENV: Record<Partner, string> = {
  assemblyai: 'ASSEMBLYAI_API_KEY',
  firecrawl: 'FIRECRAWL_API_KEY',
  daytona: 'DAYTONA_API_KEY',
  anchorbrowser: 'ANCHORBROWSER_API_KEY',
};

type EncryptedKeys = {
  keys: { provider: string; ciphertext: string; iv: string; model: string | null }[];
  llmProvider: LlmProvider | null;
};

// A user's own key always wins; the app's key is the fallback.
export async function resolveKeys(enc: EncryptedKeys): Promise<CrewKeys> {
  const own = new Map<string, { key: string; model: string | null }>();
  for (const k of enc.keys) {
    try {
      own.set(k.provider, { key: await decryptSecret(k.ciphertext, k.iv), model: k.model });
    } catch {
      // Unreadable key (secret rotated): ignore it and fall back.
    }
  }

  const llmOrder: LlmProvider[] = ['gemini', 'anthropic', 'openai', 'openrouter'];
  const preferred = enc.llmProvider && own.has(enc.llmProvider) ? enc.llmProvider : llmOrder.find((p) => own.has(p));

  let llm: LlmChoice;
  const fallbacks: LlmChoice[] = [];
  if (preferred) {
    const k = own.get(preferred)!;
    llm = { provider: preferred, key: k.key, models: k.model ? [k.model] : DEFAULT_MODELS[preferred], own: true };
  } else {
    const appKey = process.env.GEMINI_API_KEY;
    if (!appKey) throw new Error('No LLM key: add one in Settings.');
    llm = { provider: 'gemini', key: appKey, models: DEFAULT_MODELS.gemini, own: false };
    const orKey = process.env.OPENROUTER_API_KEY;
    if (orKey) fallbacks.push({ provider: 'openrouter', key: orKey, models: FREE_FALLBACK_MODELS, own: false });
  }

  const partners: CrewKeys['partners'] = {};
  for (const p of Object.keys(APP_ENV) as Partner[]) {
    const mine = own.get(p);
    if (mine) partners[p] = { key: mine.key, own: true };
    else if (process.env[APP_ENV[p]]) partners[p] = { key: process.env[APP_ENV[p]]!, own: false };
  }
  return { llm, fallbacks, partners };
}

function modelFor(provider: LlmProvider, key: string, id: string) {
  switch (provider) {
    case 'gemini':
      return createGoogleGenerativeAI({ apiKey: key })(id);
    case 'anthropic':
      return createAnthropic({ apiKey: key })(id);
    case 'openai':
      return createOpenAI({ apiKey: key })(id);
    case 'openrouter':
      return createOpenAI({ apiKey: key, baseURL: 'https://openrouter.ai/api/v1' }).chat(id);
  }
}

export const CREW = {
  scout: {
    name: 'Scout',
    instructions:
      'You are Scout, the market researcher on an overnight startup crew. You are concrete, skeptical and brief. ' +
      'You only state facts that appear in the sources you are given, and you say so when evidence is thin.',
  },
  builder: {
    name: 'Builder',
    instructions:
      'You are Builder, a senior front-end engineer and conversion copywriter. You ship a single, polished, ' +
      'responsive HTML landing page that loads fast and works without a build step.',
  },
  herald: {
    name: 'Herald',
    instructions:
      'You are Herald, the chief of staff who writes the founder a short morning briefing. Plain words, no hype, ' +
      'lead with the verdict, then what happened, then the next three moves.',
  },
} as const;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Ask one crew member. Tries each configured model in turn:
// - out of daily quota: skipped, and remembered for an hour;
// - busy (503/429): one short retry, then the next model;
// - hung or blank: the call is cut at the crew member's limit and the model is benched
//   for 10 minutes so the next ask doesn't wait on it again.
// Each crew member has a time budget per ask that keeps its step inside the
// 10-minute action limit (Scout asks twice; Builder writes a whole page).
const LIMITS: Record<keyof typeof CREW, { budget: number; call: number }> = {
  scout: { budget: 4 * 60_000, call: 90_000 },
  builder: { budget: 7.5 * 60_000, call: 200_000 },
  herald: { budget: 5 * 60_000, call: 100_000 },
};
const benched = new Map<string, number>();

export async function ask(
  keys: CrewKeys,
  who: keyof typeof CREW,
  prompt: string,
): Promise<{ text: string; model: string; provider: LlmProvider }> {
  const { budget, call } = LIMITS[who];
  const deadline = Date.now() + budget;
  let lastError: unknown;
  let allQuota = true;
  // Benching is per key: the free crew running dry never blocks someone's own key.
  const all = [keys.llm, ...keys.fallbacks].flatMap((c) =>
    c.models.map((id) => ({ c, id, slot: `${c.own ? `own:${c.key.slice(-4)}` : 'free'}:${c.provider}:${id}` })),
  );
  const fresh = all.filter((m) => (benched.get(m.slot) ?? 0) < Date.now());
  const plan = fresh.length ? fresh : all;
  outer: for (const { c, id, slot } of plan) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = deadline - Date.now();
      if (left < 5000) break outer;
      const started = Date.now();
      try {
        const agent = new Agent({
          id: `nightshift-${who}`,
          name: CREW[who].name,
          instructions: CREW[who].instructions,
          model: [{ model: modelFor(c.provider, c.key, id), maxRetries: 0 }],
        });
        const res = await agent.generate(prompt, { abortSignal: AbortSignal.timeout(Math.min(call, left)) });
        if (res.text?.trim()) return { text: res.text, model: id, provider: c.provider };
        // An aborted call can resolve with no text instead of throwing.
        throw new Error(Date.now() - started >= Math.min(call, left) - 1000 ? 'Timed out' : 'Empty response');
      } catch (e) {
        lastError = e;
        const msg = String((e as Error)?.message ?? e);
        if (/per ?day|exceeded your current quota|insufficient_quota|credit balance|free-models-per-day/i.test(msg)) {
          benched.set(slot, Date.now() + 60 * 60 * 1000);
          continue outer;
        }
        allQuota = false;
        if (/timed out|timeout|aborted|empty response/i.test(msg)) {
          benched.set(slot, Date.now() + 10 * 60 * 1000);
          continue outer;
        }
        if (!/high demand|overloaded|429|503|rate|unavailable/i.test(msg)) continue outer;
        await sleep(2500);
      }
    }
  }
  if (allQuota && lastError) {
    throw new Error(
      keys.llm.own
        ? `${CREW[who].name} could not run: your ${keys.llm.provider} key is out of quota.`
        : `${CREW[who].name} could not run: the free crew used up today's model quota. Add your own key on the Keys page, or try again tomorrow.`,
    );
  }
  throw new Error(`${CREW[who].name} could not reach the model: ${String((lastError as Error)?.message ?? lastError ?? 'out of time').slice(0, 300)}`);
}

// Pull the first JSON object out of a model reply.
export function parseJson<T>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The model did not return JSON');
  return JSON.parse(body.slice(start, end + 1)) as T;
}

export function stripHtmlFence(text: string): string {
  const fenced = text.match(/```(?:html)?\s*([\s\S]*?)```/);
  const body = (fenced ? fenced[1] : text).trim();
  const start = body.search(/<!doctype html|<html/i);
  return start >= 0 ? body.slice(start) : body;
}

// ---- AssemblyAI ----
export async function transcribe(key: string, audioUrl: string): Promise<string> {
  const client = new AssemblyAI({ apiKey: key });
  const t = await client.transcripts.transcribe({
    audio: audioUrl,
    speech_models: ['assemblyai-stt-3-7', 'universal-2'],
  });
  if (t.status === 'error') throw new Error(t.error ?? 'Transcription failed');
  return (t.text ?? '').trim();
}

// ---- Firecrawl ----
export type Source = { url: string; title: string; markdown: string };

export async function research(key: string, queries: string[]): Promise<Source[]> {
  const firecrawl = new Firecrawl({ apiKey: key });
  const seen = new Set<string>();
  const out: Source[] = [];
  for (const q of queries.slice(0, 2)) {
    const res = await firecrawl.search(q, { limit: 3, scrapeOptions: { formats: ['markdown'] } });
    for (const item of res.web ?? []) {
      const d = item as Document & { url?: string; title?: string; description?: string };
      const url = d.metadata?.sourceURL ?? d.url;
      if (!url || seen.has(url)) continue;
      seen.add(url);
      out.push({
        url,
        title: d.metadata?.title ?? d.title ?? url,
        markdown: (d.markdown ?? d.description ?? '').slice(0, 2500),
      });
    }
  }
  return out.slice(0, 5);
}

// ---- Daytona ----
// Runs the generated page through a dependency-free checker inside a sandbox.
const CHECKER = `
const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const has = (re) => re.test(html);
const checks = [
  ['doctype', has(/<!doctype html>/i)],
  ['title', has(/<title>[^<]{3,}<\\/title>/i)],
  ['viewport meta', has(/<meta[^>]+name=["']viewport["']/i)],
  ['waitlist form', has(/<form[^>]+id=["']waitlist["']/i)],
  ['email input', has(/<input[^>]+name=["']email["']/i)],
  ['single h1', (html.match(/<h1[\\s>]/gi) || []).length === 1],
  ['images have alt', !/<img(?![^>]*\\balt=)[^>]*>/i.test(html)],
  ['under 120 KB', Buffer.byteLength(html) < 120000],
];
const passed = checks.filter((c) => c[1]).length;
console.log(JSON.stringify({ passed, total: checks.length, checks: checks.map(([name, ok]) => ({ name, ok })), bytes: Buffer.byteLength(html), node: process.version }));
`;

export type SiteChecks = { passed: number; total: number; checks: { name: string; ok: boolean }[]; bytes: number; node?: string };

export async function checkInSandbox(key: string, html: string): Promise<SiteChecks> {
  const daytona = new Daytona({ apiKey: key });
  const sandbox = await daytona.v0.create({ language: 'typescript', autoStopInterval: 5, autoDeleteInterval: 10 }, { timeout: 120 });
  try {
    await sandbox.fs.uploadFile(Buffer.from(html, 'utf8'), 'index.html');
    await sandbox.fs.uploadFile(Buffer.from(CHECKER, 'utf8'), 'check.js');
    const res = await sandbox.process.executeCommand('node check.js', undefined, undefined, 60);
    if (res.exitCode !== 0) throw new Error(`Checker exited ${res.exitCode}: ${res.result.slice(0, 300)}`);
    const line = res.result.trim().split('\n').pop() ?? '{}';
    return JSON.parse(line) as SiteChecks;
  } finally {
    await sandbox.delete().catch(() => undefined);
  }
}

// ---- Anchor Browser ----
const ANCHOR = 'https://api.anchorbrowser.io';

function anchorError(e: string | { message: string } | undefined): string | null {
  if (!e) return null;
  return typeof e === 'string' ? e : e.message;
}

export async function openBrowser(key: string): Promise<{ id: string; liveViewUrl: string | null }> {
  const res = await fetch(`${ANCHOR}/v1/sessions`, {
    method: 'POST',
    headers: { 'anchor-api-key': key, 'Content-Type': 'application/json' },
    body: '{}',
  });
  const body = (await res.json().catch(() => ({}))) as { data?: { id: string; live_view_url?: string }; error?: string | { message: string } };
  if (!res.ok || !body.data) throw new Error(`Anchor Browser: ${anchorError(body.error) ?? `session failed (HTTP ${res.status})`}`);
  return { id: body.data.id, liveViewUrl: body.data.live_view_url ?? null };
}

export async function runBrowserTask(
  key: string,
  sessionId: string,
  url: string,
  email: string,
): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`${ANCHOR}/v1/tools/perform-web-task?sessionId=${encodeURIComponent(sessionId)}`, {
    method: 'POST',
    headers: { 'anchor-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url,
      max_steps: 25,
      prompt:
        `You are testing a new startup landing page. Read the headline. Find the waitlist form, type ${email} ` +
        'into the email field and submit it. Report whether a confirmation message appeared, quote it, and note ' +
        'anything broken or confusing on the page in one sentence.',
      output_schema: {
        type: 'object',
        properties: { success: { type: 'boolean' }, message: { type: 'string' } },
        required: ['success', 'message'],
      },
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { data?: { result?: unknown }; error?: string | { message: string } };
  if (!res.ok) throw new Error(`Anchor Browser: ${anchorError(body.error) ?? `task failed (HTTP ${res.status})`}`);
  let result: unknown = body.data?.result;
  if (result && typeof result === 'object' && 'result' in (result as object)) result = (result as { result: unknown }).result;
  if (typeof result === 'string') {
    const raw: string = result;
    try {
      result = JSON.parse(raw);
    } catch {
      return { success: /success|confirm|thank|on the list/i.test(raw), message: raw.slice(0, 500) };
    }
  }
  const r = (result ?? {}) as { success?: boolean; message?: string };
  return { success: !!r.success, message: String(r.message ?? 'No report').slice(0, 500) };
}

export async function screenshot(key: string, sessionId: string): Promise<Blob | null> {
  const res = await fetch(`${ANCHOR}/v1/sessions/${encodeURIComponent(sessionId)}/screenshot`, {
    headers: { 'anchor-api-key': key },
  });
  if (!res.ok) return null;
  return new Blob([await res.arrayBuffer()], { type: res.headers.get('content-type') ?? 'image/png' });
}

export async function closeBrowser(key: string, sessionId: string): Promise<void> {
  await fetch(`${ANCHOR}/v1/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
    headers: { 'anchor-api-key': key },
  }).catch(() => undefined);
}
