'use node';

// The night shift. Each step is its own action (Node actions stop at 10 minutes)
// and schedules the next one, so a slow partner never takes down the whole run.

import { v } from 'convex/values';
import { internalAction } from './_generated/server';
import type { ActionCtx } from './_generated/server';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import {
  ask,
  checkInSandbox,
  closeBrowser,
  openBrowser,
  parseJson,
  research,
  resolveKeys,
  runBrowserTask,
  screenshot,
  stripHtmlFence,
  transcribe,
  type CrewKeys,
  type SiteChecks,
  type Source,
} from './crew';

type Step = 'pitch' | 'scout' | 'builder' | 'tester' | 'briefing';

export type Brief = {
  name: string;
  tagline: string;
  problem: string;
  audience: string;
  angle: string;
  pricing: string;
  features: string[];
  competitors: { name: string; url: string; insight: string }[];
  heroHeadline: string;
  heroSubhead: string;
  cta: string;
  sources: { title: string; url: string }[];
  memo?: string;
};

function errText(e: unknown): string {
  return String((e as Error)?.message ?? e).slice(0, 500);
}

async function setup(ctx: ActionCtx, shiftId: Id<'shifts'>, step: Step) {
  const shift = await ctx.runQuery(internal.shifts.load, { shiftId });
  if (!shift) throw new Error('Shift not found');
  const keys = await resolveKeys(await ctx.runQuery(internal.keys.encryptedFor, { owner: shift.owner }));
  await ctx.runMutation(internal.shifts.patch, { shiftId, fields: { status: 'running', currentStep: step } });
  // If this action dies at the 10-minute limit, nothing else marks the shift
  // failed. The watchdog does, unless the shift has moved on by then.
  await ctx.scheduler.runAfter(11 * 60 * 1000, internal.shifts.watchdog, { shiftId, step });
  const log = (kind: 'start' | 'info' | 'done' | 'skip' | 'error', message: string, partner?: string) =>
    ctx.runMutation(internal.shifts.log, { shiftId, step, kind, message, partner });
  return { shift, keys, log };
}

async function fail(ctx: ActionCtx, shiftId: Id<'shifts'>, step: Step, e: unknown) {
  const message = errText(e);
  await ctx.runMutation(internal.shifts.log, { shiftId, step, kind: 'error', message });
  await ctx.runMutation(internal.shifts.patch, {
    shiftId,
    fields: { status: 'failed', error: message, finishedAt: Date.now() },
  });
}

function whose(k: { own: boolean }) {
  return k.own ? 'your key' : 'the free crew key';
}

function llmLabel(keys: CrewKeys, model: string, provider: string = keys.llm.provider) {
  return `${provider}/${model} (${whose(keys.llm)})`;
}

// ---- 1. Pitch: voice note -> text (AssemblyAI) ----
export const run = internalAction({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    try {
      const { shift, keys, log } = await setup(ctx, shiftId, 'pitch');
      await log('start', 'Clocking in. Reading your pitch.');
      let transcript = shift.pitchText ?? '';
      if (shift.audioUrl) {
        const aai = keys.partners.assemblyai;
        if (!aai) throw new Error('No AssemblyAI key to transcribe the voice note. Add one in Settings or type the pitch.');
        await log('info', `Transcribing your voice note with ${whose(aai)}.`, 'AssemblyAI');
        transcript = await transcribe(aai.key, shift.audioUrl);
        if (!transcript) throw new Error('The voice note had no speech in it.');
        await log('done', `Heard: "${transcript.slice(0, 220)}${transcript.length > 220 ? '…' : ''}"`, 'AssemblyAI');
      } else {
        await log('done', 'Typed pitch received.');
      }
      await ctx.runMutation(internal.shifts.patch, { shiftId, fields: { transcript } });
      await ctx.scheduler.runAfter(0, internal.pipeline.scout, { shiftId });
    } catch (e) {
      await fail(ctx, shiftId, 'pitch', e);
    }
  },
});

