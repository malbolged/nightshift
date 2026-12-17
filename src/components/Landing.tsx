import { useQuery } from 'convex/react';
import { useAuth } from '@workos-inc/authkit-react';
import { motion } from 'motion/react';
import { api } from '../../convex/_generated/api';
import { BADGES, RARITIES, dareFor, localNightKey } from '../../convex/lib/game';
import { go } from '../lib/route';
import { Bubble, CREW, Mascot, type CrewId } from './Crew';
import { IdeaCard, RARITY_STYLE } from './IdeaCard';
import { RankLadder } from './Hud';
import { DARE_KEY } from './Dashboard';

const ORDER: CrewId[] = ['pitch', 'scout', 'builder', 'tester', 'briefing'];
const CLOCK = ['00:00', '00:40', '02:10', '04:00', '06:00'];

export function Landing() {
  const { signIn } = useAuth();
  const demos = useQuery(api.shifts.demos) ?? [];
  const dare = dareFor(localNightKey());
  return (
    <div className="flex flex-col gap-24">
      {/* Hero */}
      <section className="mt-6 grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <span className="chip -rotate-2">Build Break 2026 · open all night</span>
          <h1 className="mt-5 font-display text-5xl font-black leading-[0.95] tracking-tight sm:text-7xl">
            Pitch it at
            <br />
            <span className="relative inline-block">
              <span className="relative z-10">midnight.</span>
              <span className="absolute -bottom-1 left-0 -z-0 h-5 w-full -rotate-1 rounded bg-pink/80" aria-hidden />
            </span>
            <br />
            Wake up to a <span className="text-amber">startup.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75">
            Leave a voice note. A crew of very dedicated night animals snoops on your competitors, builds a landing page, checks it in a
            sandbox, signs up in a real browser and has a briefing on your pillow by sunrise. Every night becomes a collectible idea card.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button className="btn btn-pink px-7 py-3.5 text-lg" onClick={() => void signIn()}>
              Clock in, it's free →
            </button>
            {demos[0] && (
              <button className="btn btn-paper px-6 py-3.5 text-lg" onClick={() => go(`/shift/${demos[0]._id}`)}>
                Watch a finished night
              </button>
            )}
          </div>
          <p className="mt-4 font-pixel text-[11px] uppercase text-white/50">3 free shifts a night · bring your own keys for more</p>
        </div>

        {/* The office window */}
        <div className="relative mx-auto w-full max-w-md">
          <div className="sticker sh-amber relative rotate-1 bg-[#1b1f4a] p-4">
            <div className="grid grid-cols-2 gap-3">
              {(['scout', 'builder', 'tester', 'briefing'] as CrewId[]).map((w, i) => (
                <div key={w} className="relative grid h-36 place-items-center rounded-xl border-[3px] border-black bg-[#ffcf6b]">
                  <Mascot who={w} size={96} active={i === 1} sleepy={w === 'briefing'} />
                  <span className="absolute bottom-1 left-2 font-pixel text-[9px] uppercase text-night/70">{CREW[w].name}</span>
                </div>
              ))}
            </div>
            <motion.div
              initial={{ scale: 0, rotate: -8 }}
              animate={{ scale: 1, rotate: -4 }}
              transition={{ delay: 0.6, type: 'spring', stiffness: 220, damping: 12 }}
              className="absolute -left-6 -top-10 w-56"
            >
              <Bubble tone="pink">“Builder’s on page 3. Herald is napping until dawn.”</Bubble>
            </motion.div>
          </div>
          <div className="drift absolute -bottom-8 -right-4 rotate-6">
            <Mascot who="pitch" size={92} />
          </div>
        </div>
      </section>

      {/* Crew */}
      <section>
        <h2 className="font-display text-4xl font-black tracking-tight">Meet the night crew</h2>
        <p className="mt-2 text-white/60">Five specialists. Zero sleep. Each one powered by a real partner API.</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {ORDER.map((id, i) => {
            const c = CREW[id];
            return (
              <motion.div
                key={id}
                initial={{ y: 30, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="sticker wobble-hover flex flex-col items-center text-center"
                style={{ ['--sh' as string]: c.color, ['--r' as string]: `${i % 2 ? 1.5 : -1.5}deg`, transform: `rotate(${i % 2 ? 1.5 : -1.5}deg)` }}
              >
                <Mascot who={id} size={92} />
                <p className="mt-2 font-display text-xl font-black">{c.name}</p>
                <p className="font-pixel text-[9px] uppercase text-night/50">the {c.animal}</p>
                <p className="mt-2 text-sm font-semibold">{c.job}</p>
                <p className="mt-auto pt-3 text-[12px] italic text-night/60">“{c.line}”</p>
                <span className="mt-3 rounded-full border-2 border-black px-2 py-0.5 font-pixel text-[9px] uppercase" style={{ background: c.color }}>
                  {c.partner}
                </span>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* A night, hour by hour */}
      <section className="card sh-sky">
        <h2 className="font-display text-3xl font-black tracking-tight">How a night goes</h2>
        <div className="relative mt-8">
          <div className="absolute left-0 right-0 top-[22px] h-2 sm:top-[31px] rounded-full border-2 border-black bg-gradient-to-r from-[#1b1f55] via-[#6b2f63] to-[#ffb23f]" />
          <ol className="relative grid grid-cols-5 gap-2">
            {ORDER.map((id, i) => (
              <li key={id} className="flex flex-col items-center text-center">
                <span className="z-10 grid h-[52px] w-[52px] place-items-center rounded-full border-[3px] border-black bg-paper sm:h-[70px] sm:w-[70px]">
                  <Mascot who={id} size={58} className="scale-[0.72] sm:scale-100" />
                </span>
                <span className="mt-2 font-crt text-2xl text-amber">{CLOCK[i]}</span>
                <span className="text-xs font-bold sm:text-sm">{CREW[id].job}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Demo cards */}
      {demos.length > 0 && (
        <section>
          <h2 className="font-display text-4xl font-black tracking-tight">Fresh off the night shift</h2>
          <p className="mt-2 text-white/60">Real ideas, really built overnight by the crew. Tap a card to open its war room.</p>
          <div className="mt-10 flex flex-wrap justify-center gap-8 sm:justify-start">
            {demos.map((d, i) => (
              <IdeaCard key={d._id} card={d.card} tilt={[-4, 3, -2, 5, -3][i % 5]} onClick={() => go(`/shift/${d._id}`)} />
            ))}
          </div>
        </section>
      )}

      {/* The game */}
      <section className="grid items-start gap-6 lg:grid-cols-3">
        <div className="sticker sh-pink -rotate-1">
          <p className="label text-pink">Collect</p>
          <h3 className="mt-1 font-display text-2xl font-black">Every night mints a card</h3>
          <p className="mt-2 text-sm text-night/70">
            Rarity comes from what the crew proved: competitors found, sandbox checks passed, a real browser signup.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {RARITIES.slice()
              .reverse()
              .map((r) => (
                <span key={r.id} className="rounded-lg border-2 border-black px-2 py-0.5 font-pixel text-[9px] uppercase" style={{ background: RARITY_STYLE[r.id].band }}>
                  {RARITY_STYLE[r.id].label}
                </span>
              ))}
          </div>
        </div>
        <div className="sticker sh-mint rotate-1">
          <p className="label text-[#14a874]">Streak</p>
          <h3 className="mt-1 font-display text-2xl font-black">Keep the moon chain lit</h3>
          <p className="mt-2 text-sm text-night/70">
            Pitch anything, any night, and a moon lights up. Seven in a row earns a Night Off pass for the nights life happens.
          </p>
          <div className="mt-4 flex gap-1">
            {[1, 1, 1, 0, 1, 1, 1].map((l, i) => (
              <svg key={i} width="26" height="26" viewBox="0 0 32 32" aria-hidden>
                <circle cx="16" cy="16" r="12" fill={l ? '#ffe7a8' : '#1b1f4a'} stroke="#000" strokeWidth="2.5" />
              </svg>
            ))}
          </div>
        </div>
        <div className="sticker sh-amber -rotate-[0.5deg]">
          <p className="label text-[#c47a00]">Climb</p>
          <h3 className="mt-1 font-display text-2xl font-black">Sleepwalker to Nocturnal Legend</h3>
          <p className="mt-2 text-sm text-night/70">
            XP for every finished night, bonus XP for daring ideas and for real humans joining your waitlists. {BADGES.length} badges to hunt.
          </p>
          <div className="mt-4 scale-90 origin-left">
            <RankLadder />
          </div>
        </div>
      </section>

      {/* Dare */}
      <section className="sticker sh-black mx-auto flex max-w-3xl -rotate-1 flex-col items-center gap-4 bg-lemon text-center">
        <span className="chip bg-pink">Tonight's dare</span>
        <p className="font-display text-3xl font-black leading-tight">“Pitch {dare}.”</p>
        <p className="text-sm text-night/70">One dare a night, the same for everyone. Take it for +30 XP and a dare stamp on your card.</p>
        <button
          className="btn btn-pink px-7 py-3 text-lg"
          onClick={() => {
            localStorage.setItem(DARE_KEY, localNightKey());
            void signIn();
          }}
        >
          I'll take that dare
        </button>
      </section>
    </div>
  );
}
