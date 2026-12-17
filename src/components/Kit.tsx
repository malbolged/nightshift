// Dev-only preview of the signed-in game UI with sample data (#/kit).
// Only reachable when Vite runs in development mode.
import { localNightKey, dayNumber, keyFromDayNumber, rankFor } from '../../convex/lib/game';
import { BadgeCabinet, Hud, type Me } from './Hud';
import { IdeaCard, type Card } from './IdeaCard';

const today = dayNumber(localNightKey());
const me: Me = {
  xp: 520,
  rank: rankFor(520),
  cards: 7,
  humans: 2,
  streak: 4,
  streakState: 'waiting',
  bestStreak: 6,
  nightOff: 1,
  badges: [
    { id: 'first_light', at: 1 },
    { id: 'night_voice', at: 2 },
    { id: 'clean_build', at: 3 },
    { id: 'three_moons', at: 4 },
    { id: 'real_human', at: 5 },
  ],
  nights: [1, 2, 3, 4, 6, 7, 10].map((d) => keyFromDayNumber(today - d)),
  fuel: { max: 3, left: 1, refillAt: Date.now() + 3 * 3600_000 },
};

const base: Card = {
  name: 'PlotTwist',
  tagline: 'Watering rotas for community gardens',
  rarity: 'rare',
  score: 64,
  xp: 94,
  checksPassed: 8,
  checksTotal: 8,
  competitors: 3,
  sources: 5,
  testPassed: false,
  voice: true,
  dare: false,
  final: true,
};

const cards: Card[] = [
  base,
  { ...base, name: 'NudgeNote', rarity: 'uncommon', score: 52, voice: false },
  { ...base, name: 'PupRoute', rarity: 'epic', score: 79, testPassed: true, dare: true },
  { ...base, name: 'Ladder Library', rarity: 'legendary', score: 93, testPassed: true, competitors: 5 },
  { ...base, name: 'GrannyQuest', rarity: 'common', score: 30, checksPassed: 5, final: false },
];

export function Kit() {
  return (
    <div className="flex flex-col gap-8">
      <Hud me={me} />
      <div className="flex flex-wrap gap-6">
        {cards.map((c, i) => (
          <IdeaCard key={c.name} card={c} size="sm" tilt={[-2, 2, -1, 1.5, 0][i]} pending={c.final ? undefined : 'Builder at work'} />
        ))}
      </div>
      <BadgeCabinet me={me} />
    </div>
  );
}