// ---- 2. Scout: Firecrawl research + Mastra synthesis ----
export const scout = internalAction({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    try {
      const { shift, keys, log } = await setup(ctx, shiftId, 'scout');
      const pitch = shift.transcript ?? shift.pitchText ?? '';
      await log('start', 'Scout is sizing up the idea.', 'Mastra');

      const plan = await ask(
        keys,
        'scout',
        `A founder pitched this idea before bed:\n"""${pitch}"""\n\n` +
          'Return only JSON: {"workingName": string, "oneLiner": string, "queries": [string, string]} ' +
          'where queries are two web searches that would find the closest existing competitors.',
      );
      const p = parseJson<{ workingName: string; oneLiner: string; queries: string[] }>(plan.text);
      await ctx.runMutation(internal.shifts.patch, {
        shiftId,
        fields: { title: p.workingName || shift.title, llmLabel: llmLabel(keys, plan.model, plan.provider) },
      });
      await log('info', `Working name: ${p.workingName}. ${p.oneLiner}`, 'Mastra');

      let sources: Source[] = [];
      const fc = keys.partners.firecrawl;
      if (fc) {
        await log('info', `Searching the web for competitors with ${whose(fc)}: ${p.queries.join(' · ')}`, 'Firecrawl');
        try {
          sources = await research(fc.key, p.queries);
          await log('done', `Read ${sources.length} pages: ${sources.map((s) => new URL(s.url).hostname).join(', ')}`, 'Firecrawl');
        } catch (e) {
          await log('error', `Web research failed, continuing without it: ${errText(e)}`, 'Firecrawl');
        }
      } else {
        await log('skip', 'No Firecrawl key, so Scout works from the pitch alone.', 'Firecrawl');
      }

      const corpus = sources.map((s, i) => `[${i + 1}] ${s.title} (${s.url})\n${s.markdown}`).join('\n\n---\n\n');
      const briefRes = await ask(
        keys,
        'scout',
        `Idea: """${pitch}"""\nWorking name: ${p.workingName}\n\n` +
          (corpus ? `Competitor pages you read:\n${corpus}\n\n` : 'No web sources were available.\n\n') +
          'Return only JSON with this shape: {"name": string, "tagline": string, "problem": string, "audience": string, ' +
          '"angle": string (how we beat the competitors), "pricing": string, "features": [string, string, string], ' +
          '"competitors": [{"name": string, "url": string, "insight": string}] (only ones from the sources), ' +
          '"heroHeadline": string (max 8 words), "heroSubhead": string (max 25 words), "cta": string (max 4 words)}',
      );
      const brief = parseJson<Brief>(briefRes.text);
      brief.sources = sources.map((s) => ({ title: s.title, url: s.url }));
      brief.competitors = (brief.competitors ?? []).filter((c) => sources.some((s) => s.url.includes(new URL(c.url, 'https://x.y').hostname)));
      await ctx.runMutation(internal.shifts.patch, { shiftId, fields: { title: brief.name || p.workingName, brief: JSON.stringify(brief) } });
      await log('done', `Brief ready: ${brief.name} — ${brief.tagline}`, 'Mastra');
      await ctx.scheduler.runAfter(0, internal.pipeline.builder, { shiftId });
    } catch (e) {
      await fail(ctx, shiftId, 'scout', e);
    }
  },
});

