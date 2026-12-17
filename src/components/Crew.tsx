import type { ReactNode } from 'react';

export type CrewId = 'pitch' | 'scout' | 'builder' | 'tester' | 'briefing';

export const CREW: Record<CrewId, { name: string; animal: string; job: string; partner: string; color: string; line: string }> = {
  pitch: {
    name: 'Moonline',
    animal: 'night radio',
    job: 'Takes your voice note',
    partner: 'AssemblyAI',
    color: '#ff5fa2',
    line: 'You’re on the Moonline. Go.',
  },
  scout: {
    name: 'Scout',
    animal: 'owl',
    job: 'Snoops on competitors',
    partner: 'Firecrawl + Mastra',
    color: '#ffb23f',
    line: 'Who else is doing this? Hoo knows. I will.',
  },
  builder: {
    name: 'Builder',
    animal: 'raccoon',
    job: 'Builds the landing page',
    partner: 'Mastra + Daytona',
    color: '#7cc6ff',
    line: 'Hands off, I’m shipping.',
  },
  tester: {
    name: 'Tester',
    animal: 'bat',
    job: 'Joins the waitlist in a real browser',
    partner: 'Anchor Browser',
    color: '#a99bff',
    line: 'Signing up like a total stranger.',
  },
  briefing: {
    name: 'Herald',
    animal: 'rooster',
    job: 'Writes your morning briefing',
    partner: 'Mastra',
    color: '#3ee6a8',
    line: 'Rise and read, founder.',
  },
};

