'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Mic, RotateCcw, Send, X } from 'lucide-react';

import { Notice, PageHeader, Spinner, btnDanger, btnOutline, btnPrimary } from '@/components/admin/ui';
import { AdminApiError } from '@/components/admin/admin-auth';
import { opsRequest } from '@/lib/admin-ops-api';
import { cn } from '@/lib/utils';

type SiteCheck = { area: string; name: string; status: 'pass' | 'fail' | 'skipped'; detail: string };
type Entry = {
  id: string;
  type: 'you' | 'agent' | 'step' | 'decision' | 'error';
  text: string;
  status?: 'running' | 'done' | 'failed';
  error?: string;
  approved?: boolean;
  checks?: SiteCheck[];
  report?: { passed: number; failed: number; skipped: number };
};
type Action = {
  title: string;
  rows: { label: string; from?: string; to?: string }[];
  note: string | null;
  danger: boolean;
};
type AgentState = {
  configured: boolean;
  brain?: 'ai' | 'basic';
  status: 'idle' | 'working' | 'waiting';
  auto: boolean;
  log: Entry[];
  pending: { id: string; actions: Action[] } | null;
};

const EXAMPLES = ['Pura site test karo', 'Aaj ke orders dikhao', 'Kaunsa stock khatam ho raha hai?', 'Is hafte ki sale batao', 'Help'];

// The only formatting the agent uses is **bold**; everything is rendered as text, never as HTML.
function RichText({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-wrap break-words">
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part
      )}
    </p>
  );
}

