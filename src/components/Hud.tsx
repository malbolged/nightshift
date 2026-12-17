import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BADGES, RANKS, dayNumber, keyFromDayNumber, localNightKey } from '../../convex/lib/game';
import type { FunctionReturnType } from 'convex/server';
import type { api } from '../../convex/_generated/api';

export type Me = NonNullable<FunctionReturnType<typeof api.game.me>>;

function MoonPhase({ lit, today, size = 26 }: { lit: boolean; today?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="12" fill={lit ? '#ffe7a8' : '#1b1f4a'} stroke={today ? '#ff5fa2' : '#000'} strokeWidth={today ? 3.5 : 2.5} />
      {lit ? (
        <>
          <circle cx="12" cy="13" r="2.4" fill="#f3cf7a" />
          <circle cx="19" cy="20" r="3" fill="#f3cf7a" />
        </>
      ) : (
        <path d="M16 4a12 12 0 0 1 0 24a8 12 0 0 0 0 -24z" fill="#2c3170" />
      )}
    </svg>
  );
}

// The last 14 nights as moons. A lit moon is a night you pitched.
export function MoonChain({ nights, size = 26 }: { nights: string[]; size?: number }) {
  const today = dayNumber(localNightKey());
  const set = new Set(nights);
  return (
    <div className="flex flex-wrap items-center gap-1" aria-label="Your last 14 nights">
      {Array.from({ length: 14 }, (_, i) => {
        const key = keyFromDayNumber(today - 13 + i);
        return (
          <span key={key} title={key}>
            <MoonPhase lit={set.has(key)} today={i === 13} size={size} />
          </span>
        );
      })}
    </div>
  );
}

function Battery({ full }: { full: boolean }) {
  return (
    <svg width="26" height="34" viewBox="0 0 26 34" aria-hidden>
      <rect x="8" y="1.5" width="10" height="5" rx="1.5" fill="#000" />
      <rect x="2" y="5" width="22" height="27" rx="5" fill={full ? '#3ee6a8' : '#1b1f4a'} stroke="#000" strokeWidth="3" />
      {full && <path d="M14 10 l-5 9 h5 l-2 8 l6 -10 h-5 l2 -7 z" fill="#0b0d24" />}
    </svg>
  );
}

