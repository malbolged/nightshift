import { useMemo } from 'react';
import { useSkyPhase } from '../lib/sky';

// Seeded so the stars don't jump around between renders.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function mix(a: string, b: string, t: number) {
  const pa = a.match(/\w\w/g)!.map((h) => parseInt(h, 16));
  const pb = b.match(/\w\w/g)!.map((h) => parseInt(h, 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}

// Midnight navy at the top, a warm horizon that blooms into sunrise.
const TOP = ['0b0d24', '1b1f55', '5b6fd1'];
const BOTTOM = ['17133a', '6b2f63', 'ff9a5a'];
function band(stops: string[], t: number) {
  if (t <= 0.5) return mix(stops[0], stops[1], t * 2);
  return mix(stops[1], stops[2], (t - 0.5) * 2);
}

export function Sky() {
  const phase = useSkyPhase();
  const stars = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 90 }, (_, i) => ({
      x: r() * 100,
      y: r() * 70,
      s: r() < 0.12 ? 3 : r() < 0.5 ? 2 : 1.4,
      d: r() * 3,
      k: i,
    }));
  }, []);
  const windows = useMemo(() => {
    const r = rng(42);
    return Array.from({ length: 70 }, () => ({ lit: r() < 0.38, f: r() < 0.08 }));
  }, []);

  const starOpacity = Math.max(0, 1 - phase * 1.4);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute inset-0 transition-[background] duration-[1500ms]"
        style={{ background: `linear-gradient(180deg, ${band(TOP, phase)} 0%, ${band(BOTTOM, phase)} 100%)` }}
      />
      {/* Stars */}
      <div className="absolute inset-0 transition-opacity duration-[1500ms]" style={{ opacity: starOpacity }}>
        {stars.map((st) => (
          <span
            key={st.k}
            className="twinkle absolute rounded-full bg-[#fff6d8]"
            style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.s, height: st.s, animationDelay: `${st.d}s` }}
          />
        ))}
        <span className="shooting-star absolute right-[8%] top-[10%] h-[2px] w-24 rounded-full bg-gradient-to-l from-white to-transparent" />
        <span
          className="shooting-star absolute right-[40%] top-[4%] h-[2px] w-16 rounded-full bg-gradient-to-l from-white to-transparent"
          style={{ animationDelay: '5.5s' }}
        />
      </div>
      {/* Moon sinks, sun rises */}
      <div
        className="absolute right-[9%] transition-all duration-[1500ms]"
        style={{ top: `${8 + phase * 70}%`, opacity: 1 - phase * 0.8 }}
      >
        <svg width="110" height="110" viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="22" fill="#ffe7a8" stroke="#000" strokeWidth="2.5" />
          <circle cx="24" cy="26" r="4" fill="#f3cf7a" />
          <circle cx="38" cy="38" r="6" fill="#f3cf7a" />
          <circle cx="40" cy="22" r="2.5" fill="#f3cf7a" />
        </svg>
      </div>
      <div
        className="absolute left-1/2 -translate-x-1/2 rounded-full transition-all duration-[1500ms]"
        style={{
          width: 260,
          height: 260,
          bottom: `${-260 + phase * 300}px`,
          background: 'radial-gradient(circle, #ffe45c 0%, #ffb23f 45%, rgba(255,122,89,0) 70%)',
          opacity: phase,
        }}
      />
      {/* The office block where the crew works the night */}
      <svg className="absolute bottom-0 left-0 h-[150px] w-full" viewBox="0 0 1000 150" preserveAspectRatio="none">
        <path
          d="M0 150 V95 H60 V70 H120 V105 H170 V55 H250 V100 H300 V80 H340 V40 H420 V110 H470 V75 H540 V95 H600 V50 H680 V100 H730 V85 H800 V60 H870 V105 H920 V80 H1000 V150 Z"
          fill="#06071a"
        />
        {windows.map((w, i) => {
          const col = i % 14;
          const row = Math.floor(i / 14);
          const x = 70 + col * 66;
          const y = 112 + row * 8;
          return w.lit ? (
            <rect
              key={i}
              x={x}
              y={y}
              width="9"
              height="4"
              fill={phase > 0.85 ? '#3a3f6e' : '#ffcf6b'}
              className={w.f ? 'window-flicker' : undefined}
            />
          ) : null;
        })}
      </svg>
    </div>
  );
}
