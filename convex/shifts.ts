import { v } from 'convex/values';
import { internalMutation, internalQuery, mutation, query } from './_generated/server';
import type { QueryCtx } from './_generated/server';
import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { stepName } from './schema';
import { currentUser, requireUser } from './lib/auth';
import { MAX_HUMAN_XP_PER_SHIFT, humanJoined, recordNight, validNightKey } from './game';
import { cardInputFromShift, safeJson, scoreCard } from './lib/game';

// Shifts powered by the app's own (free-tier) keys are capped per user per day.
// Users who bring their own LLM key are not capped.
const FREE_SHIFTS_PER_DAY = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

async function canRead(ctx: QueryCtx, shift: Doc<'shifts'> | null): Promise<boolean> {
  if (!shift) return false;
  if (shift.isDemo) return true;
  const owner = await currentUser(ctx);
  return owner === shift.owner;
}

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const create = mutation({
  args: {
    pitchText: v.optional(v.string()),
    audioId: v.optional(v.id('_storage')),
    dare: v.optional(v.boolean()),
    nightKey: v.optional(v.string()),
  },
  handler: async (ctx, { pitchText, audioId, dare, nightKey }): Promise<Id<'shifts'>> => {
    const owner = await requireUser(ctx);
    const text = pitchText?.trim();
    if (!text && !audioId) throw new Error('Record a voice note or type your idea first.');
    if (text && text.length > 4000) throw new Error('Keep the pitch under 4000 characters.');

    const own = new Set(
      (
        await ctx.db
          .query('apiKeys')
          .withIndex('by_owner_provider', (q) => q.eq('owner', owner))
          .collect()
      ).map((k) => k.provider as string),
    );
    const hasOwnLlm = ['gemini', 'anthropic', 'openai', 'openrouter'].some((p) => own.has(p));
    // Any step that would fall back to a shared app key makes this a "free crew" shift.
    const needed = ['firecrawl', 'daytona', 'anchorbrowser', ...(audioId ? ['assemblyai'] : [])];
    const usedAppKeys = !hasOwnLlm || needed.some((p) => !own.has(p));
    if (usedAppKeys) {
      const since = Date.now() - DAY_MS;
      const recent = await ctx.db
        .query('shifts')
        .withIndex('by_owner', (q) => q.eq('owner', owner))
        .order('desc')
        .take(50);
      const today = recent.filter((s) => s._creationTime > since && s.usedAppKeys).length;
      if (today >= FREE_SHIFTS_PER_DAY) {
        throw new Error(
          `The free crew works ${FREE_SHIFTS_PER_DAY} shifts a day per person. Add your own keys in Settings (an LLM plus Firecrawl, Daytona and Anchor Browser) for unlimited shifts.`,
        );
      }
    }

    const night = validNightKey(nightKey) ?? new Date().toISOString().slice(0, 10);
    const shiftId = await ctx.db.insert('shifts', {
      owner,
      title: text ? text.slice(0, 60) : 'Voice pitch',
      status: 'queued',
      pitchText: text,
      audioId,
      usedAppKeys,
      dare: dare || undefined,
      nightKey: night,
    });
    await recordNight(ctx, owner, night);
    await ctx.scheduler.runAfter(0, internal.pipeline.run, { shiftId });
    return shiftId;
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const owner = await currentUser(ctx);
    if (!owner) return [];
    const rows = await ctx.db
      .query('shifts')
      .withIndex('by_owner', (q) => q.eq('owner', owner))
      .order('desc')
      .take(50);
    return rows.map((s) => ({
      _id: s._id,
      _creationTime: s._creationTime,
      title: s.title,
      status: s.status,
      currentStep: s.currentStep,
      nightKey: s.nightKey ?? null,
      usedAppKeys: s.usedAppKeys,
      card: cardOf(s),
    }));
  },
});

export const demos = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query('shifts')
      .withIndex('by_demo', (q) => q.eq('isDemo', true))
      .order('desc')
      .take(5);
    return rows.map((s) => ({ _id: s._id, title: s.title, status: s.status, card: cardOf(s) }));
  },
});

export const get = query({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    const shift = await ctx.db.get(shiftId);
    if (!shift || !(await canRead(ctx, shift))) return null;
    const owner = await currentUser(ctx);
    const signups = await ctx.db
      .query('waitlist')
      .withIndex('by_shift', (q) => q.eq('shiftId', shiftId))
      .order('desc')
      .take(20);
    return {
      _id: shift._id,
      _creationTime: shift._creationTime,
      title: shift.title,
      status: shift.status,
      currentStep: shift.currentStep ?? null,
      pitchText: shift.pitchText ?? null,
      transcript: shift.transcript ?? null,
      brief: shift.brief ?? null,
      siteChecks: shift.siteChecks ?? null,
      hasSite: !!shift.siteId,
      testReport: shift.testReport ?? null,
      testPassed: shift.testPassed ?? null,
      screenshotUrl: shift.screenshotId ? await ctx.storage.getUrl(shift.screenshotId) : null,
      liveViewUrl: shift.liveViewUrl ?? null,
      llmLabel: shift.llmLabel ?? null,
      error: shift.error ?? null,
      finishedAt: shift.finishedAt ?? null,
      isDemo: !!shift.isDemo,
      isMine: owner === shift.owner,
      dare: !!shift.dare,
      card: cardOf(shift),
      // Show only a masked form of waitlist emails.
      signups: signups.map((s) => ({
        _id: s._id,
        at: s._creationTime,
        source: s.source,
        email: s.email.replace(/^(.).*(@.*)$/, '$1•••$2'),
      })),
    };
  },
});

