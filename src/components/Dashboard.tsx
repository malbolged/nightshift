import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { motion } from 'motion/react';
import { api } from '../../convex/_generated/api';
import { dareFor, localNightKey } from '../../convex/lib/game';
import { ago, go, STEPS } from '../lib/route';
import { Sentry } from '../instrument';
import type { Id } from '../../convex/_generated/dataModel';
import { Bubble, CREW, Mascot } from './Crew';
import { IdeaCard } from './IdeaCard';
import { BadgeCabinet, Celebrations, Hud } from './Hud';

export const DARE_KEY = 'nightshift.takeDare';

export function Dashboard() {
  const today = useMemo(() => localNightKey(), []);
  const me = useQuery(api.game.me, { today });
  const shifts = useQuery(api.shifts.mine);
  const keys = useQuery(api.keys.mine);
  const ownLlm = !!keys?.keys.some((k) => ['gemini', 'anthropic', 'openai', 'openrouter'].includes(k.provider));

  return (
    <div className="flex flex-col gap-8">
      {me ? <Hud me={me} /> : <div className="card h-32 animate-pulse" />}
      {me && <Celebrations me={me} />}

      <div className="grid gap-8 lg:grid-cols-[1.05fr_1fr]">
        <NewShift ownLlm={ownLlm} today={today} fuelLeft={me?.fuel.left ?? 3} />
        <Deck shifts={shifts} />
      </div>

      {me && <BadgeCabinet me={me} />}
    </div>
  );
}