function until(ts: number) {
  const m = Math.max(0, Math.round((ts - Date.now()) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

const STREAK_TEXT: Record<Me['streakState'], string> = {
  lit: 'Lit tonight. See you tomorrow night.',
  waiting: 'Pitch anything tonight to keep it.',
  covered: 'You missed a night. A Night Off pass covers it if you pitch tonight.',
  out: 'Pitch tonight to start a new chain.',
};

export function Hud({ me, compact = false }: { me: Me; compact?: boolean }) {
  const r = me.rank;
  return (
    <section className="card sh-amber grid gap-5 md:grid-cols-[1.3fr_1fr_auto]">
      <div>
        <div className="flex items-center gap-3">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-[3px] border-black bg-amber font-display text-2xl font-black text-night" style={{ boxShadow: '3px 3px 0 #000' }}>
            {r.level}
          </span>
          <div className="min-w-0">
            <p className="label text-amber">Rank {r.level}</p>
            <p className="truncate font-display text-2xl font-extrabold leading-tight">{r.title}</p>
          </div>
        </div>
        <div className="mt-3">
          <div className="relative h-5 overflow-hidden rounded-full border-[3px] border-black bg-ink">
            <motion.div
              className="absolute inset-y-0 left-0 bg-[repeating-linear-gradient(45deg,#ffb23f_0_10px,#ffc866_10px_20px)]"
              initial={{ width: 0 }}
              animate={{ width: `${Math.round(r.progress * 100)}%` }}
              transition={{ type: 'spring', stiffness: 60, damping: 14 }}
            />
          </div>
          <p className="mt-1.5 font-pixel text-[10px] uppercase text-white/60">
            {me.xp} xp{r.next ? ` · ${r.next - me.xp} to ${r.nextTitle}` : ' · max rank'}
          </p>
        </div>
      </div>

      <div>
        <p className="label text-pink">
          Moon chain · {me.streak} night{me.streak === 1 ? '' : 's'}
          {me.bestStreak > me.streak ? ` · best ${me.bestStreak}` : ''}
        </p>
        <div className="mt-2">
          <MoonChain nights={me.nights} size={compact ? 20 : 24} />
        </div>
        <p className="mt-2 text-xs text-white/60">{STREAK_TEXT[me.streakState]}</p>
        {me.nightOff > 0 && (
          <p className="mt-1 font-pixel text-[10px] uppercase text-mint">
            {me.nightOff} night off pass{me.nightOff > 1 ? 'es' : ''} saved
          </p>
        )}
      </div>

      <div className="flex flex-col items-start gap-1 md:items-end">
        <p className="label text-mint">Crew fuel</p>
        <div className="flex gap-1.5">
          {Array.from({ length: me.fuel.max }, (_, i) => (
            <Battery key={i} full={i < me.fuel.left} />
          ))}
        </div>
        <p className="text-xs text-white/60">
          {me.fuel.left > 0 ? `${me.fuel.left} free shift${me.fuel.left > 1 ? 's' : ''} left` : me.fuel.refillAt ? `Refills in ${until(me.fuel.refillAt)}` : 'Empty'}
        </p>
      </div>
    </section>
  );
}

export function BadgeCabinet({ me }: { me: Me }) {
  const got = new Map(me.badges.map((b) => [b.id, b.at]));
  return (
    <section className="card sh-pink">
      <div className="flex items-baseline justify-between">
        <h2 className="label text-pink">Badge cabinet</h2>
        <span className="font-pixel text-[10px] text-white/50">
          {got.size}/{BADGES.length}
        </span>
      </div>
      <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
        {BADGES.map((b, i) => {
          const has = got.has(b.id);
          return (
            <li key={b.id} className="flex flex-col items-center text-center" title={`${b.name}: ${b.how}`}>
              <span
                className={`grid h-14 w-14 place-items-center rounded-full border-[3px] border-black text-2xl ${has ? 'stamp-in' : ''}`}
                style={{
                  background: has ? ['#ffb23f', '#ff5fa2', '#3ee6a8', '#7cc6ff', '#ffe45c', '#a99bff'][i % 6] : '#1b1f4a',
                  color: has ? '#0b0d24' : '#3a3f7a',
                  boxShadow: has ? '3px 3px 0 #000' : 'none',
                  transform: has ? undefined : 'rotate(0deg)',
                }}
              >
                {has ? b.glyph : '?'}
              </span>
              <span className={`mt-1.5 text-[11px] font-bold leading-tight ${has ? '' : 'text-white/40'}`}>{b.name}</span>
              <span className="text-[10px] leading-tight text-white/40">{b.how}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function RankLadder({ xp }: { xp?: number }) {
  return (
    <ol className="flex flex-wrap gap-2">
      {RANKS.map((r, i) => {
        const reached = xp !== undefined && xp >= r.min;
        return (
          <li
            key={r.title}
            className={`rounded-xl border-[3px] border-black px-2.5 py-1 text-xs font-bold ${reached ? 'bg-amber text-night' : 'bg-ink text-white/70'}`}
            style={{ transform: `rotate(${(i % 3) - 1}deg)` }}
          >
            <span className="font-pixel text-[9px]">{i + 1}</span> {r.title}
          </li>
        );
      })}
    </ol>
  );
}

// Pops a toast for any badge or rank you haven't seen yet on this device.
export function Celebrations({ me }: { me: Me }) {
  const [queue, setQueue] = useState<{ key: string; title: string; body: string; glyph: string }[]>([]);
  useEffect(() => {
    const seenKey = 'nightshift.seen';
    const seen = new Set<string>(JSON.parse(localStorage.getItem(seenKey) ?? '[]'));
    const first = !localStorage.getItem(seenKey);
    const fresh: typeof queue = [];
    for (const b of me.badges) {
      const k = `badge:${b.id}`;
      if (!seen.has(k)) {
        seen.add(k);
        const d = BADGES.find((x) => x.id === b.id)!;
        fresh.push({ key: k, title: `Badge: ${d.name}`, body: d.how, glyph: d.glyph });
      }
    }
    const rk = `rank:${me.rank.level}`;
    if (!seen.has(rk)) {
      seen.add(rk);
      if (me.rank.level > 1) fresh.push({ key: rk, title: `Rank up: ${me.rank.title}`, body: `Level ${me.rank.level}. The crew salutes you.`, glyph: '★' });
    }
    localStorage.setItem(seenKey, JSON.stringify([...seen]));
    // On a brand new device, don't replay old unlocks all at once.
    if (!first && fresh.length) setQueue((q) => [...q, ...fresh]);
  }, [me.badges, me.rank.level, me.rank.title]);

  useEffect(() => {
    if (!queue.length) return;
    const t = window.setTimeout(() => setQueue((q) => q.slice(1)), 4200);
    return () => window.clearTimeout(t);
  }, [queue]);

  const top = queue[0];
  return (
    <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
      <AnimatePresence>
        {top && (
          <motion.div
            key={top.key}
            initial={{ y: 80, rotate: -6, opacity: 0 }}
            animate={{ y: 0, rotate: -2, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 18 }}
            className="sticker sh-pink pointer-events-auto flex items-center gap-3 px-4 py-3"
            role="status"
          >
            <span className="grid h-11 w-11 place-items-center rounded-full border-[3px] border-black bg-lemon text-xl">{top.glyph}</span>
            <span>
              <span className="block font-display text-base font-extrabold">{top.title}</span>
              <span className="block text-xs text-night/70">{top.body}</span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