export const events = query({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    const shift = await ctx.db.get(shiftId);
    if (!(await canRead(ctx, shift))) return [];
    return await ctx.db
      .query('events')
      .withIndex('by_shift', (q) => q.eq('shiftId', shiftId))
      .order('asc')
      .take(300);
  },
});

export const remove = mutation({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    const owner = await requireUser(ctx);
    const shift = await ctx.db.get(shiftId);
    if (!shift || shift.owner !== owner) throw new Error('Not found');
    if (shift.status === 'running' || shift.status === 'queued') throw new Error('Wait for the shift to finish.');
    for (const e of await ctx.db.query('events').withIndex('by_shift', (q) => q.eq('shiftId', shiftId)).collect()) {
      await ctx.db.delete(e._id);
    }
    for (const w of await ctx.db.query('waitlist').withIndex('by_shift', (q) => q.eq('shiftId', shiftId)).collect()) {
      await ctx.db.delete(w._id);
    }
    for (const id of [shift.audioId, shift.siteId, shift.screenshotId]) if (id) await ctx.storage.delete(id);
    await ctx.db.delete(shiftId);
  },
});

// ---- Server-only helpers used by the pipeline ----

export const load = internalQuery({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    const shift = await ctx.db.get(shiftId);
    if (!shift) return null;
    return {
      ...shift,
      audioUrl: shift.audioId ? await ctx.storage.getUrl(shift.audioId) : null,
    };
  },
});

export const patch = internalMutation({
  args: {
    shiftId: v.id('shifts'),
    fields: v.object({
      title: v.optional(v.string()),
      status: v.optional(v.union(v.literal('queued'), v.literal('running'), v.literal('done'), v.literal('failed'))),
      currentStep: v.optional(stepName),
      transcript: v.optional(v.string()),
      brief: v.optional(v.string()),
      siteId: v.optional(v.id('_storage')),
      siteChecks: v.optional(v.string()),
      testReport: v.optional(v.string()),
      testPassed: v.optional(v.boolean()),
      screenshotId: v.optional(v.id('_storage')),
      liveViewUrl: v.optional(v.string()),
      llmLabel: v.optional(v.string()),
      error: v.optional(v.string()),
      finishedAt: v.optional(v.number()),
    }),
  },
  handler: async (ctx, { shiftId, fields }) => {
    await ctx.db.patch(shiftId, fields);
  },
});

export const log = internalMutation({
  args: {
    shiftId: v.id('shifts'),
    step: stepName,
    kind: v.union(v.literal('start'), v.literal('info'), v.literal('done'), v.literal('skip'), v.literal('error')),
    message: v.string(),
    partner: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert('events', { ...args, message: args.message.slice(0, 2000) });
  },
});

export const watchdog = internalMutation({
  args: { shiftId: v.id('shifts'), step: stepName },
  handler: async (ctx, { shiftId, step }) => {
    const shift = await ctx.db.get(shiftId);
    if (!shift || shift.status !== 'running' || shift.currentStep !== step) return;
    const message = `The ${step} step ran out of time. Start a new shift to try again.`;
    await ctx.db.insert('events', { shiftId, step, kind: 'error', message });
    await ctx.db.patch(shiftId, { status: 'failed', error: message, finishedAt: Date.now() });
  },
});

export const setDemo = internalMutation({
  args: { shiftId: v.id('shifts'), isDemo: v.boolean() },
  handler: async (ctx, { shiftId, isDemo }) => {
    await ctx.db.patch(shiftId, { isDemo });
  },
});

// Public site + waitlist, used by the HTTP routes.
export const siteFor = internalQuery({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    const shift = await ctx.db.get(shiftId);
    return shift?.siteId ? { siteId: shift.siteId } : null;
  },
});

export const joinWaitlist = internalMutation({
  args: { shiftId: v.id('shifts'), email: v.string(), source: v.union(v.literal('tester'), v.literal('visitor')) },
  handler: async (ctx, { shiftId, email, source }) => {
    const shift = await ctx.db.get(shiftId);
    if (!shift?.siteId) return false;
    const existing = await ctx.db
      .query('waitlist')
      .withIndex('by_shift', (q) => q.eq('shiftId', shiftId))
      .take(500);
    if (existing.length >= 500) return false;
    if (existing.some((w) => w.email === email)) return true;
    await ctx.db.insert('waitlist', { shiftId, email, source });
    const visitors = existing.filter((w) => w.source === 'visitor').length;
    if (source === 'visitor' && visitors < MAX_HUMAN_XP_PER_SHIFT) await humanJoined(ctx, shift.owner);
    return true;
  },
});

export const countTesterSignups = internalQuery({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    const rows = await ctx.db
      .query('waitlist')
      .withIndex('by_shift', (q) => q.eq('shiftId', shiftId))
      .take(500);
    return rows.filter((r) => r.source === 'tester').length;
  },
});

// The trading-card view of a shift. Finished shifts carry their awarded score;
// running ones show a live estimate so the card fills in as the crew works.
function cardOf(s: Doc<'shifts'>) {
  const brief = safeJson<{ name?: string; tagline?: string }>(s.brief);
  const input = cardInputFromShift(s);
  const live = scoreCard(input);
  return {
    name: brief?.name ?? s.title,
    tagline: brief?.tagline ?? null,
    ...input,
    score: s.score ?? live.score,
    rarity: s.rarity ?? live.rarity,
    xp: s.xp ?? live.xp,
    final: !!s.awarded,
  };
}
