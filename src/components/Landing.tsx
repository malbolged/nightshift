import { useQuery } from 'convex/react';
import { useAuth } from '@workos-inc/authkit-react';
import { api } from '../../convex/_generated/api';
import { go, STEPS } from '../lib/route';

export function Landing() {
  const { signIn } = useAuth();
  const demos = useQuery(api.shifts.demos) ?? [];
  return (
    <div className="flex flex-col gap-16">
      <section className="mx-auto mt-10 max-w-3xl text-center">
        <span className="chip">Build Break 2026 · overnight AI crew</span>
        <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
          Pitch it tonight.
          <br />
          <span className="bg-gradient-to-r from-moon via-glow to-dawn bg-clip-text text-transparent">
            Wake up to a startup.
          </span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-white/70">
          Leave a voice note about your idea. While you sleep, a crew of agents researches competitors, builds a landing
          page, checks it in a sandbox, sends a real browser to join the waitlist, and writes your morning briefing.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button className="btn-primary px-6 py-3 text-base" onClick={() => void signIn()}>
            Start a night shift
          </button>
          {demos[0] && (
            <button className="btn-ghost px-6 py-3 text-base" onClick={() => go(`/shift/${demos[0]._id}`)}>
              Watch a finished shift
            </button>
          )}
        </div>
        <p className="mt-3 text-xs text-white/40">Free crew: 3 shifts a day. Bring your own keys for unlimited.</p>
      </section>

      <section className="grid gap-3 sm:grid-cols-5">
        {STEPS.map((s, i) => (
          <div key={s.key} className="card p-4">
            <p className="text-xs text-white/40">0{i + 1}</p>
            <p className="mt-1 font-semibold">{s.label}</p>
            <p className="mt-1 text-xs text-glow">{s.who}</p>
            <p className="mt-2 text-xs text-white/60">{s.blurb}</p>
          </div>
        ))}
      </section>

      {demos.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-white/50">Finished shifts</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {demos.map((d) => (
              <button key={d._id} onClick={() => go(`/shift/${d._id}`)} className="card text-left transition hover:border-glow/60">
                <p className="font-semibold">{d.title}</p>
                <p className="mt-1 text-xs text-white/50">{d.status}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
