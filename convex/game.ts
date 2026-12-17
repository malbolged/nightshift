import { v } from 'convex/values';
import { internalMutation, query, type MutationCtx } from './_generated/server';
import type { Doc, Id } from './_generated/dataModel';
import { currentUser } from './lib/auth';
import {
  BADGES,
  MAX_NIGHT_OFF,
  NIGHT_KEY,
  XP_PER_HUMAN_SIGNUP,
  cardInputFromShift,
  dayNumber,
  rankFor,
  scoreCard,
  type BadgeId,
} from './lib/game';

const FREE_SHIFTS_PER_DAY = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

async function profileFor(ctx: MutationCtx, owner: string): Promise<Doc<'profiles'>> {
  const found = await ctx.db
    .query('profiles')
    .withIndex('by_owner', (q) => q.eq('owner', owner))
    .unique();
  if (found) return found;
  const id = await ctx.db.insert('profiles', {
    owner,
    xp: 0,
    cards: 0,
    humans: 0,
    streak: 0,
    bestStreak: 0,
    nightOff: 0,
    badges: [],
  });
  return (await ctx.db.get(id))!;
}

function withBadges(p: Doc<'profiles'>, ids: BadgeId[]) {
  const have = new Set(p.badges.map((b) => b.id));
  const added = ids.filter((id) => !have.has(id));
  return [...p.badges, ...added.map((id) => ({ id, at: Date.now() }))];
}

// Called from shifts.create. Any pitch keeps the streak alive, even before the
// crew finishes: the lowest bar that still means "you showed up tonight".
export async function recordNight(ctx: MutationCtx, owner: string, nightKey: string) {
  const p = await profileFor(ctx, owner);
  let { streak, nightOff } = p;
  if (p.lastNight !== nightKey) {
    const gap = p.lastNight ? dayNumber(nightKey) - dayNumber(p.lastNight) : Infinity;
    if (gap < 0) return; // clock went backwards; ignore
    if (gap === 1) streak += 1;
    else if (gap === 2 && nightOff > 0) {
      // One missed night, covered by a Night Off pass.
      nightOff -= 1;
      streak += 1;
    } else streak = 1;
    // Every 7th night in a row earns a Night Off pass, up to the cap.
    if (streak % 7 === 0) nightOff = Math.min(MAX_NIGHT_OFF, nightOff + 1);
  }
  const tonight = await ctx.db
    .query('shifts')
    .withIndex('by_owner', (q) => q.eq('owner', owner))
    .order('desc')
    .take(20);
  // Runs after the new shift is inserted, so it is already in this count.
  const pitchesTonight = tonight.filter((s) => s.nightKey === nightKey).length;
  const earned: BadgeId[] = [];
  if (streak >= 3) earned.push('three_moons');
  if (streak >= 7) earned.push('full_week');
  if (pitchesTonight >= 3) earned.push('hat_trick');
  await ctx.db.patch(p._id, {
    streak,
    nightOff,
    bestStreak: Math.max(p.bestStreak, streak),
    lastNight: p.lastNight && dayNumber(p.lastNight) > dayNumber(nightKey) ? p.lastNight : nightKey,
    badges: withBadges(p, earned),
  });
}

// The single place a finished shift turns into XP, a card and badges.
// Safe to call twice: `awarded` makes it a no-op the second time.
export const award = internalMutation({
  args: { shiftId: v.id('shifts') },
  handler: async (ctx, { shiftId }) => {
    const shift = await ctx.db.get(shiftId);
    if (!shift || shift.status !== 'done' || shift.awarded) return null;
    const card = scoreCard(cardInputFromShift(shift));
    await ctx.db.patch(shiftId, { awarded: true, xp: card.xp, score: card.score, rarity: card.rarity });

    const p = await profileFor(ctx, shift.owner);
    const input = cardInputFromShift(shift);
    const earned: BadgeId[] = ['first_light'];
    if (input.voice) earned.push('night_voice');
    if (input.checksTotal > 0 && input.checksPassed === input.checksTotal) earned.push('clean_build');
    if (input.competitors >= 5) earned.push('crowded_room');
    if (input.dare) earned.push('dare_devil');
    if (shift.llmLabel?.includes('(your key)')) earned.push('own_brain');
    if (card.rarity === 'epic' || card.rarity === 'legendary') earned.push('shiny');
    if (p.cards + 1 >= 10) earned.push('deck_10');
    await ctx.db.patch(p._id, { xp: p.xp + card.xp, cards: p.cards + 1, badges: withBadges(p, earned) });
    return card;
  },
});

// A stranger (not the crew's tester) joined one of this owner's waitlists.
export async function humanJoined(ctx: MutationCtx, owner: string) {
  const p = await profileFor(ctx, owner);
  await ctx.db.patch(p._id, {
    xp: p.xp + XP_PER_HUMAN_SIGNUP,
    humans: p.humans + 1,
    badges: withBadges(p, ['real_human']),
  });
}

