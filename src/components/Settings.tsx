import { useState } from 'react';
import { useAction, useMutation, useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { Bubble, Mascot } from './Crew';

type Provider = 'gemini' | 'anthropic' | 'openai' | 'openrouter' | 'assemblyai' | 'firecrawl' | 'daytona' | 'anchorbrowser';

const LLMS: { id: Provider; name: string; hint: string; modelHint: string; link: string }[] = [
  { id: 'gemini', name: 'Google Gemini', hint: 'Free tier available', modelHint: 'gemini-4-hydrogen', link: 'https://aistudio.google.com/api-keys' },
  { id: 'anthropic', name: 'Anthropic', hint: 'Claude models', modelHint: 'claude-sonnet-5-5', link: 'https://console.anthropic.com/settings/keys' },
  { id: 'openai', name: 'OpenAI', hint: 'GPT models', modelHint: 'gpt-5.5', link: 'https://platform.openai.com/api-keys' },
  { id: 'openrouter', name: 'OpenRouter', hint: 'Any model, one key', modelHint: 'openrouter/auto', link: 'https://openrouter.ai/keys' },
];

const PARTNERS: { id: Provider; name: string; role: string; link: string }[] = [
  { id: 'assemblyai', name: 'AssemblyAI', role: 'Transcribes your voice note', link: 'https://www.assemblyai.com/dashboard/api-keys' },
  { id: 'firecrawl', name: 'Firecrawl', role: 'Scout reads competitor sites', link: 'https://www.firecrawl.dev/app/api-keys' },
  { id: 'daytona', name: 'Daytona', role: 'Builder checks the page in a sandbox', link: 'https://app.daytona.io/dashboard/keys' },
  { id: 'anchorbrowser', name: 'Anchor Browser', role: 'Tester drives a real browser', link: 'https://app.anchorbrowser.io/api-keys' },
];

export function Settings() {
  const data = useQuery(api.keys.mine);
  const setLlm = useMutation(api.keys.setLlmProvider);
  const saved = new Map((data?.keys ?? []).map((k) => [k.provider, k]));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-5">
        <Mascot who="builder" size={110} />
        <div className="max-w-2xl">
          <Bubble className="mb-3 inline-block">Every key you bring is one less nap I take.</Bubble>
          <h1 className="font-display text-4xl font-black tracking-tight">The key cabinet</h1>
          <p className="mt-1 text-sm text-white/60">
          The free crew runs on shared keys, 3 shifts a day. Add your own and the crew uses them first, with no daily cap.
          Keys are encrypted with AES-GCM before they're stored. Only the last 4 characters are ever shown again.
          </p>
        </div>
      </div>

      <section className="card sh-amber">
        <h2 className="label text-amber">Brain · LLM provider</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {LLMS.map((p) => (
            <KeyRow
              key={p.id}
              provider={p.id}
              name={p.name}
              hint={p.hint}
              link={p.link}
              modelHint={p.modelHint}
              saved={saved.get(p.id)}
              active={data?.llmProvider === p.id}
              onUse={saved.has(p.id) ? () => void setLlm({ llmProvider: p.id as 'gemini' }) : undefined}
            />
          ))}
        </div>
      </section>

      <section className="card sh-sky">
        <h2 className="label text-sky">Crew tools · partner keys</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {PARTNERS.map((p) => (
            <KeyRow key={p.id} provider={p.id} name={p.name} hint={p.role} link={p.link} saved={saved.get(p.id)} />
          ))}
        </div>
      </section>
    </div>
  );
}

function KeyRow(props: {
  provider: Provider;
  name: string;
  hint: string;
  link: string;
  modelHint?: string;
  saved?: { last4: string; model: string | null };
  active?: boolean;
  onUse?: () => void;
}) {
  const save = useAction(api.keys.save);
  const remove = useMutation(api.keys.remove);
  const [key, setKey] = useState('');
  const [model, setModel] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSave() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await save({ provider: props.provider, key, model: model || undefined });
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok) {
        setKey('');
        setModel('');
      }
    } catch (e) {
      setMsg({ ok: false, text: String((e as Error).message).split('\n')[0] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`rounded-2xl border-[3px] p-4 ${props.active ? 'border-amber bg-amber/10' : 'border-black bg-ink/70'}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-lg font-extrabold">
            {props.name} {props.active && <span className="chip ml-1 bg-mint">in use</span>}
          </p>
          <p className="text-xs text-white/50">{props.hint}</p>
        </div>
        <a href={props.link} target="_blank" rel="noreferrer" className="font-pixel text-[10px] uppercase text-amber hover:underline">
          Get a key ↗
        </a>
      </div>
      {props.saved ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-crt text-xl text-mint">
            •••• {props.saved.last4}
            {props.saved.model && <span className="ml-2 text-xs text-white/40">{props.saved.model}</span>}
          </span>
          <span className="flex gap-2">
            {props.onUse && !props.active && (
              <button className="btn-ghost py-1 text-xs" onClick={props.onUse}>
                Use this
              </button>
            )}
            <button className="btn-ghost py-1 text-xs" onClick={() => void remove({ provider: props.provider })}>
              Remove
            </button>
          </span>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          <input
            className="input font-mono"
            type="password"
            autoComplete="off"
            placeholder="Paste API key"
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
          {props.modelHint && (
            <input className="input" placeholder={`Model (optional, default ${props.modelHint})`} value={model} onChange={(e) => setModel(e.target.value)} />
          )}
          <button className="btn-primary self-end" disabled={busy || key.trim().length < 12} onClick={() => void onSave()}>
            {busy ? 'Checking…' : 'Save key'}
          </button>
        </div>
      )}
      {msg && <p className={`mt-2 text-xs ${msg.ok ? 'text-mint' : 'text-pink'}`}>{msg.text}</p>}
    </div>
  );
}
