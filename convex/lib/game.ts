// Game rules shared by the Convex backend and the React app. Pure TypeScript:
// no Convex imports, so `src/` can import it too.

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type CardInput = {
  checksPassed: number;
  checksTotal: number;
  competitors: number;
  sources: number;
  testPassed: boolean;
  voice: boolean;
  dare: boolean;
};

export const RARITIES: { id: Rarity; label: string; min: number }[] = [
  { id: 'legendary', label: 'Legendary', min: 88 },
  { id: 'epic', label: 'Epic', min: 75 },
  { id: 'rare', label: 'Rare', min: 60 },
  { id: 'uncommon', label: 'Uncommon', min: 45 },
  { id: 'common', label: 'Common', min: 0 },
];

// 0-100. Rewards what the crew actually proved overnight, not the idea itself.
export function scoreCard(c: CardInput) {
  const parts = {
    finished: 10,
    research: Math.min(c.competitors, 5) * 4 + Math.min(c.sources, 5) * 2,
    build: c.checksTotal > 0 ? Math.round((c.checksPassed / c.checksTotal) * 25) : 0,
    tested: c.testPassed ? 15 : 0,
    voice: c.voice ? 5 : 0,
    dare: c.dare ? 5 : 0,
  };
  const score = Math.min(100, Object.values(parts).reduce((a, b) => a + b, 0));
  const rarity = RARITIES.find((r) => score >= r.min)!.id;
  const xp = 20 + score + (c.dare ? 30 : 0) + (c.voice ? 10 : 0);
  return { score, rarity, xp, parts };
}

export const XP_PER_HUMAN_SIGNUP = 25;

// Ranks. Index = level - 1.
export const RANKS: { min: number; title: string }[] = [
  { min: 0, title: 'Sleepwalker' },
  { min: 100, title: 'Night Owl' },
  { min: 250, title: 'Moonlighter' },
  { min: 450, title: 'Lamp Lighter' },
  { min: 700, title: 'Graveyard Regular' },
  { min: 1000, title: 'Insomniac Visionary' },
  { min: 1400, title: 'Midnight Mogul' },
  { min: 1900, title: 'Dawn Breaker' },
  { min: 2500, title: 'Night Mayor' },
  { min: 3200, title: 'Nocturnal Legend' },
];

export function rankFor(xp: number) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].min) i++;
  const next = RANKS[i + 1];
  return {
    level: i + 1,
    title: RANKS[i].title,
    floor: RANKS[i].min,
    next: next?.min ?? null,
    nextTitle: next?.title ?? null,
    progress: next ? (xp - RANKS[i].min) / (next.min - RANKS[i].min) : 1,
  };
}

export type BadgeId =
  | 'first_light'
  | 'night_voice'
  | 'clean_build'
  | 'crowded_room'
  | 'real_human'
  | 'three_moons'
  | 'full_week'
  | 'hat_trick'
  | 'dare_devil'
  | 'own_brain'
  | 'shiny'
  | 'deck_10';

export const BADGES: { id: BadgeId; name: string; how: string; glyph: string }[] = [
  { id: 'first_light', name: 'First Light', how: 'Finish your first shift', glyph: '☀' },
  { id: 'night_voice', name: 'Night Voice', how: 'Pitch an idea out loud', glyph: '♪' },
  { id: 'clean_build', name: 'Clean Build', how: 'Pass all 8 sandbox checks', glyph: '✓' },
  { id: 'crowded_room', name: 'Crowded Room', how: 'Scout finds 5 competitors', glyph: '◎' },
  { id: 'real_human', name: 'Real Human', how: 'A stranger joins your waitlist', glyph: '☺' },
  { id: 'three_moons', name: 'Three Moons', how: 'Pitch 3 nights in a row', glyph: '☾' },
  { id: 'full_week', name: 'Full Week Owl', how: 'Pitch 7 nights in a row', glyph: '✦' },
  { id: 'hat_trick', name: 'Hat Trick', how: '3 pitches in one night', glyph: '♛' },
  { id: 'dare_devil', name: 'Dare Devil', how: "Finish a shift on Tonight's Dare", glyph: '⚑' },
  { id: 'own_brain', name: 'Own Brain', how: 'Run a shift on your own key', glyph: '⚿' },
  { id: 'shiny', name: 'Shiny Pull', how: 'Pull an Epic or Legendary card', glyph: '❖' },
  { id: 'deck_10', name: 'Deck Builder', how: 'Collect 10 idea cards', glyph: '▦' },
];

export const MAX_NIGHT_OFF = 2;

// Nights are calendar days in the user's own timezone, as YYYY-MM-DD.
export const NIGHT_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function keyFromDayNumber(n: number): string {
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

export function localNightKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Tonight's Dare: one prompt per calendar night, the same for everyone.
export const DARES = [
  'an app for grandparents who secretly game',
  'a tool that turns group-chat chaos into a plan',
  'a subscription for people who keep killing houseplants',
  'something that makes splitting rent less awkward',
  'a service for dog owners who work night shifts',
  'a marketplace for half-finished craft projects',
  'an app that makes jury duty less boring',
  'a tool for bands booking their first tour',
  'a coach for people who hate meal prep',
  'a way for neighbours to share one ladder',
  'an app that gamifies flossing',
  'a tool for teachers drowning in permission slips',
  'a service that fixes your terrible wifi spot',
  'a planner for people with three side hustles',
  'something for cyclists who hate hills',
  'an app for finding a quiet table to work from',
  'a tool that turns voice memos into recipes',
  'a club for people learning an instrument at 40',
  'a service for tiny bakeries that sell out by 9am',
  'an app that matches walking buddies by pace',
  'a dashboard for chaotic family calendars',
  'a tool that helps landlords answer repair requests',
  'a subscription box for night-shift nurses',
  'an app that tracks what you lent to friends',
  'something for parents surviving school-run traffic',
  'a tool for indie game devs to find playtesters',
  'a service that writes thank-you notes for small shops',
  'an app for swapping kids clothes that no longer fit',
  'a planner for people who move house every year',
  'a tool that turns receipts into a tax-ready folder',
  'a coach for first-time public speakers',
];

export function dareFor(nightKey: string): string {
  return DARES[((dayNumber(nightKey) % DARES.length) + DARES.length) % DARES.length];
}

// Pull the card stats out of a stored shift. Works on the raw JSON text so the
// backend and the app agree on every number.
export function cardInputFromShift(s: {
  siteChecks?: string | null;
  brief?: string | null;
  testPassed?: boolean | null;
  audioId?: unknown;
  hasAudio?: boolean;
  dare?: boolean | null;
}): CardInput {
  const checks = safeJson<{ passed?: number; total?: number }>(s.siteChecks);
  const brief = safeJson<{ competitors?: unknown[]; sources?: unknown[] }>(s.brief);
  return {
    checksPassed: checks?.passed ?? 0,
    checksTotal: checks?.total ?? 0,
    competitors: Array.isArray(brief?.competitors) ? brief!.competitors.length : 0,
    sources: Array.isArray(brief?.sources) ? brief!.sources.length : 0,
    testPassed: !!s.testPassed,
    voice: !!(s.audioId ?? s.hasAudio),
    dare: !!s.dare,
  };
}

export function safeJson<T>(text: string | null | undefined): T | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