function waitlistScript(endpoint: string): string {
  return `<script>
(function(){
  var f=document.getElementById('waitlist'); if(!f) return;
  f.addEventListener('submit', async function(e){
    e.preventDefault();
    var i=f.querySelector('input[name="email"]'); var b=f.querySelector('button,[type="submit"]');
    var msg=document.getElementById('waitlist-success');
    if(!msg){ msg=document.createElement('p'); msg.id='waitlist-success'; msg.setAttribute('role','status'); msg.style.marginTop='12px'; f.after(msg); }
    if(b) b.disabled=true;
    try{
      var r=await fetch(${JSON.stringify(endpoint)},{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:i?i.value:''})});
      var j=await r.json();
      msg.textContent = j.ok ? "You're on the list! We'll email you at launch." : (j.error || 'Something went wrong, try again.');
      msg.hidden=false; if(j.ok) f.reset();
    }catch(err){ msg.textContent='Network error, try again.'; msg.hidden=false; }
    if(b) b.disabled=false;
  });
})();
</script>`;
}

// ---- 3. Builder: Mastra writes the page, Daytona checks it ----
export const builder = internalAction({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    try {
      const { shift, keys, log } = await setup(ctx, shiftId, 'builder');
      const brief = JSON.parse(shift.brief ?? '{}') as Brief;
      await log('start', `Builder is writing the ${brief.name} landing page.`, 'Mastra');

      const res = await ask(
        keys,
        'builder',
        `Build the landing page for this startup:\n${JSON.stringify(brief, null, 2)}\n\n` +
          'Requirements:\n' +
          '- One complete HTML document starting with <!doctype html>. Inline CSS only, no external CSS or JS, no images except inline SVG.\n' +
          '- A distinctive, modern look that suits the product (pick a palette and font stack), responsive down to 360px wide.\n' +
          '- Sections: hero (exactly one h1 with the heroHeadline, subhead, CTA), problem, three features, how we differ from competitors, pricing, FAQ (3 items), footer.\n' +
          '- A waitlist form: <form id="waitlist"> containing <input type="email" name="email" required> and a submit button labeled with the cta. Put it in the hero and do not add any script for it.\n' +
          '- Include <meta name="viewport" content="width=device-width, initial-scale=1"> and a <title>.\n' +
          '- Keep it under 60 KB. Reply with the HTML only.',
      );
      let html = stripHtmlFence(res.text);
      if (!/<form[^>]+id=["']waitlist["']/i.test(html)) throw new Error('Builder forgot the waitlist form');
      const site = process.env.CONVEX_SITE_URL;
      const script = waitlistScript(`${site}/w/${shiftId}`);
      html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${script}\n</body>`) : html + script;
      await log('info', `Page written (${Math.round(html.length / 1024)} KB).`, 'Mastra');

      const dt = keys.partners.daytona;
      if (dt) {
        await log('info', `Spinning up a Daytona sandbox with ${whose(dt)} to check the page.`, 'Daytona');
        try {
          const checks: SiteChecks = await checkInSandbox(dt.key, html);
          const failed = checks.checks.filter((c) => !c.ok).map((c) => c.name);
          await ctx.runMutation(internal.shifts.patch, { shiftId, fields: { siteChecks: JSON.stringify(checks) } });
          await log(
            failed.length ? 'info' : 'done',
            `Sandbox checks: ${checks.passed}/${checks.total} passed${failed.length ? ` (failed: ${failed.join(', ')})` : ''}. Ran on ${checks.node ?? 'node'}.`,
            'Daytona',
          );
        } catch (e) {
          await log('error', `Sandbox check failed, shipping anyway: ${errText(e)}`, 'Daytona');
        }
      } else {
        await log('skip', 'No Daytona key, so the sandbox check is skipped.', 'Daytona');
      }

      const siteId = await ctx.storage.store(new Blob([html], { type: 'text/html' }));
      await ctx.runMutation(internal.shifts.patch, { shiftId, fields: { siteId } });
      await log('done', `Live preview: ${site}/s/${shiftId}`, 'Convex');
      await ctx.scheduler.runAfter(0, internal.pipeline.tester, { shiftId });
    } catch (e) {
      await fail(ctx, shiftId, 'builder', e);
    }
  },
});

// ---- 4. Tester: a real cloud browser joins the waitlist (Anchor Browser) ----
export const tester = internalAction({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    try {
      const { keys, log } = await setup(ctx, shiftId, 'tester');
      const ab = keys.partners.anchorbrowser;
      if (!ab) {
        await log('skip', 'No Anchor Browser key, so nobody test-drove the page.', 'Anchor Browser');
      } else {
        const url = `${process.env.CONVEX_SITE_URL}/s/${shiftId}`;
        const email = `crew+${shiftId.slice(-6)}@nightshift.test`;
        await log('start', `Opening a cloud browser with ${whose(ab)}.`, 'Anchor Browser');
        const session = await openBrowser(ab.key);
        try {
          if (session.liveViewUrl) await ctx.runMutation(internal.shifts.patch, { shiftId, fields: { liveViewUrl: session.liveViewUrl } });
          await log('info', 'Tester is visiting the page and joining the waitlist.', 'Anchor Browser');
          const result = await runBrowserTask(ab.key, session.id, url, email);
          const shot = await screenshot(ab.key, session.id).catch(() => null);
          const screenshotId = shot ? await ctx.storage.store(shot) : undefined;
          const signups = await ctx.runQuery(internal.shifts.countTesterSignups, { shiftId });
          const passed = result.success && signups > 0;
          await ctx.runMutation(internal.shifts.patch, {
            shiftId,
            fields: { testReport: result.message, testPassed: passed, screenshotId, liveViewUrl: '' },
          });
          await log(
            passed ? 'done' : 'error',
            passed
              ? `Signup worked end to end. Tester says: ${result.message}`
              : `Signup did not land (${signups} recorded). Tester says: ${result.message}`,
            'Anchor Browser',
          );
        } finally {
          await closeBrowser(ab.key, session.id);
        }
      }
      await ctx.scheduler.runAfter(0, internal.pipeline.briefing, { shiftId });
    } catch (e) {
      // A failed test should not lose the night's work: log it and still brief the founder.
      await ctx.runMutation(internal.shifts.log, { shiftId, step: 'tester', kind: 'error', message: errText(e), partner: 'Anchor Browser' });
      await ctx.runMutation(internal.shifts.patch, { shiftId, fields: { liveViewUrl: '' } });
      await ctx.scheduler.runAfter(0, internal.pipeline.briefing, { shiftId });
    }
  },
});

// ---- 5. Briefing: the morning memo ----
export const briefing = internalAction({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    try {
      const { shift, keys, log } = await setup(ctx, shiftId, 'briefing');
      const brief = JSON.parse(shift.brief ?? '{}') as Brief;
      await log('start', 'Herald is writing your morning briefing.', 'Mastra');
      const res = await ask(
        keys,
        'herald',
        `Write the founder's morning briefing (max 120 words, plain text, no markdown headings) for ${brief.name}.\n` +
          `Brief: ${JSON.stringify({ tagline: brief.tagline, angle: brief.angle, pricing: brief.pricing, competitors: brief.competitors })}\n` +
          `Page checks: ${shift.siteChecks ?? 'not run'}\n` +
          `Browser test: ${shift.testPassed === undefined ? 'not run' : shift.testPassed ? 'passed' : 'failed'} — ${shift.testReport ?? ''}\n` +
          'Start with a one-line verdict, then what the crew did, then three next moves as "1.", "2.", "3.".',
      );
      brief.memo = res.text.trim();
      await ctx.runMutation(internal.shifts.patch, {
        shiftId,
        fields: { brief: JSON.stringify(brief), status: 'done', finishedAt: Date.now() },
      });
      await log('done', 'Shift complete. Good morning.', 'Mastra');
      const card = await ctx.runMutation(internal.game.award, { shiftId });
      if (card) await log('info', `Card minted: ${card.rarity} · score ${card.score} · +${card.xp} XP`, 'Convex');
    } catch (e) {
      await fail(ctx, shiftId, 'briefing', e);
    }
  },
});