const S = { stroke: '#0b0d24', strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

function Owl({ sleepy }: { sleepy?: boolean }) {
  return (
    <>
      <path d="M26 30 L22 12 L38 24 Z M74 30 L78 12 L62 24 Z" fill="#b5713a" {...S} />
      <ellipse cx="50" cy="56" rx="30" ry="34" fill="#c98b4b" {...S} />
      <ellipse cx="50" cy="68" rx="18" ry="20" fill="#fbe3b5" {...S} />
      <path d="M40 66 q3 3 6 0 M50 72 q3 3 6 0 M42 78 q3 3 6 0" fill="none" {...S} strokeWidth={2} />
      {sleepy ? (
        <path d="M30 42 q8 6 16 0 M54 42 q8 6 16 0" fill="none" {...S} />
      ) : (
        <>
          <circle cx="38" cy="42" r="11" fill="#fff" stroke="#3ee6a8" strokeWidth={4} />
          <circle cx="62" cy="42" r="11" fill="#fff" stroke="#3ee6a8" strokeWidth={4} />
          <path d="M49 42 h2" {...S} />
          <circle cx="40" cy="43" r="4.5" fill="#0b0d24" />
          <circle cx="60" cy="43" r="4.5" fill="#0b0d24" />
        </>
      )}
      <path d="M46 52 L54 52 L50 60 Z" fill="#ff7a59" {...S} />
    </>
  );
}

function Raccoon({ sleepy }: { sleepy?: boolean }) {
  return (
    <>
      <path d="M24 38 L20 18 L38 28 Z M76 38 L80 18 L62 28 Z" fill="#8c93a8" {...S} />
      <ellipse cx="50" cy="58" rx="32" ry="30" fill="#a3aabd" {...S} />
      <path d="M20 52 q30 -16 60 0 q-6 14 -16 10 q-14 -8 -28 0 q-10 4 -16 -10 Z" fill="#2a2d45" {...S} />
      {sleepy ? (
        <path d="M30 54 q6 4 12 0 M58 54 q6 4 12 0" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" />
      ) : (
        <>
          <circle cx="36" cy="54" r="5" fill="#fff" />
          <circle cx="64" cy="54" r="5" fill="#fff" />
          <circle cx="37" cy="55" r="2.5" fill="#0b0d24" />
          <circle cx="63" cy="55" r="2.5" fill="#0b0d24" />
        </>
      )}
      <ellipse cx="50" cy="72" rx="13" ry="10" fill="#fff3dc" {...S} />
      <ellipse cx="50" cy="68" rx="4.5" ry="3.5" fill="#0b0d24" />
      {/* hard hat */}
      <path d="M26 30 q24 -30 48 0 Z" fill="#ffe45c" {...S} />
      <path d="M20 31 h60" {...S} strokeWidth={5} stroke="#0b0d24" />
      <path d="M50 10 v20" {...S} strokeWidth={2} />
    </>
  );
}

function Bat({ sleepy }: { sleepy?: boolean }) {
  return (
    <>
      <path
        d="M50 50 C36 26 14 30 6 40 C14 44 14 52 20 56 C24 52 30 54 32 60 C38 56 44 58 50 62 Z M50 50 C64 26 86 30 94 40 C86 44 86 52 80 56 C76 52 70 54 68 60 C62 56 56 58 50 62 Z"
        fill="#6b5bd6"
        {...S}
      />
      <path d="M38 30 L36 16 L46 26 Z M62 30 L64 16 L54 26 Z" fill="#8a7bea" {...S} />
      <circle cx="50" cy="46" r="18" fill="#8a7bea" {...S} />
      {sleepy ? (
        <path d="M40 44 q4 3 8 0 M52 44 q4 3 8 0" fill="none" {...S} />
      ) : (
        <>
          <circle cx="43" cy="44" r="5" fill="#fff" />
          <circle cx="57" cy="44" r="5" fill="#fff" />
          <circle cx="44" cy="45" r="2.4" fill="#0b0d24" />
          <circle cx="56" cy="45" r="2.4" fill="#0b0d24" />
        </>
      )}
      <circle cx="38" cy="52" r="3" fill="#ff5fa2" opacity="0.8" />
      <circle cx="62" cy="52" r="3" fill="#ff5fa2" opacity="0.8" />
      <path d="M45 55 l2 4 l2 -4 M51 55 l2 4 l2 -4" fill="#fff" {...S} strokeWidth={1.5} />
      {/* tiny mouse cursor it carries */}
      <path d="M70 66 l0 16 l4 -4 l4 7 l3 -2 l-4 -6 l6 -1 Z" fill="#fff" {...S} strokeWidth={2} />
    </>
  );
}

function Rooster({ sleepy }: { sleepy?: boolean }) {
  return (
    <>
      <path d="M36 22 q4 -14 10 -2 q4 -14 10 0 q6 -10 8 4 Z" fill="#ff4d5e" {...S} />
      <path d="M20 62 q-8 -18 6 -26 q-2 12 6 16 Z" fill="#3ee6a8" {...S} />
      <ellipse cx="54" cy="58" rx="26" ry="28" fill="#fff9ee" {...S} />
      <path d="M70 44 L88 48 L72 54 Z" fill="#ffb23f" {...S} />
      <path d="M72 56 q4 10 -4 12 q-4 -6 0 -12 Z" fill="#ff4d5e" {...S} />
      {sleepy ? <path d="M56 42 q5 4 10 0" fill="none" {...S} /> : <circle cx="62" cy="42" r="4" fill="#0b0d24" />}
      <path d="M40 66 q10 8 20 0" fill="none" {...S} strokeWidth={2} />
      {/* rolled-up morning paper */}
      <rect x="26" y="72" width="26" height="12" rx="3" fill="#fbe3b5" {...S} transform="rotate(-12 39 78)" />
    </>
  );
}

function Radio({ sleepy }: { sleepy?: boolean }) {
  return (
    <>
      <path d="M64 30 L80 8" {...S} />
      <path d="M78 4 a6 6 0 1 0 8 8 a7 7 0 0 1 -8 -8 Z" fill="#ffe7a8" {...S} strokeWidth={2} />
      <rect x="14" y="30" width="72" height="52" rx="12" fill="#ff5fa2" {...S} />
      <circle cx="36" cy="56" r="14" fill="#0b0d24" {...S} />
      <path d="M28 50 h16 M28 56 h16 M28 62 h16" stroke="#ff5fa2" strokeWidth={2} strokeLinecap="round" />
      <rect x="56" y="42" width="22" height="12" rx="3" fill="#fff3dc" {...S} strokeWidth={2} />
      <path d={sleepy ? 'M60 48 h14' : 'M60 48 l3 -3 l3 5 l3 -6 l3 6 l2 -2'} fill="none" {...S} strokeWidth={2} />
      <circle cx="62" cy="66" r="4" fill="#ffe45c" {...S} strokeWidth={2} />
      <circle cx="74" cy="66" r="4" fill="#3ee6a8" {...S} strokeWidth={2} />
      <path d="M22 82 v6 M78 82 v6" {...S} />
    </>
  );
}

const ART: Record<CrewId, (p: { sleepy?: boolean }) => ReactNode> = {
  pitch: Radio,
  scout: Owl,
  builder: Raccoon,
  tester: Bat,
  briefing: Rooster,
};

export function Mascot({
  who,
  size = 96,
  active,
  sleepy,
  className = '',
}: {
  who: CrewId;
  size?: number;
  active?: boolean;
  sleepy?: boolean;
  className?: string;
}) {
  const Art = ART[who];
  return (
    <span className={`relative inline-block ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} className={active ? 'bob' : undefined} role="img" aria-label={`${CREW[who].name} the ${CREW[who].animal}`}>
        <Art sleepy={sleepy} />
      </svg>
      {sleepy && (
        <span className="zzz pointer-events-none absolute -top-1 right-0 font-pixel text-sm text-lemon" aria-hidden>
          z
        </span>
      )}
    </span>
  );
}

export function Bubble({ children, tone = 'paper', className = '' }: { children: ReactNode; tone?: 'paper' | 'pink'; className?: string }) {
  return (
    <div
      className={`relative rounded-2xl border-[3px] border-black px-3 py-2 text-[13px] font-semibold leading-snug text-night ${
        tone === 'pink' ? 'bg-pink' : 'bg-paper'
      } ${className}`}
      style={{ boxShadow: '3px 3px 0 0 #000' }}
    >
      {children}
      <span
        aria-hidden
        className={`absolute -bottom-[11px] left-6 h-4 w-4 rotate-45 border-b-[3px] border-r-[3px] border-black ${tone === 'pink' ? 'bg-pink' : 'bg-paper'}`}
      />
    </div>
  );
}

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="28" fill="#ffb23f" stroke="#000" strokeWidth="4" />
      <path d="M40 12a20 20 0 1 0 12 32A22 22 0 0 1 40 12z" fill="#0b0d24" />
      <circle cx="18" cy="20" r="2.5" fill="#ffe45c" className="twinkle" />
    </svg>
  );
}
