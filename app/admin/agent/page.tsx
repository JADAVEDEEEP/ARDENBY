'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, RotateCcw, Send, Square } from 'lucide-react';

import { Notice, Spinner, btnOutline, btnPrimary } from '@/components/admin/ui';
import { AdminApiError } from '@/components/admin/admin-auth';
import { Approval } from '@/components/admin/agent/approval';
import { LogEntry } from '@/components/admin/agent/log-entry';
import { Stage, stagePrimary, stageQuiet } from '@/components/admin/agent/stage';
import type { AgentState, Entry, OrbState } from '@/components/admin/agent/types';
import { useVoice } from '@/components/admin/agent/use-voice';
import { spokenReply, voiceReply } from '@/components/admin/agent/voice-words';
import { opsRequest } from '@/lib/admin-ops-api';
import { cn } from '@/lib/utils';

const EXAMPLES = ['Pura site test karo', 'Aaj ke orders dikhao', 'Kaunsa stock khatam ho raha hai?', 'Is hafte ki sale batao', 'Help'];

// What the orb shows for a moment when a task ends: red for a problem, white for a finished change.
const outcome = (log: Entry[]): 'success' | 'error' | null => {
  const turn = log.slice(log.map((e) => e.type).lastIndexOf('you') + 1);
  if (turn.some((e) => e.type === 'error' || e.status === 'failed')) return 'error';
  return turn.some((e) => e.type === 'decision' && e.approved) ? 'success' : null;
};

const VOICE_LINE = {
  starting: 'Allow the microphone when the browser asks',
  asleep: 'Say “Hello Jarvis”',
  waking: 'Waking up',
  listening: 'Listening',
  thinking: 'Working on it',
  speaking: 'Tap the orb to stop',
};

export default function AgentPage() {
  const [state, setState] = useState<AgentState | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState<'success' | 'error' | null>(null);
  const chat = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const onVoice = (said: string) => {
    const pending = state?.pending ?? null;
    const reply = voiceReply(said, pending);
    if (reply === 'needs-button') voice.engine.say('Ye awaaz se nahi hoga. Screen par button dabao.');
    else if (reply === 'message') void act('/message', { message: said.slice(0, 2000), via: 'voice' });
    else void act('/decision', { id: pending!.id, approve: reply === 'yes', via: 'voice' });
  };
  // Free mode reads commands in English letters; the AI also reads Hindi script.
  const voice = useVoice(state?.brain === 'ai' ? 'hi-IN' : 'en-IN', onVoice);

  const call = useCallback(async (path: string, body?: unknown) => {
    const next = await opsRequest<AgentState>(
      `/api/admin/agent${path}`,
      body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }
    );
    setState(next);
    setError('');
  }, []);

  // Set when a task was sent, so its result is spoken once (only when the voice is awake).
  const awaiting = useRef(false);

  const act = async (path: string, body: unknown) => {
    const task = path === '/message' || path === '/decision';
    setBusy(true);
    if (task) voice.engine.think();
    try {
      awaiting.current = task;
      await call(path, body);
      return true;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Something went wrong. Try again.';
      setError(message);
      awaiting.current = false;
      if (task) voice.engine.say(`Nahi hua. ${message}`);
      // The card or status on screen may be out of date: show what the server has now.
      if (e instanceof AdminApiError && e.status === 409) await call('').catch(() => {});
      return false;
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    call('').catch((e) => setError(e instanceof Error ? e.message : 'Could not open the agent.'));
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

  const { engine } = voice;
  const wasWorking = useRef(false);
  useEffect(() => {
    if (!state) return;
    if (wasWorking.current && !working) setFlash(outcome(state.log));
    wasWorking.current = working;
    if (awaiting.current && !working) {
      awaiting.current = false;
      engine.say(spokenReply(state));
    }
  }, [state, working, engine]);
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

  // A numbered card answers "Kaunsa product?". Any other card starts a command the owner finishes.
  const pick = (name: string, number?: number) => {
    if (number) return void send(`number ${number}`);
    setText(`${name} `);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(name.length + 1, name.length + 1);
    });
  };

  if (!state) return error ? <Notice tone="error">{error}</Notice> : <Spinner label="Opening agent" />;

  const off = !state.configured;

  const speaking = voice.phase === 'speaking';
  const talking = voice.phase !== 'off' && voice.phase !== 'starting';
  const orb: OrbState = flash ?? (working ? 'thinking' : voice.phase === 'off' || voice.phase === 'starting' ? 'asleep' : voice.phase);
  const compact = count > 0;
  const line =
    voice.error ||
    (voice.muted && 'Muted. Unmute to talk.') ||
    (voice.transcript && `“${voice.transcript}”`) ||
    (voice.phase !== 'off' && VOICE_LINE[voice.phase]) ||
    (working && VOICE_LINE.thinking) ||
    (state.pending && 'Waiting for your Yes or No') ||
    (compact && 'Ready') ||
    'Tell it what to do. It runs the shop and tests the site.';

  return (
    <div className="mx-auto max-w-5xl">
      <Stage
        compact={compact}
        state={orb}
        getLevel={engine.getLevel}
        title="AI Agent"
        line={line}
        mic={talking ? (voice.muted ? 'off' : 'on') : undefined}
        onOrb={speaking || voice.phase === 'asleep' ? () => engine.tap() : undefined}
        orbLabel={speaking ? 'Stop speaking' : voice.phase === 'asleep' ? 'Wake up' : undefined}
        controls={
          talking ? (
            <>
              <button type="button" className={cn(stageQuiet, compact && 'px-0 sm:px-4')} onClick={() => engine.setMuted(!voice.muted)} aria-label={voice.muted ? 'Unmute' : 'Mute'}>
                {voice.muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                <span className={compact ? 'hidden sm:inline' : undefined}>{voice.muted ? 'Unmute' : 'Mute'}</span>
              </button>
              <button type="button" className={cn(stageQuiet, compact && 'px-0 sm:px-4')} onClick={engine.stop} aria-label="Stop voice">
                <Square className="h-4 w-4 fill-current" />
                <span className={compact ? 'hidden sm:inline' : undefined}>Stop voice</span>
              </button>
            </>
          ) : (
            <button type="button" className={stagePrimary} disabled={voice.phase === 'starting'} onClick={() => void engine.start()}>
              <Mic className="h-5 w-5" />
              Start voice
            </button>
          )
        }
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
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
            {EXAMPLES.map((example) => (
              <button key={example} type="button" className={cn(btnOutline, 'min-h-[44px] shrink-0')} disabled={busy} onClick={() => send(example)}>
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
            placeholder="Kya karna hai?"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(text);
              }
            }}
            className="max-h-32 min-h-[44px] min-w-0 flex-1 resize-none rounded-lg bg-white px-2 py-2.5 text-[16px] text-[#11162B] outline-none [field-sizing:content] placeholder:text-[#5A6075] focus-visible:ring-2 focus-visible:ring-[#4338CA]/40 disabled:cursor-not-allowed"
          />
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
