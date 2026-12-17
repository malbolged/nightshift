import { useEffect, useRef } from 'react';
import { useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { ago, go, SITE_URL, STEPS } from '../lib/route';
import { StatusDot } from './Dashboard';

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

function safeParse<T>(s: string | null): T | null {
  if (!s) return null;
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}

export function WarRoom({ shiftId }: { shiftId: Id<'shifts'> }) {
  const shift = useQuery(api.shifts.get, { shiftId });
  const events = useQuery(api.shifts.events, { shiftId }) ?? [];
  const logBox = useRef<HTMLDivElement>(null);
  // Keep the newest log line in view without scrolling the whole page.
  useEffect(() => {
    const el = logBox.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [events.length]);

  if (shift === undefined) return <p className="mt-24 text-center text-white/50">Finding the war room…</p>;
  if (shift === null)
    return (
      <div className="mt-24 text-center">
        <p className="text-white/60">This shift doesn't exist, or it isn't yours.</p>
        <button className="btn-ghost mt-4" onClick={() => go('/')}>
          Back
        </button>
      </div>
    );

  const brief = safeParse<Brief>(shift.brief);
  const checks = safeParse<Checks>(shift.siteChecks);
  const stepIndex = STEPS.findIndex((s) => s.key === shift.currentStep);
  const running = shift.status === 'running' || shift.status === 'queued';
  const siteUrl = `${SITE_URL}/s/${shift._id}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <button className="text-xs text-white/40 hover:text-white" onClick={() => go('/')}>
            ← All shifts
          </button>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{brief?.name ?? shift.title}</h1>
          {brief?.tagline && <p className="mt-1 text-white/60">{brief.tagline}</p>}
        </div>
        <div className="flex items-center gap-2 text-sm text-white/60">
          <StatusDot status={shift.status} />
          {running ? 'Crew is working' : shift.status === 'done' ? 'Shift complete' : 'Shift failed'} · started{' '}
          {ago(shift._creationTime)}
          {shift.llmLabel && <span className="chip">{shift.llmLabel}</span>}
        </div>
      </div>

      {/* Step rail */}
      <ol className="grid gap-2 sm:grid-cols-5">
        {STEPS.map((s, i) => {
          const state =
            shift.status === 'done' || i < stepIndex ? 'done' : i === stepIndex ? (shift.status === 'failed' ? 'failed' : 'active') : 'todo';
          return (
            <li
              key={s.key}
              className={`rounded-xl border p-3 text-sm ${
                state === 'done'
                  ? 'border-emerald-400/40 bg-emerald-400/5'
                  : state === 'active'
                    ? 'border-glow bg-glow/10'
                    : state === 'failed'
                      ? 'border-rose-400/60 bg-rose-400/10'
                      : 'border-line bg-ink/50 opacity-60'
              }`}
            >
              <p className="font-semibold">
                {state === 'done' ? '✓ ' : state === 'active' ? '◌ ' : state === 'failed' ? '✕ ' : ''}
                {s.label}
              </p>
              <p className="text-xs text-glow/90">{s.who}</p>
            </li>
          );
        })}
      </ol>

      {shift.error && <p className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{shift.error}</p>}

      {brief?.memo && (
        <section className="card border-moon/30 bg-gradient-to-br from-panel to-ink">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-moon">☀ Morning briefing</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-white/85">{brief.memo}</p>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        {/* Live log */}
        <section className="card flex max-h-[560px] flex-col">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white/50">Night log</h2>
          <div ref={logBox} className="mt-3 flex-1 overflow-y-auto pr-1 font-mono text-[12.5px] leading-relaxed">
            {events.length === 0 && <p className="text-white/40">Waiting for the crew to clock in…</p>}
            {events.map((e) => (
              <div key={e._id} className="flex gap-2 border-b border-line/30 py-1.5">
                <span className="w-16 shrink-0 text-white/30">{new Date(e._creationTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</span>
                <span
                  className={`shrink-0 ${
                    e.kind === 'error' ? 'text-rose-300' : e.kind === 'done' ? 'text-emerald-300' : e.kind === 'skip' ? 'text-white/40' : 'text-glow'
                  }`}
                >
                  {e.kind === 'error' ? '✕' : e.kind === 'done' ? '✓' : e.kind === 'skip' ? '–' : '›'}
                </span>
                <span className="text-white/80">
                  {e.partner && <span className="mr-1 text-moon/80">[{e.partner}]</span>}
                  {e.message}
                </span>
              </div>
            ))}
            {running && <p className="twinkle mt-2 text-glow">▍</p>}
          </div>
        </section>

        {/* Product */}
        <section className="card flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white/50">
              {shift.liveViewUrl ? 'Tester is browsing live' : 'The page'}
            </h2>
            {shift.hasSite && (
              <a className="btn-ghost py-1 text-xs" href={siteUrl} target="_blank" rel="noreferrer">
                Open site ↗
              </a>
            )}
          </div>
          {shift.liveViewUrl ? (
            <iframe title="Anchor Browser live view" src={shift.liveViewUrl} className="h-[420px] w-full rounded-xl border border-line bg-black" />
          ) : shift.hasSite ? (
            <iframe title="Generated landing page" src={siteUrl} className="h-[420px] w-full rounded-xl border border-line bg-white" />
          ) : (
            <div className="grid h-[420px] place-items-center rounded-xl border border-dashed border-line text-sm text-white/40">
              The Builder hasn't shipped the page yet.
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-ink/60 p-3">
              <p className="text-xs font-semibold text-white/50">Sandbox checks · Daytona</p>
              {checks ? (
                <>
                  <p className="mt-1 text-lg font-semibold">
                    {checks.passed}/{checks.total}
                  </p>
                  <ul className="mt-1 space-y-0.5 text-xs">
                    {checks.checks.map((c) => (
                      <li key={c.name} className={c.ok ? 'text-emerald-300/90' : 'text-rose-300/90'}>
                        {c.ok ? '✓' : '✕'} {c.name}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-1 text-xs text-white/40">Not run yet.</p>
              )}
            </div>
            <div className="rounded-xl border border-line bg-ink/60 p-3">
              <p className="text-xs font-semibold text-white/50">Browser test · Anchor Browser</p>
              {shift.testReport ? (
                <>
                  <p className={`mt-1 text-lg font-semibold ${shift.testPassed ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {shift.testPassed ? 'Signup works' : 'Signup failed'}
                  </p>
                  <p className="mt-1 text-xs text-white/60">{shift.testReport}</p>
                </>
              ) : (
                <p className="mt-1 text-xs text-white/40">Not run yet.</p>
              )}
              {shift.screenshotUrl && (
                <a href={shift.screenshotUrl} target="_blank" rel="noreferrer">
                  <img src={shift.screenshotUrl} alt="Screenshot taken by the tester's browser" className="mt-2 rounded-lg border border-line" />
                </a>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-line bg-ink/60 p-3">
            <p className="text-xs font-semibold text-white/50">Waitlist · live</p>
            {shift.signups.length === 0 ? (
              <p className="mt-1 text-xs text-white/40">No signups yet. Share the site link.</p>
            ) : (
              <ul className="mt-1 space-y-0.5 text-xs text-white/70">
                {shift.signups.map((s) => (
                  <li key={s._id}>
                    {s.email} <span className="text-white/30">· {s.source === 'tester' ? 'crew tester' : 'visitor'} · {ago(s.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {brief && (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="card">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white/50">Scout's brief</h2>
            <dl className="mt-3 space-y-3 text-sm">
              {(
                [
                  ['Problem', brief.problem],
                  ['Audience', brief.audience],
                  ['Our angle', brief.angle],
                  ['Pricing', brief.pricing],
                ] as const
              ).map(([k, v]) =>
                v ? (
                  <div key={k}>
                    <dt className="text-xs text-white/40">{k}</dt>
                    <dd className="text-white/85">{v}</dd>
                  </div>
                ) : null,
              )}
              {brief.features && (
                <div>
                  <dt className="text-xs text-white/40">Features</dt>
                  <dd>
                    <ul className="list-inside list-disc text-white/85">
                      {brief.features.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
            </dl>
          </div>
          <div className="card">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white/50">Competitors · Firecrawl</h2>
            {brief.competitors?.length ? (
              <ul className="mt-3 space-y-3 text-sm">
                {brief.competitors.map((c) => (
                  <li key={c.url}>
                    <a href={c.url} target="_blank" rel="noreferrer" className="font-medium text-glow hover:underline">
                      {c.name}
                    </a>
                    <p className="text-white/70">{c.insight}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-white/40">No direct competitors found in the sources.</p>
            )}
            {brief.sources && brief.sources.length > 0 && (
              <>
                <p className="mt-4 text-xs text-white/40">Pages read</p>
                <ul className="mt-1 space-y-0.5 text-xs">
                  {brief.sources.map((s) => (
                    <li key={s.url} className="truncate">
                      <a href={s.url} target="_blank" rel="noreferrer" className="text-white/60 hover:text-white">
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
    </div>
  );
}