function Checks({ entry }: { entry: Entry }) {
  const checks = entry.checks ?? [];
  // Problems first: they are what needs doing.
  const order = { fail: 0, skipped: 1, pass: 2 };
  const sorted = [...checks].sort((a, b) => order[a.status] - order[b.status]);
  if (!checks.length) return null;
  return (
    <details className="group mt-2" open={checks.some((c) => c.status === 'fail') || undefined}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[14px] font-semibold text-[#11162B]">
        {entry.report
          ? `${entry.report.passed} pass, ${entry.report.failed} fail, ${entry.report.skipped} skipped`
          : `${checks.length} checks done`}
        <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="divide-y divide-[#E3E5EE] rounded-lg border border-[#E3E5EE] bg-white">
        {sorted.map((c, i) => (
          <li key={i} className="flex gap-3 px-3 py-2 text-[14px]">
            <span
              className={cn(
                'w-14 shrink-0 font-semibold',
                c.status === 'pass' && 'text-[#17603F]',
                c.status === 'fail' && 'text-[#9A2C1F]',
                c.status === 'skipped' && 'text-[#7A4F00]'
              )}
            >
              {c.status === 'pass' ? 'Pass' : c.status === 'fail' ? 'Fail' : 'Skipped'}
            </span>
            <span className="min-w-0 break-words text-[#11162B]">
              {c.area}: {c.name}
              {c.detail && <span className="block text-[#5A6075]">{c.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function LogEntry({ entry }: { entry: Entry }) {
  if (entry.type === 'you') {
    return (
      <div className="ml-auto w-fit max-w-[85%] rounded-xl bg-[#4338CA] px-4 py-3 text-[15px] text-white">
        <p className="whitespace-pre-wrap break-words">{entry.text}</p>
      </div>
    );
  }
  if (entry.type === 'agent') {
    return (
      <div className="max-w-[92%] text-[15px] leading-relaxed text-[#11162B]">
        <RichText text={entry.text} />
      </div>
    );
  }
  if (entry.type === 'error') return <Notice tone="error">{entry.text}</Notice>;
  if (entry.type === 'decision') {
    return <p className="text-right text-[14px] text-[#5A6075]">{entry.approved ? 'You said Yes' : `You said ${entry.text}`}</p>;
  }
  return (
    <div className="text-[14px] text-[#5A6075]">
      <div className="flex items-center gap-2">
        {entry.status === 'running' && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#4338CA]" aria-hidden="true" />}
        {entry.status === 'done' && <Check className="h-4 w-4 shrink-0 text-[#17603F]" aria-hidden="true" />}
        {entry.status === 'failed' && <X className="h-4 w-4 shrink-0 text-[#9A2C1F]" aria-hidden="true" />}
        <span className="min-w-0 break-words">
          {entry.text}
          {entry.status === 'failed' && entry.error ? `: ${entry.error}` : ''}
        </span>
      </div>
      <Checks entry={entry} />
    </div>
  );
}

function Approval({ actions, busy, onDecide }: { actions: Action[]; busy: boolean; onDecide: (yes: boolean) => void }) {
  const danger = actions.some((a) => a.danger);
  return (
    <section aria-label="Needs your approval" className="rounded-xl border-2 border-[#4338CA] bg-white p-4 sm:p-5">
      <h2 className="text-[16px] font-bold text-[#11162B]">
        {actions.length > 1 ? `Do these ${actions.length} changes?` : 'Do this change?'}
      </h2>
      <div className="mt-3 space-y-4">
        {actions.map((action, i) => (
          <div key={i}>
            <p className="break-words text-[15px] font-semibold text-[#11162B]">{action.title}</p>
            <dl className="mt-1.5 space-y-1 text-[15px]">
              {action.rows.map((row, j) => (
                <div key={j} className="flex flex-wrap gap-x-3">
                  <dt className="w-32 shrink-0 text-[#5A6075]">{row.label}</dt>
                  <dd className="min-w-0 break-words text-[#11162B]">
                    {row.from !== undefined && (row.to !== undefined ? <span className="text-[#5A6075]">{row.from} → </span> : row.from)}
                    {row.to !== undefined && <strong>{row.to}</strong>}
                  </dd>
                </div>
              ))}
            </dl>
            {action.note && (
              <p className={cn('mt-2 text-[14px] font-medium', action.danger ? 'text-[#9A2C1F]' : 'text-[#7A4F00]')}>{action.note}</p>
            )}
          </div>
        ))}
      </div>
      <div className="mt-5 flex gap-3">
        <button type="button" disabled={busy} onClick={() => onDecide(true)} className={cn(danger ? btnDanger : btnPrimary, 'flex-1 sm:flex-none')}>
          Yes, do it
        </button>
        <button type="button" disabled={busy} onClick={() => onDecide(false)} className={cn(btnOutline, 'flex-1 sm:flex-none')}>
          No
        </button>
      </div>
    </section>
  );
}

export default function AgentPage() {
  const [state, setState] = useState<AgentState | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const recognition = useRef<any>(null);
  const end = useRef<HTMLDivElement>(null);

  const call = useCallback(async (path: string, body?: unknown) => {
    const next = await opsRequest<AgentState>(
      `/api/admin/agent${path}`,
      body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }
    );
    setState(next);
    setError('');
  }, []);

  const act = async (path: string, body: unknown) => {
    setBusy(true);
    try {
      await call(path, body);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      // The card or status on screen may be out of date: show what the server has now.
      if (e instanceof AdminApiError && e.status === 409) await call('').catch(() => {});
      return false;
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    call('').catch((e) => setError(e instanceof Error ? e.message : 'Could not open the agent.'));
    const w = window as any;
    setCanListen(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => recognition.current?.abort?.();
  }, [call]);

  // Live progress while the agent works.
  const working = state?.status === 'working';
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => {
      call('').catch((e) => setError(e instanceof Error ? e.message : 'Connection lost. Trying again.'));
    }, 1500);
    return () => clearInterval(timer);
  }, [working, call]);

  const count = state?.log.length ?? 0;
  const pendingId = state?.pending?.id;
  useEffect(() => {
    if (count || pendingId) end.current?.scrollIntoView({ block: 'end' });
  }, [count, pendingId]);

  const send = async (message: string) => {
    const clean = message.trim();
    if (!clean || busy || working) return;
    if (await act('/message', { message: clean })) setText('');
  };

  const toggleMic = () => {
    if (listening) return recognition.current?.stop();
    const w = window as any;
    const rec = new (w.SpeechRecognition || w.webkitSpeechRecognition)();
    // Free mode reads commands in English letters; the AI also reads Hindi script.
    rec.lang = state?.brain === 'ai' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.onresult = (e: any) => setText((old) => `${old} ${e.results[0][0].transcript}`.trim());
    rec.onerror = (e: any) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') setError('The microphone did not work. Allow it in the browser, or type instead.');
    };
    rec.onend = () => setListening(false);
    recognition.current = rec;
    rec.start();
    setListening(true);
  };

  if (!state) return error ? <Notice tone="error">{error}</Notice> : <Spinner label="Opening agent" />;

  const off = !state.configured;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="AI Agent"
        subtitle="Tell it what to do. It runs the shop and tests the site."
        actions={
          count > 0 && (
            <button type="button" className={btnOutline} disabled={busy || working} onClick={() => act('/reset', {})}>
              <RotateCcw className="h-4 w-4" />
              New chat
            </button>
          )
        }
      />

      {off && (
        <Notice tone="warning" className="mb-5">
          The agent is off. Add ANTHROPIC_API_KEY to the backend settings on Render, then reload this page.
        </Notice>
      )}

      <div className="space-y-5" aria-live="polite">
        {count === 0 && !off && (
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <button key={example} type="button" className={btnOutline} disabled={busy} onClick={() => send(example)}>
                {example}
              </button>
            ))}
          </div>
        )}
        {state.log.map((entry) => (
          <LogEntry key={entry.id} entry={entry} />
        ))}
        {working && !state.log.some((e) => e.status === 'running') && (
          <p className="flex items-center gap-2 text-[14px] text-[#5A6075]">
            <Loader2 className="h-4 w-4 animate-spin text-[#4338CA]" aria-hidden="true" />
            Thinking…
          </p>
        )}
        {state.pending && (
          <Approval actions={state.pending.actions} busy={busy} onDecide={(approve) => act('/decision', { id: state.pending!.id, approve })} />
        )}
        {error && <Notice tone="error">{error}</Notice>}
      </div>

      <div ref={end} className="h-40 md:h-36" aria-hidden="true" />

      <div className="sticky bottom-[76px] z-30 rounded-xl border border-[#E3E5EE] bg-white p-3 shadow-[0_8px_24px_rgba(16,24,40,0.10)] md:bottom-4">
        <form
          className="flex items-end gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void send(text);
          }}
        >
          <textarea
            aria-label="Message to the agent"
            value={text}
            maxLength={2000}
            rows={1}
            disabled={off}
            placeholder={listening ? 'Listening…' : 'Kya karna hai?'}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(text);
              }
            }}
            className="max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-lg bg-white px-2 py-2.5 text-[16px] text-[#11162B] outline-none [field-sizing:content] placeholder:text-[#5A6075] focus-visible:ring-2 focus-visible:ring-[#4338CA]/40 disabled:cursor-not-allowed"
          />
          {canListen && (
            <button
              type="button"
              onClick={toggleMic}
              disabled={off}
              aria-pressed={listening}
              aria-label={listening ? 'Stop listening' : 'Speak'}
              className={cn(btnOutline, 'h-11 w-11 shrink-0 !px-0', listening && 'border-[#9A2C1F] text-[#9A2C1F]')}
            >
              <Mic className="h-5 w-5" />
            </button>
          )}
          <button type="submit" aria-label="Send" disabled={off || busy || working || !text.trim()} className={cn(btnPrimary, 'h-11 w-11 shrink-0 !px-0')}>
            <Send className="h-5 w-5" />
          </button>
        </form>
        <label className="mt-2 flex min-h-9 cursor-pointer items-center gap-2.5 px-2 text-[14px] text-[#5A6075]">
          <input
            type="checkbox"
            checked={state.auto}
            disabled={off || busy}
            onChange={(e) => act('/auto', { auto: e.target.checked })}
            className="h-4 w-4 accent-[#4338CA]"
          />
          Auto: stock, Confirmed and Packed without asking
        </label>
      </div>
    </div>
  );
}
