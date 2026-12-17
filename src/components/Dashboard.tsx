import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { ago, go } from '../lib/route';
import { Sentry } from '../instrument';
import type { Id } from '../../convex/_generated/dataModel';

export function Dashboard() {
  const shifts = useQuery(api.shifts.mine);
  const keys = useQuery(api.keys.mine);
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <NewShift ownLlm={!!keys?.keys.some((k) => ['gemini', 'anthropic', 'openai', 'openrouter'].includes(k.provider))} />
      <section className="card">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-white/50">Your shifts</h2>
        {shifts === undefined ? (
          <p className="mt-4 text-sm text-white/40">Loading…</p>
        ) : shifts.length === 0 ? (
          <p className="mt-4 text-sm text-white/50">No shifts yet. Pitch your first idea.</p>
        ) : (
          <ul className="mt-4 flex flex-col divide-y divide-line/60">
            {shifts.map((s) => (
              <li key={s._id}>
                <button onClick={() => go(`/shift/${s._id}`)} className="flex w-full items-center justify-between py-3 text-left hover:text-glow">
                  <span className="truncate pr-3 font-medium">{s.title}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-white/50">
                    <StatusDot status={s.status} />
                    {s.status === 'running' ? s.currentStep : s.status} · {ago(s._creationTime)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function StatusDot({ status }: { status: string }) {
  const color =
    status === 'done' ? 'bg-emerald-400' : status === 'failed' ? 'bg-rose-400' : status === 'running' ? 'bg-glow twinkle' : 'bg-white/30';
  return <span className={`inline-block h-2 w-2 rounded-full ${color}`} />;
}

function NewShift({ ownLlm }: { ownLlm: boolean }) {
  const generateUploadUrl = useMutation(api.shifts.generateUploadUrl);
  const create = useMutation(api.shifts.create);
  const [text, setText] = useState('');
  const [audio, setAudio] = useState<Blob | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearInterval(timer.current);
  }, []);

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
    recorder.current?.state === 'recording' && recorder.current.stop();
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
        create({ pitchText: text.trim() || undefined, audioId }),
      );
      go(`/shift/${id}`);
    } catch (e) {
      setError(String((e as Error)?.message ?? e).replace(/^.*Uncaught Error: /, '').split('\n')[0]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2 className="text-xl font-semibold">Clock in a new shift</h2>
      <p className="mt-1 text-sm text-white/60">Tell the crew your idea like you would tell a friend. Thirty seconds is plenty.</p>

      <div className="mt-5 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line p-6">
        {recording ? (
          <button className="btn-primary bg-rose-500 px-6 py-3" onClick={stopRecording}>
            ■ Stop · {seconds}s
          </button>
        ) : (
          <button className="btn-primary px-6 py-3" onClick={() => void startRecording()} disabled={busy}>
            ● {audio ? 'Record again' : 'Record a voice note'}
          </button>
        )}
        {audio && !recording && (
          <div className="flex w-full items-center gap-3">
            <audio controls src={URL.createObjectURL(audio)} className="w-full" />
            <button className="btn-ghost" onClick={() => setAudio(null)}>
              Discard
            </button>
          </div>
        )}
        <p className="text-xs text-white/40">Transcribed by AssemblyAI</p>
      </div>

      <div className="my-4 flex items-center gap-3 text-xs text-white/40">
        <span className="h-px flex-1 bg-line" /> or type it <span className="h-px flex-1 bg-line" />
      </div>
      <textarea
        className="input min-h-28"
        placeholder="An app that turns a photo of your fridge into a 3-day meal plan for busy parents…"
        value={text}
        maxLength={4000}
        onChange={(e) => setText(e.target.value)}
      />

      {error && <p className="mt-3 rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{error}</p>}
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-white/40">{ownLlm ? 'Running on your own LLM key.' : 'Free crew: 3 shifts a day.'}</p>
        <button className="btn-primary" disabled={busy || recording || (!audio && !text.trim())} onClick={() => void submit()}>
          {busy ? 'Clocking in…' : 'Start the night shift →'}
        </button>
      </div>
    </section>
  );
}