// The client sends its local calendar day. Accept it only within a day of the
// server's UTC date, so nobody can backfill a streak by picking dates.
export function validNightKey(key: string | undefined): string | undefined {
  if (!key || !NIGHT_KEY.test(key)) return undefined;
  const today = Math.floor(Date.now() / 86_400_000);
  return Math.abs(dayNumber(key) - today) <= 1 ? key : undefined;
}

// Visitor signups earn XP, but only for the first few per shift.
export const MAX_HUMAN_XP_PER_SHIFT = 10;

// Everything the HUD needs. `today` is the viewer's local night, so the
// streak reads as broken only once a whole night has passed without a pitch.
export const me = query({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const owner = await currentUser(ctx);
    if (!owner) return null;
    const p = await ctx.db
      .query('profiles')
      .withIndex('by_owner', (q) => q.eq('owner', owner))
      .unique();
    const recent = await ctx.db
      .query('shifts')
      .withIndex('by_owner', (q) => q.eq('owner', owner))
      .order('desc')
      .take(50);
    const since = Date.now() - DAY_MS;
    const used = recent.filter((s) => s._creationTime > since && s.usedAppKeys);
    const oldest = used.length ? Math.min(...used.map((s) => s._creationTime)) : null;

    const xp = p?.xp ?? 0;
    let streak = p?.streak ?? 0;
    let streakState: 'lit' | 'waiting' | 'covered' | 'out' = 'out';
    if (p?.lastNight && NIGHT_KEY.test(today)) {
      const gap = dayNumber(today) - dayNumber(p.lastNight);
      if (gap <= 0) streakState = 'lit';
      else if (gap === 1) streakState = 'waiting';
      else if (gap === 2 && p.nightOff > 0) streakState = 'covered';
      else {
        streakState = 'out';
        streak = 0;
      }
    }
    const nights = [...new Set(recent.map((s) => s.nightKey).filter((k): k is string => !!k))];
    return {
      xp,
      rank: rankFor(xp),
      cards: p?.cards ?? 0,
      humans: p?.humans ?? 0,
      streak,
      streakState,
      bestStreak: p?.bestStreak ?? 0,
      nightOff: p?.nightOff ?? 0,
      badges: (p?.badges ?? []).filter((b) => BADGES.some((d) => d.id === b.id)),
      nights,
      fuel: {
        max: FREE_SHIFTS_PER_DAY,
        left: Math.max(0, FREE_SHIFTS_PER_DAY - used.length),
        refillAt: used.length >= FREE_SHIFTS_PER_DAY && oldest ? oldest + DAY_MS : null,
      },
    };
  },
});

// One-off: grant XP for shifts that finished before the game layer existed.
// Run with `npx convex run game:backfill`.
export const backfill = internalMutation({
  args: {},
  handler: async (ctx) => {
    const done = await ctx.db.query('shifts').take(500);
    const granted: Id<'shifts'>[] = [];
    for (const s of done) {
      if (!s.nightKey) {
        await ctx.db.patch(s._id, { nightKey: new Date(s._creationTime).toISOString().slice(0, 10) });
      }
      if (s.status === 'done' && !s.awarded) {
        const card = scoreCard(cardInputFromShift(s));
        await ctx.db.patch(s._id, { awarded: true, xp: card.xp, score: card.score, rarity: card.rarity });
        const p = await profileFor(ctx, s.owner);
        await ctx.db.patch(p._id, {
          xp: p.xp + card.xp,
          cards: p.cards + 1,
          badges: withBadges(p, ['first_light', ...(card.rarity === 'epic' || card.rarity === 'legendary' ? (['shiny'] as BadgeId[]) : [])]),
        });
        granted.push(s._id);
      }
    }
    return granted.length;
  },
});

// One-off: rebuild streaks from the nights already on record.
// Run with `npx convex run game:backfillStreaks`.
export const backfillStreaks = internalMutation({
  args: {},
  handler: async (ctx) => {
    const shifts = await ctx.db.query('shifts').take(500);
    const byOwner = new Map<string, Set<string>>();
    for (const s of shifts) {
      if (!s.nightKey) continue;
      if (!byOwner.has(s.owner)) byOwner.set(s.owner, new Set());
      byOwner.get(s.owner)!.add(s.nightKey);
    }
    let updated = 0;
    for (const [owner, set] of byOwner) {
      const days = [...set].map(dayNumber).sort((a, b) => a - b);
      let best = 1;
      let run = 1;
      for (let i = 1; i < days.length; i++) {
        run = days[i] - days[i - 1] === 1 ? run + 1 : 1;
        best = Math.max(best, run);
      }
      const p = await profileFor(ctx, owner);
      if (p.lastNight) continue; // already tracked live
      const last = days[days.length - 1];
      await ctx.db.patch(p._id, {
        streak: run,
        bestStreak: Math.max(p.bestStreak, best),
        lastNight: new Date(last * 86_400_000).toISOString().slice(0, 10),
      });
      updated++;
    }
    return updated;
  },
});
