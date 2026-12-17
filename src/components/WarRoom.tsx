import { useEffect, useRef, useState } from 'react';
import { useQuery } from 'convex/react';
import { AnimatePresence, motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { safeJson } from '../../convex/lib/game';
import { ago, go, SITE_URL, STEPS } from '../lib/route';
import { motionOn, setSkyPhase } from '../lib/sky';
import { Bubble, CREW, Mascot, type CrewId } from './Crew';
import { IdeaCard, rarityStyle, type Card } from './IdeaCard';

type Brief = {
  name?: string;
  tagline?: string;
  problem?: string;
  audience?: string;
  angle?: string;
  pricing?: string;
  features?: string[];
  competitors?: { name: string; url: string; insight: string }[];
  sources?: { title: string; url: string }[];
  memo?: string;
};

type Checks = { passed: number; total: number; checks: { name: string; ok: boolean }[]; node?: string };

const CLOCK = ['00:00', '00:40', '02:10', '04:00', '05:20'];

function quiet() {
  return !motionOn() || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function WarRoom({ shiftId }: { shiftId: Id<'shifts'> }) {
  const shift = useQuery(api.shifts.get, { shiftId });
  const events = useQuery(api.shifts.events, { shiftId }) ?? [];
  const logBox = useRef<HTMLDivElement>(null);
  const prevStatus = useRef<string | null>(null);
  const [reveal, setReveal] = useState(false);

  // Keep the newest log line in view without scrolling the whole page.
  useEffect(() => {
    const el = logBox.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [events.length]);

  const stepIndex = shift ? STEPS.findIndex((s) => s.key === shift.currentStep) : -1;
  const status = shift?.status;

  // The sky follows the crew from midnight to sunrise.
  useEffect(() => {
    if (!status) return;
    setSkyPhase(status === 'done' ? 1 : Math.max(0, (stepIndex + (status === 'failed' ? 0 : 0.5)) / STEPS.length));
  }, [status, stepIndex]);
  useEffect(() => () => setSkyPhase(0), []);

  // Celebrate only when we watched the shift finish live.
  useEffect(() => {
    if (!status) return;
    const was = prevStatus.current;
    prevStatus.current = status;
    if ((was === 'running' || was === 'queued') && status === 'done') setReveal(true);
  }, [status]);

  if (shift === undefined)
    return (
      <div className="mt-24 flex flex-col items-center gap-3 text-white/60">
        <Mascot who="tester" size={90} active />
        <p className="font-pixel text-xs uppercase">Finding the war room…</p>
      </div>
    );
  if (shift === null)
    return (
      <div className="mt-24 flex flex-col items-center gap-4 text-center">
        <Mascot who="scout" size={110} sleepy />
        <p className="font-display text-2xl font-black">This night never happened.</p>
        <p className="text-white/60">The shift doesn't exist, or it isn't yours.</p>
        <button className="btn" onClick={() => go('/')}>
          Back to base
        </button>
      </div>
    );

  const brief = safeJson<Brief>(shift.brief);
  const checks = safeJson<Checks>(shift.siteChecks);
  const running = shift.status === 'running' || shift.status === 'queued';
  const done = shift.status === 'done';
  const siteUrl = `${SITE_URL}/s/${shift._id}`;
  const st = rarityStyle(shift.card.rarity);

  return (
    <div className="flex flex-col gap-8">
      {/* Title row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <button className="font-pixel text-[10px] uppercase text-white/50 hover:text-amber" onClick={() => go('/')}>
            ← back to the deck
          </button>
          <h1 className="mt-1 font-display text-4xl font-black leading-tight tracking-tight sm:text-5xl">{brief?.name ?? shift.title}</h1>
          {brief?.tagline && <p className="mt-1 text-lg text-white/70">{brief.tagline}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {shift.isDemo && <span className="chip bg-sky">public demo</span>}
            {shift.dare && <span className="chip bg-coral">dare</span>}
            <span className="chip" style={{ background: st.band }}>
              {st.label} · {shift.card.score}
            </span>
            {shift.llmLabel && <span className="chip bg-paper normal-case">{shift.llmLabel}</span>}
          </div>
        </div>
        <NightClock index={stepIndex} status={shift.status} started={shift._creationTime} />
      </div>

      <CrewStage stepIndex={stepIndex} status={shift.status} events={events} testPassed={shift.testPassed} />

      {shift.error && (
        <div className="flex items-start gap-3">
          <Mascot who="scout" size={56} sleepy />
          <Bubble tone="pink">{shift.error}</Bubble>
        </div>
      )}

      {/* Morning paper + card */}
      {(brief?.memo || done) && (
        <section className="grid items-start gap-8 lg:grid-cols-[1fr_auto]">
          <MorningHerald memo={brief?.memo} name={brief?.name ?? shift.title} finishedAt={shift.finishedAt} />
          <div className="flex flex-col items-center gap-4">
            <IdeaCard card={shift.card as Card} size="md" tilt={3} />
            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn btn-paper px-3 py-1.5 text-sm" onClick={() => setReveal(true)}>
                ✦ Replay reveal
              </button>
              <BragButton card={shift.card as Card} checks={checks} status={shift.status} night={new Date(shift._creationTime)} />
            </div>
          </div>
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        {/* Live log */}
        <section className="crt flex min-w-0 max-h-[560px] flex-col p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-pixel text-[11px] uppercase text-mint">Night log · ch 03</h2>
            <span className={`font-pixel text-[10px] uppercase ${running ? 'text-pink' : 'text-mint/50'}`}>{running ? '● live' : '○ off air'}</span>
          </div>
          <div ref={logBox} className="mt-3 flex-1 overflow-y-auto pr-1">
            {events.length === 0 && <p className="text-mint/60">Waiting for the crew to clock in…</p>}
            {events.map((e, i) => {
              const newest = i === events.length - 1 && running;
              return (
                <div key={e._id} className="flex gap-2 py-0.5">
                  <span className="shrink-0 text-mint/40">
                    {new Date(e._creationTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
                  </span>
                  <span className={`shrink-0 ${e.kind === 'error' ? 'text-pink' : e.kind === 'done' ? 'text-lemon' : e.kind === 'skip' ? 'text-mint/40' : 'text-mint'}`}>
                    {e.kind === 'error' ? '✕' : e.kind === 'done' ? '★' : e.kind === 'skip' ? '–' : '›'}
                  </span>
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {e.partner && <span className="mr-1 text-amber">[{e.partner}]</span>}
                    {newest ? <Typewriter text={e.message} /> : e.message}
                  </span>
                </div>
              );
            })}
            {running && <span className="caret text-mint">█</span>}
          </div>
        </section>

        {/* The product */}
        <section className="flex min-w-0 flex-col gap-5">
          <div className="overflow-hidden rounded-[20px] border-[3px] border-black bg-paper" style={{ boxShadow: '6px 6px 0 0 #7cc6ff' }}>
            <div className="flex items-center gap-2 border-b-[3px] border-black bg-paper2 px-3 py-2">
              <span className="h-3 w-3 rounded-full border-2 border-black bg-pink" />
              <span className="h-3 w-3 rounded-full border-2 border-black bg-lemon" />
              <span className="h-3 w-3 rounded-full border-2 border-black bg-mint" />
              <span className="ml-2 min-w-0 flex-1 truncate rounded-md border-2 border-black bg-white px-2 py-0.5 font-pixel text-[9px] uppercase text-night/70">
                {shift.liveViewUrl ? 'tester is browsing live…' : shift.hasSite ? `…/s/${shift._id.slice(-8)}` : 'under construction'}
              </span>
              {shift.hasSite && (
                <a className="font-pixel text-[10px] uppercase text-night underline" href={siteUrl} target="_blank" rel="noreferrer">
                  open ↗
                </a>
              )}
            </div>
            {shift.liveViewUrl ? (
              <iframe title="Anchor Browser live view" src={shift.liveViewUrl} className="h-[400px] w-full bg-black" />
            ) : shift.hasSite ? (
              <iframe title="Generated landing page" src={siteUrl} className="h-[400px] w-full bg-white" />
            ) : (
              <div className="grid h-[400px] place-items-center bg-[repeating-linear-gradient(45deg,#ffe45c_0_18px,#0b0d24_18px_36px)]">
                <div className="sticker sh-black flex flex-col items-center gap-2 text-center">
                  <Mascot who="builder" size={84} active={running && stepIndex <= 2} sleepy={!running} />
                  <p className="font-display text-lg font-black">{running ? 'Builder is on it.' : 'No page this time.'}</p>
                </div>
              </div>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sticker sh-sky">
              <p className="label">Sandbox checks · Daytona</p>
              {checks ? (
                <>
                  <p className="mt-1 font-display text-3xl font-black">
                    {checks.passed}/{checks.total}
                  </p>
                  <ul className="mt-2 grid grid-cols-4 gap-1.5">
                    {checks.checks.map((c, i) => (
                      <li
                        key={c.name}
                        title={c.name}
                        className="stamp-in grid h-11 place-items-center rounded-lg border-[3px] border-black text-lg font-black"
                        style={{ background: c.ok ? '#3ee6a8' : '#ff5fa2', animationDelay: `${i * 0.08}s` }}
                      >
                        {c.ok ? '✓' : '✕'}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11px] leading-snug text-night/60">{checks.checks.map((c) => c.name).join(' · ')}</p>
                </>
              ) : (
                <p className="mt-2 text-sm text-night/50">Not run yet.</p>
              )}
            </div>
            <div className="sticker sh-black" style={{ ['--sh' as string]: '#a99bff' }}>
              <p className="label">Browser test · Anchor</p>
              {shift.testReport ? (
                <>
                  <p className={`mt-1 font-display text-2xl font-black ${shift.testPassed ? 'text-[#14a874]' : 'text-[#d6336c]'}`}>
                    {shift.testPassed ? 'Signup works' : 'Signup failed'}
                  </p>
                  <p className="mt-1 text-xs text-night/70">{shift.testReport}</p>
                </>
              ) : (
                <div className="mt-2 flex items-center gap-2">
                  <Mascot who="tester" size={44} sleepy={!running} active={running && stepIndex === 3} />
                  <p className="text-sm text-night/50">{running ? 'Bat is warming up its wings.' : 'Not run this time.'}</p>
                </div>
              )}
              {shift.screenshotUrl && (
                <a href={shift.screenshotUrl} target="_blank" rel="noreferrer">
                  <img src={shift.screenshotUrl} alt="Screenshot taken by the tester's browser" className="mt-2 rounded-lg border-2 border-black" />
                </a>
              )}
            </div>
          </div>

          <div className="sticker sh-amber">
            <div className="flex items-center justify-between">
              <p className="label">Waitlist · live</p>
              <span className="rounded-full border-2 border-black bg-amber px-2 font-display text-lg font-black">{shift.signups.length}</span>
            </div>
            {shift.signups.length === 0 ? (
              <p className="mt-1 text-sm text-night/60">No signups yet. Share the page, and every stranger who joins earns you XP.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                <AnimatePresence initial={false}>
                  {shift.signups.map((s) => (
                    <motion.li key={s._id} initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{s.email}</span>
                      <span className="font-pixel text-[9px] uppercase text-night/50">
                        {s.source === 'tester' ? 'crew bat' : 'real human'} · {ago(s.at)}
                      </span>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </div>
        </section>
      </div>

      {brief && (
        <section className="grid gap-8 lg:grid-cols-2">
          <div className="sticker sh-amber -rotate-[0.6deg] bg-[#fff8a8]">
            <p className="label">Scout's notes</p>
            <dl className="mt-3 space-y-3 text-[15px]">
              {(
                [
                  ['Problem', brief.problem],
                  ["Who it's for", brief.audience],
                  ['Our angle', brief.angle],
                  ['Pricing', brief.pricing],
                ] as const
              ).map(([k, v]) =>
                v ? (
                  <div key={k}>
                    <dt className="font-pixel text-[10px] uppercase text-night/50">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ) : null,
              )}
              {brief.features && (
                <div>
                  <dt className="font-pixel text-[10px] uppercase text-night/50">Features</dt>
                  <dd>
                    <ul className="mt-1 space-y-1">
                      {brief.features.map((f) => (
                        <li key={f} className="flex gap-2">
                          <span aria-hidden>✎</span>
                          {f}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
            </dl>
          </div>
          <div className="sticker sh-pink rotate-[0.6deg]">
            <div className="flex items-center gap-3">
              <Mascot who="scout" size={56} />
              <p className="label">Competitors spotted · Firecrawl</p>
            </div>
            {brief.competitors?.length ? (
              <ul className="mt-3 space-y-3 text-[15px]">
                {brief.competitors.map((c) => (
                  <li key={c.url} className="rounded-xl border-2 border-black bg-white/70 p-2.5">
                    <a href={c.url} target="_blank" rel="noreferrer" className="font-display font-extrabold underline decoration-pink decoration-[3px] underline-offset-2">
                      {c.name}
                    </a>
                    <p className="text-sm text-night/75">{c.insight}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-night/60">No direct competitors in the sources. Either genius or a warning sign.</p>
            )}
            {brief.sources && brief.sources.length > 0 && (
              <>
                <p className="mt-4 font-pixel text-[10px] uppercase text-night/50">Pages read</p>
                <ul className="mt-1 space-y-0.5 text-xs">
                  {brief.sources.map((s) => (
                    <li key={s.url} className="truncate">
                      <a href={s.url} target="_blank" rel="noreferrer" className="text-night/70 hover:text-night hover:underline">
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </section>
      )}

      <AnimatePresence>{reveal && <Reveal card={shift.card as Card} mine={shift.isMine} onClose={() => setReveal(false)} />}</AnimatePresence>
    </div>
  );
}

function NightClock({ index, status, started }: { index: number; status: string; started: number }) {
  const label = status === 'done' ? '06:00' : status === 'failed' ? '--:--' : CLOCK[Math.max(0, index)];
  return (
    <div className="crt flex items-center gap-4 px-5 py-3" style={{ boxShadow: '6px 6px 0 0 #ffb23f' }}>
      <div>
        <p className="font-pixel text-[9px] uppercase text-mint/60">night clock</p>
        <p className="text-5xl leading-none">{label}</p>
      </div>
      <div className="text-right">
        <p className="font-pixel text-[10px] uppercase text-amber">
          {status === 'done' ? 'sunrise' : status === 'failed' ? 'crew down' : 'on shift'}
        </p>
        <p className="font-pixel text-[9px] uppercase text-mint/50">started {ago(started)}</p>
      </div>
    </div>
  );
}

function CrewStage({
  stepIndex,
  status,
  events,
  testPassed,
}: {
  stepIndex: number;
  status: string;
  events: { step: string; message: string; kind: string }[];
  testPassed: boolean | null;
}) {
  const running = status === 'running' || status === 'queued';
  return (
    <section className="card sh-mint overflow-visible">
      <ol className="grid grid-cols-5 gap-2 sm:gap-4">
        {STEPS.map((s, i) => {
          const id = s.key as CrewId;
          let state = status === 'done' || i < stepIndex ? 'done' : i === stepIndex ? (status === 'failed' ? 'failed' : running ? 'active' : 'done') : 'todo';
          // The tester can come up empty (no browser credits, signup failed) without stopping the shift. Say so.
          if (s.key === 'tester' && state === 'done' && testPassed !== true) state = 'missed';
          const last = [...events].reverse().find((e) => e.step === s.key);
          return (
            <li key={s.key} className="relative flex flex-col items-center text-center">
              <AnimatePresence>
                {state === 'active' && (
                  <motion.div
                    key={last?.message ?? 'line'}
                    initial={{ scale: 0, y: 10 }}
                    animate={{ scale: 1, y: 0 }}
                    exit={{ scale: 0 }}
                    className="absolute -top-2 left-1/2 z-10 hidden w-56 -translate-x-1/2 -translate-y-full md:block"
                  >
                    <Bubble>{(last?.message ?? CREW[id].line).slice(0, 110)}</Bubble>
                  </motion.div>
                )}
              </AnimatePresence>
              <div
                className={`relative grid w-full place-items-center rounded-2xl border-[3px] border-black py-3 transition-colors ${
                  state === 'active' ? 'bg-amber' : state === 'done' ? 'bg-paper' : state === 'failed' ? 'bg-pink' : state === 'missed' ? 'bg-[#3a3f7a]' : 'bg-ink'
                }`}
              >
                <Mascot who={id} size={72} className="-my-2 scale-[0.7] sm:my-0 sm:scale-100" active={state === 'active'} sleepy={state === 'todo' || state === 'failed' || state === 'missed'} />
                {state === 'missed' && (
                  <span className="stamp-in absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full border-[3px] border-black bg-pink text-sm font-black text-night" title="Didn't get to run">
                    !
                  </span>
                )}
                {state === 'done' && (
                  <span className="stamp-in absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full border-[3px] border-black bg-mint text-sm font-black text-night">
                    ✓
                  </span>
                )}
              </div>
              <p className="mt-2 font-display text-sm font-black sm:text-base">{CREW[id].name}</p>
              <p className="hidden font-pixel text-[8px] uppercase text-white/50 sm:block">{CREW[id].partner}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function MorningHerald({ memo, name, finishedAt }: { memo?: string; name: string; finishedAt: number | null }) {
  return (
    <article className="sticker sh-black relative -rotate-[0.4deg] bg-[#fdf6e6]" style={{ ['--sh' as string]: '#3ee6a8' }}>
      <div className="flex items-end justify-between border-b-[3px] border-black pb-2">
        <p className="font-display text-3xl font-black tracking-tight sm:text-4xl">The Morning Herald</p>
        <Mascot who="briefing" size={60} />
      </div>
      <p className="mt-1 flex justify-between border-b-2 border-black pb-1 font-pixel text-[9px] uppercase text-night/60">
        <span>{finishedAt ? new Date(finishedAt).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) : 'Late edition'}</span>
        <span>Special report: {name}</span>
      </p>
      {memo ? (
        <p className="mt-4 whitespace-pre-line text-[16px] leading-relaxed first-letter:float-left first-letter:mr-2 first-letter:font-display first-letter:text-5xl first-letter:font-black first-letter:leading-none">
          {memo}
        </p>
      ) : (
        <p className="mt-4 text-night/60">Herald is still writing. Check back at sunrise.</p>
      )}
    </article>
  );
}

function Typewriter({ text }: { text: string }) {
  const [n, setN] = useState(() => (quiet() ? text.length : 0));
  useEffect(() => {
    if (quiet()) {
      setN(text.length);
      return;
    }
    setN(0);
    const t = window.setInterval(() => setN((x) => (x >= text.length ? x : x + 2)), 18);
    return () => window.clearInterval(t);
  }, [text]);
  return <>{text.slice(0, n)}</>;
}

function BragButton({ card, checks, status, night }: { card: Card; checks: Checks | null; status: string; night: Date }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    const crew = ['🟩', '🟩', card.checksTotal ? '🟩' : '⬛', card.testPassed ? '🟩' : '🟥', status === 'done' ? '🟩' : '⬛'].join('');
    const stamps = checks ? checks.checks.map((c) => (c.ok ? '✅' : '❌')).join('') : '';
    const text = [
      `Nightshift ☾ ${night.toLocaleDateString()}`,
      `${crew} crew`,
      stamps && `${stamps} ${checks!.passed}/${checks!.total}`,
      `★ ${rarityStyle(card.rarity).label.toUpperCase()} · ${card.score}/100`,
      window.location.origin,
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }
  return (
    <button className="btn btn-mint px-3 py-1.5 text-sm" onClick={() => void copy()}>
      {copied ? 'Copied ✓' : '⧉ Copy brag'}
    </button>
  );
}

function Reveal({ card, mine, onClose }: { card: Card; mine: boolean; onClose: () => void }) {
  const [flipped, setFlipped] = useState(true);
  const [xp, setXp] = useState(0);
  const st = rarityStyle(card.rarity);
  useEffect(() => {
    const t1 = window.setTimeout(() => {
      setFlipped(false);
      if (!quiet()) {
        const big = card.rarity === 'epic' || card.rarity === 'legendary';
        const colors = ['#ffb23f', '#ff5fa2', '#3ee6a8', '#7cc6ff', '#ffe45c'];
        confetti({ particleCount: big ? 220 : 110, spread: big ? 120 : 80, origin: { y: 0.6 }, colors, disableForReducedMotion: true });
        if (big) confetti({ particleCount: 80, spread: 360, startVelocity: 25, shapes: ['star'], colors, disableForReducedMotion: true });
      }
    }, 900);
    let raf = 0;
    const start = performance.now() + 1100;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / 900));
      setXp(Math.round(card.xp * p));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      window.clearTimeout(t1);
      cancelAnimationFrame(raf);
    };
  }, [card.rarity, card.xp]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-night/80 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Your new idea card"
    >
      <motion.div
        initial={{ scale: 0.6, y: 60 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 16 }}
        className="flex flex-col items-center gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <Mascot who="briefing" size={70} active />
          <Bubble>Cock-a-doodle-DONE. Your card is in.</Bubble>
        </div>
        <IdeaCard card={card} size="lg" flipped={flipped} />
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: flipped ? 0 : 1, y: flipped ? 10 : 0 }} className="flex flex-col items-center gap-1">
          <p className="font-display text-4xl font-black" style={{ color: st.band }}>
            {st.label}!
          </p>
          <p className="font-crt text-3xl text-mint">+{xp} XP</p>
        </motion.div>
        <button className="btn" onClick={onClose}>
          {mine ? 'Add to my deck' : 'Nice card'}
        </button>
      </motion.div>
    </motion.div>
  );
}
