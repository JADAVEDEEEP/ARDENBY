'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Mic, RotateCcw, Send } from 'lucide-react';

import { Notice, Spinner, btnOutline, btnPrimary } from '@/components/admin/ui';
import { AdminApiError } from '@/components/admin/admin-auth';
import { Approval } from '@/components/admin/agent/approval';
import { LogEntry } from '@/components/admin/agent/log-entry';
import { Stage, stageQuiet } from '@/components/admin/agent/stage';
import type { AgentState, Entry, OrbState } from '@/components/admin/agent/types';
import { opsRequest } from '@/lib/admin-ops-api';
import { cn } from '@/lib/utils';

const EXAMPLES = ['Pura site test karo', 'Aaj ke orders dikhao', 'Kaunsa stock khatam ho raha hai?', 'Is hafte ki sale batao', 'Help'];

// What the orb shows for a moment when a task ends: red for a problem, white for a finished change.
const outcome = (log: Entry[]): 'success' | 'error' | null => {
  const turn = log.slice(log.map((e) => e.type).lastIndexOf('you') + 1);
  if (turn.some((e) => e.type === 'error' || e.status === 'failed')) return 'error';
  return turn.some((e) => e.type === 'decision' && e.approved) ? 'success' : null;
};
const silent = () => 0;

export default function AgentPage() {
  const [state, setState] = useState<AgentState | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const recognition = useRef<any>(null);
  const [flash, setFlash] = useState<'success' | 'error' | null>(null);
  const chat = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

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

  const wasWorking = useRef(false);
  useEffect(() => {
    if (!state) return;
    if (wasWorking.current && !working) setFlash(outcome(state.log));
    wasWorking.current = working;
  }, [state, working]);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 1100);
    return () => clearTimeout(timer);
  }, [flash]);

  // Keep the newest question at the top with its results below it; a Yes / No card always comes into view.
  const count = state?.log.length ?? 0;
  const pendingId = state?.pending?.id;
  useEffect(() => {
    const items = chat.current?.querySelectorAll('[data-you]');
    items?.[items.length - 1]?.scrollIntoView({ block: 'start' });
    if (pendingId) chat.current?.querySelector('[data-pending]')?.scrollIntoView({ block: 'nearest' });
  }, [count, pendingId]);

  const send = async (message: string) => {
    const clean = message.trim();
    if (!clean || busy || working) return;
    if (await act('/message', { message: clean })) setText('');
  };

  // A product card starts a command about that product; the owner finishes it.
  const pick = (name: string) => {
    setText(`${name} `);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(name.length + 1, name.length + 1);
    });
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

  const orb: OrbState = flash ?? (working ? 'thinking' : 'asleep');

  return (
    <div className="mx-auto max-w-5xl">
      <Stage
        compact={count > 0}
        state={orb}
        getLevel={silent}
        title="AI Agent"
        line={working ? 'Working on it' : state.pending ? 'Waiting for your Yes or No' : 'Tell it what to do. It runs the shop and tests the site.'}
        controls={null}
        corner={
          count > 0 && (
            <button type="button" aria-label="New chat" className={stageQuiet} disabled={busy || working} onClick={() => act('/reset', {})}>
              <RotateCcw className="h-4 w-4" />
              <span className="hidden sm:inline">New chat</span>
            </button>
          )
        }
      />

      {off && (
        <Notice tone="warning" className="mt-5">
          The agent is off. Add ANTHROPIC_API_KEY to the backend settings on Render, then reload this page.
        </Notice>
      )}

      <div ref={chat} className="mt-6 space-y-5" aria-live="polite">
        {count === 0 && !off && (
          <div className="flex flex-wrap justify-center gap-2">
            {EXAMPLES.map((example) => (
              <button key={example} type="button" className={cn(btnOutline, 'min-h-[44px]')} disabled={busy} onClick={() => send(example)}>
                {example}
              </button>
            ))}
          </div>
        )}
        {state.log.map((entry) => (
          <div key={entry.id} data-you={entry.type === 'you' || undefined} className="scroll-mt-[160px]">
            <LogEntry entry={entry} onPick={pick} />
          </div>
        ))}
        {working && !state.log.some((e) => e.status === 'running') && (
          <p className="flex items-center gap-2 text-[14px] text-[#5A6075]">
            <Loader2 className="h-4 w-4 animate-spin text-[#4338CA]" aria-hidden="true" />
            Thinking…
          </p>
        )}
        {state.pending && (
          <div data-pending className="scroll-mb-[240px] scroll-mt-[160px]">
            <Approval actions={state.pending.actions} busy={busy} onDecide={(approve) => act('/decision', { id: state.pending!.id, approve })} />
          </div>
        )}
        {error && <Notice tone="error">{error}</Notice>}
      </div>

      <div className="h-10" aria-hidden="true" />

      <div className="sticky bottom-[76px] z-30 rounded-xl border border-[#E3E5EE] bg-white p-3 shadow-[0_8px_24px_rgba(16,24,40,0.10)] md:bottom-4">
        <form
          className="flex items-end gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void send(text);
          }}
        >
          <textarea
            ref={input}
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
            className="max-h-32 min-h-[44px] min-w-0 flex-1 resize-none rounded-lg bg-white px-2 py-2.5 text-[16px] text-[#11162B] outline-none [field-sizing:content] placeholder:text-[#5A6075] focus-visible:ring-2 focus-visible:ring-[#4338CA]/40 disabled:cursor-not-allowed"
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
        <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2.5 px-2 text-[14px] text-[#5A6075]">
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
