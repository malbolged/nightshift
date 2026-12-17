import { useMemo } from 'react';
import type { Rarity } from '../../convex/lib/game';
import { Logo } from './Crew';

export type Card = {
  name: string;
  tagline: string | null;
  rarity: string;
  score: number;
  xp: number;
  checksPassed: number;
  checksTotal: number;
  competitors: number;
  sources: number;
  testPassed: boolean;
  voice: boolean;
  dare: boolean;
  final: boolean;
};

export const RARITY_STYLE: Record<Rarity, { label: string; band: string; ink: string; stars: string; holo: boolean }> = {
  common: { label: 'Common', band: '#d8cfb8', ink: '#0b0d24', stars: '#fff6d8', holo: false },
  uncommon: { label: 'Uncommon', band: '#3ee6a8', ink: '#0b0d24', stars: '#b9ffe3', holo: false },
  rare: { label: 'Rare', band: '#7cc6ff', ink: '#0b0d24', stars: '#d3ecff', holo: false },
  epic: { label: 'Epic', band: '#ff5fa2', ink: '#0b0d24', stars: '#ffd1e6', holo: true },
  legendary: { label: 'Legendary', band: '#ffe45c', ink: '#0b0d24', stars: '#fff3a6', holo: true },
};

export function rarityStyle(r: string) {
  return RARITY_STYLE[(r in RARITY_STYLE ? r : 'common') as Rarity];
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Every idea gets its own constellation, drawn from its name.
export function Constellation({ seed, color, className = '' }: { seed: string; color: string; className?: string }) {
  const pts = useMemo(() => {
    let h = hash(seed) || 1;
    const r = () => {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      return ((h >>> 0) % 1000) / 1000;
    };
    const n = 5 + Math.floor(r() * 4);
    return Array.from({ length: n }, () => ({ x: 10 + r() * 80, y: 10 + r() * 40, big: r() < 0.35 }));
  }, [seed]);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  return (
    <svg viewBox="0 0 100 60" className={className} aria-hidden>
      <path d={path} fill="none" stroke={color} strokeOpacity="0.55" strokeWidth="0.8" strokeDasharray="2 1.5" />
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={p.big ? 2.2 : 1.3} fill={color} className="twinkle" style={{ animationDelay: `${i * 0.3}s` }} />
          {p.big && <circle cx={p.x} cy={p.y} r="4.5" fill={color} opacity="0.18" />}
        </g>
      ))}
    </svg>
  );
}

function Bar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 font-pixel text-[9px] uppercase">{label}</span>
      <span className="relative h-2.5 flex-1 overflow-hidden rounded-full border-2 border-black bg-white/60">
        <span className="absolute inset-y-0 left-0 transition-[width] duration-700" style={{ width: `${pct}%`, background: color }} />
      </span>
    </div>
  );
}

export function IdeaCard({
  card,
  size = 'md',
  flipped = false,
  tilt = 0,
  pending,
  onClick,
}: {
  card: Card;
  size?: 'sm' | 'md' | 'lg';
  flipped?: boolean;
  tilt?: number;
  pending?: string;
  onClick?: () => void;
}) {
  const st = rarityStyle(card.rarity);
  const w = size === 'sm' ? 190 : size === 'lg' ? 290 : 230;
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      className={`group relative block shrink-0 text-left [perspective:1000px] ${onClick ? 'wobble-hover cursor-pointer' : ''}`}
      style={{ width: w, height: w * 1.4, ['--r' as string]: `${tilt}deg`, transform: `rotate(${tilt}deg)` }}
      aria-label={`${card.name}, ${st.label} idea card, score ${card.score}`}
    >
      <div
        className="relative h-full w-full transition-transform duration-700 [transform-style:preserve-3d]"
        style={{ transform: flipped ? 'rotateY(180deg)' : undefined }}
      >
        {/* Front */}
        <div
          className="absolute inset-0 flex flex-col overflow-hidden rounded-[18px] border-[3px] border-black bg-paper text-night [backface-visibility:hidden]"
          style={{ boxShadow: `6px 6px 0 0 ${st.band}` }}
        >
          <div className="flex items-center justify-between border-b-[3px] border-black px-3 py-1.5" style={{ background: st.band }}>
            <span className="font-pixel text-[10px] uppercase">{st.label}</span>
            <span className="font-pixel text-[10px]">{card.score}/100</span>
          </div>
          <div className="relative mx-2.5 mt-2.5 overflow-hidden rounded-xl border-[3px] border-black bg-night">
            <Constellation seed={card.name} color={st.stars} className="block h-auto w-full" />
            {pending && (
              <span className="absolute inset-0 grid place-items-center bg-night/60 font-pixel text-[10px] uppercase text-lemon">
                {pending}
              </span>
            )}
            {card.dare && (
              <span className="absolute right-1.5 top-1.5 rounded-md border-2 border-black bg-coral px-1 font-pixel text-[8px] uppercase">dare</span>
            )}
            {card.voice && (
              <span className="absolute left-1.5 top-1.5 rounded-md border-2 border-black bg-pink px-1 font-pixel text-[8px] uppercase">voice</span>
            )}
          </div>
          <div className="flex flex-1 flex-col px-3 pb-3 pt-2">
            <p className={`font-display font-extrabold leading-tight tracking-tight ${size === 'sm' ? 'text-[15px]' : 'text-lg'} line-clamp-2`}>
              {card.name}
            </p>
            {card.tagline && size !== 'sm' && <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-night/70">{card.tagline}</p>}
            <div className="mt-auto space-y-1 pt-2">
              <Bar label="Recon" value={card.competitors * 4 + card.sources * 2} max={30} color="#ffb23f" />
              <Bar label="Build" value={card.checksPassed} max={card.checksTotal || 8} color="#7cc6ff" />
              <Bar label="Test" value={card.testPassed ? 1 : 0} max={1} color="#a99bff" />
            </div>
            <p className="mt-2 flex items-center justify-between font-pixel text-[9px] uppercase text-night/60">
              <span>+{card.xp} xp</span>
              <span>{card.final ? 'minted' : 'in the oven'}</span>
            </p>
          </div>
          {st.holo && <div className="holo pointer-events-none absolute inset-0 rounded-[15px]" />}
        </div>
        {/* Back */}
        <div
          className="absolute inset-0 grid place-items-center overflow-hidden rounded-[18px] border-[3px] border-black bg-night [backface-visibility:hidden] [transform:rotateY(180deg)]"
          style={{
            boxShadow: '6px 6px 0 0 #ffb23f',
            backgroundImage: 'radial-gradient(#2c3170 1.2px, transparent 1.2px)',
            backgroundSize: '14px 14px',
          }}
        >
          <div className="flex flex-col items-center gap-2">
            <Logo size={64} />
            <span className="font-pixel text-xs uppercase text-amber">Nightshift</span>
            <span className="font-pixel text-[9px] uppercase text-white/40">idea card</span>
          </div>
        </div>
      </div>
    </Tag>
  );
}