function Deck({ shifts }: { shifts: ReturnType<typeof useQuery<typeof api.shifts.mine>> }) {
  return (
    <section className="card sh-sky">
      <div className="flex items-baseline justify-between">
        <h2 className="label text-sky">Your idea deck</h2>
        {shifts && <span className="font-pixel text-[10px] text-white/50">{shifts.filter((s) => s.status === 'done').length} minted</span>}
      </div>
      {shifts === undefined ? (
        <p className="mt-6 font-pixel text-xs uppercase text-white/40">Shuffling…</p>
      ) : shifts.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 text-center">
          <Mascot who="scout" size={110} sleepy />
          <p className="font-display text-xl font-extrabold">Empty deck. Suspiciously quiet.</p>
          <p className="max-w-xs text-sm text-white/60">Pitch your first idea and the crew mints your first card by sunrise.</p>
        </div>
      ) : (
        <div className="mt-6 flex max-h-[640px] flex-wrap justify-center gap-6 overflow-y-auto px-1 pb-4 pt-1 sm:justify-start">
          {shifts.map((s, i) => {
            const running = s.status === 'running' || s.status === 'queued';
            const step = STEPS.find((x) => x.key === s.currentStep);
            return (
              <div key={s._id} className="flex flex-col items-center gap-1.5">
                <IdeaCard
                  card={s.card}
                  size="sm"
                  tilt={[-2, 2, -1, 1.5][i % 4]}
                  pending={running ? `${step ? CREW[step.key].name : 'Crew'} at work` : s.status === 'failed' ? 'crew tripped' : undefined}
                  onClick={() => go(`/shift/${s._id}`)}
                />
                <span className="font-pixel text-[9px] uppercase text-white/40">{ago(s._creationTime)}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function NewShift({ ownLlm, today, fuelLeft }: { ownLlm: boolean; today: string; fuelLeft: number }) {
  const generateUploadUrl = useMutation(api.shifts.generateUploadUrl);
  const create = useMutation(api.shifts.create);
  const dare = dareFor(today);
  const [text, setText] = useState('');
  const [onDare, setOnDare] = useState(false);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);
  const audioUrl = useMemo(() => (audio ? URL.createObjectURL(audio) : null), [audio]);

  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current);
    },
    [],
  );

  // Coming back from the landing page's "take the dare" button.
  useEffect(() => {
    if (localStorage.getItem(DARE_KEY) === today) {
      localStorage.removeItem(DARE_KEY);
      takeDare();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);

  function takeDare() {
    setOnDare(true);
    setText((t) => t || `Tonight's dare: ${dare}. My take: `);
  }

  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setAudio(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
      };
      rec.start();
      recorder.current = rec;
      setRecording(true);
      setSeconds(0);
      timer.current = window.setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= 120) stopRecording();
          return s + 1;
        });
      }, 1000);
    } catch {
      setError('Microphone blocked. You can type the pitch instead.');
    }
  }

  function stopRecording() {
    if (recorder.current?.state === 'recording') recorder.current.stop();
    if (timer.current) window.clearInterval(timer.current);
    setRecording(false);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      let audioId: Id<'_storage'> | undefined;
      if (audio) {
        const url = await generateUploadUrl();
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': audio.type }, body: audio });
        audioId = (await res.json()).storageId;
      }
      const id = await Sentry.startSpan({ name: 'shift.create', op: 'nightshift' }, () =>
        create({ pitchText: text.trim() || undefined, audioId, dare: onDare || undefined, nightKey: today }),
      );
      go(`/shift/${id}`);
    } catch (e) {
      setError(
        String((e as Error)?.message ?? e)
          .replace(/^.*Uncaught Error: /, '')
          .split('\n')[0],
      );
    } finally {
      setBusy(false);
    }
  }

  const empty = !ownLlm && fuelLeft <= 0;
  return (
    <section className="flex flex-col gap-6">
      {/* Tonight's dare */}
      <div className={`sticker sh-black -rotate-1 ${onDare ? 'bg-mint' : 'bg-lemon'}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="label">Tonight's dare · +30 xp</p>
            <p className="mt-1 font-display text-2xl font-black leading-tight">“Pitch {dare}.”</p>
          </div>
          <span className="text-3xl" aria-hidden>
            ⚑
          </span>
        </div>
        <button className="btn btn-pink mt-3 px-4 py-2" onClick={takeDare} disabled={onDare}>
          {onDare ? 'Dare accepted ✓' : 'Take the dare'}
        </button>
      </div>

      {/* The Moonline */}
      <div className="card sh-pink">
        <div className="flex items-center gap-4">
          <Mascot who="pitch" size={84} active={recording} />
          <div>
            <h2 className="font-display text-2xl font-black leading-tight">Call the Moonline</h2>
            <p className="text-sm text-white/60">Tell the crew your idea like you'd tell a friend. Thirty seconds is plenty.</p>
          </div>
        </div>

        <div className="mt-5 flex flex-col items-center gap-3 rounded-2xl border-[3px] border-dashed border-line p-5">
          {recording ? (
            <>
              <div className="flex h-10 items-end gap-1" aria-hidden>
                {Array.from({ length: 14 }, (_, i) => (
                  <span key={i} className="eq w-2 rounded-sm bg-pink" style={{ animationDelay: `${(i % 5) * 0.12}s` }} />
                ))}
              </div>
              <button className="btn btn-paper px-6 py-3" onClick={stopRecording}>
                ■ Hang up · {seconds}s
              </button>
            </>
          ) : (
            <button className="btn btn-pink px-6 py-3 text-lg" onClick={() => void startRecording()} disabled={busy}>
              ● {audio ? 'Record again' : 'Record a voice note'}
            </button>
          )}
          {audio && audioUrl && !recording && (
            <div className="flex w-full items-center gap-3">
              <audio controls src={audioUrl} className="w-full" />
              <button className="btn-ghost" onClick={() => setAudio(null)}>
                Toss
              </button>
            </div>
          )}
          <p className="font-pixel text-[9px] uppercase text-white/40">Transcribed by AssemblyAI</p>
        </div>

        <div className="my-4 flex items-center gap-3 font-pixel text-[10px] uppercase text-white/40">
          <span className="h-[3px] flex-1 rounded bg-line" /> or type it <span className="h-[3px] flex-1 rounded bg-line" />
        </div>
        <textarea
          className="input min-h-28"
          placeholder="An app that turns a photo of your fridge into a 3-day meal plan for busy parents…"
          value={text}
          maxLength={4000}
          onChange={(e) => setText(e.target.value)}
        />

        {error && (
          <motion.div initial={{ scale: 0.9, rotate: -2 }} animate={{ scale: 1, rotate: 0 }} className="mt-4 flex items-start gap-3">
            <Mascot who="scout" size={48} sleepy />
            <Bubble tone="pink">{error}</Bubble>
          </motion.div>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="font-pixel text-[10px] uppercase text-white/50">
            {ownLlm ? 'Running on your own key · no cap' : empty ? 'Crew is out of fuel tonight' : `${fuelLeft} free shift${fuelLeft === 1 ? '' : 's'} left tonight`}
          </p>
          <button className="btn px-6 py-3 text-base" disabled={busy || recording || empty || (!audio && !text.trim())} onClick={() => void submit()}>
            {busy ? 'Waking the crew…' : 'Start the night shift →'}
          </button>
        </div>
      </div>
    </section>
  );
}
