'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Mic, MicOff, Square } from 'lucide-react';

import { Notice, Spinner } from '@/components/admin/ui';
import { AdminApiError } from '@/components/admin/admin-auth';
import { Approval } from '@/components/admin/agent/approval';
import { DraftCard, DraftPhotos } from '@/components/admin/agent/draft-card';
import { LogEntry } from '@/components/admin/agent/log-entry';
import { MicHelp } from '@/components/admin/agent/mic-help';
import { STEP, cardLength } from '@/components/admin/agent/result-cards';
import { Stage, stageQuiet } from '@/components/admin/agent/stage';
import type { AgentState, Entry, OrbState } from '@/components/admin/agent/types';
import { useVoice } from '@/components/admin/agent/use-voice';
import { corrected, hintsFor, localCommand, spokenReply, type LocalCommand } from '@/components/admin/agent/voice-words';
import { fitPhoto } from '@/components/admin/agent/fit-photo';
import { opsRequest } from '@/lib/admin-ops-api';

// What the orb shows for a moment when a task ends: red for a problem, white for a finished change.
const outcome = (log: Entry[]): 'success' | 'error' | null => {
  const turn = log.slice(log.map((e) => e.type).lastIndexOf('you') + 1);
  if (turn.some((e) => e.type === 'error' || e.status === 'failed')) return 'error';
  return turn.some((e) => e.type === 'decision' && e.approved) ? 'success' : null;
};

const VOICE_LINE = {
  off: 'Tap once to start',
  starting: 'Allow the microphone when the browser asks',
  asleep: 'Say “Hello Jarvis”',
  waking: 'Waking up',
  listening: 'Listening',
  thinking: 'Working on it',
  speaking: 'Say “stop” or tap the orb to stop',
};

export default function AgentPage() {
  const router = useRouter();
  const [state, setState] = useState<AgentState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState<'success' | 'error' | null>(null);
  // How many rows of a card are open, by log entry ("show more").
  const [limits, setLimits] = useState<Record<string, number>>({});
  const chat = useRef<HTMLDivElement>(null);
  const spoken = useRef('');
  const looking = useRef(0); // how many results back "go back" has gone

  const onVoice = (said: string) => {
    const meant = corrected(said);
    const heardAs = meant === said ? localCommand(said) : null;
    // While a product is being made, "peeche jao" and "bas" answer the agent, which also needs a correction whole.
    const local = state?.draft && (heardAs === 'back' || (heardAs === 'quiet' && /^bas/i.test(said))) ? null : heardAs;
    if (local) void run(local);
    else void act('/message', { message: (state?.draft ? said : meant).slice(0, 2000), via: 'voice' });
  };
  // Free mode reads commands in English letters; the AI also reads Hindi script.
  const voice = useVoice(state?.brain === 'ai' ? 'hi-IN' : 'en-IN', onVoice);
  const { engine } = voice;

  const speak = useCallback(
    (text: string, then?: () => void) => {
      spoken.current = text;
      engine.say(text, then);
    },
    [engine]
  );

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
    looking.current = 0;
    if (task) engine.think();
    try {
      awaiting.current = task;
      await call(path, body);
      return true;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Something went wrong. Try again.';
      setError(message);
      awaiting.current = false;
      speak(`Nahi hua. ${message}`);
      // The card or status on screen may be out of date: show what the server has now.
      if (e instanceof AdminApiError && e.status === 409) await call('').catch(() => {});
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Photos of the product that is being made by voice.
  const photos = async (change: () => Promise<AgentState>) => {
    setBusy(true);
    try {
      const next = await change();
      setState(next);
      setError('');
      spoken.current = spokenReply(next);
      engine.announce(spoken.current);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'The photo could not be sent. Try again.';
      setError(message);
      engine.announce(`Photo nahi lagi. ${message}`);
    } finally {
      setBusy(false);
    }
  };
  const addPhotos = (files: File[]) =>
    photos(async () => {
      const body = new FormData();
      for (const file of await Promise.all(files.map(fitPhoto))) body.append('images', file, file.name);
      return opsRequest<AgentState>('/api/admin/agent/photos', { method: 'POST', body });
    });
  const removePhoto = (id: string) => photos(() => opsRequest<AgentState>(`/api/admin/agent/photos/${id}`, { method: 'DELETE' }));

  // What the page does by itself. An empty sentence means: say nothing, keep listening.
  const run = async (command: LocalCommand) => {
    const scroll = (by: number) => {
      window.scrollBy({ top: by * window.innerHeight * 0.6, behavior: 'smooth' });
      engine.say('');
    };
    if (command === 'auto-on' || command === 'auto-off') {
      const auto = command === 'auto-on';
      if (await act('/auto', { auto })) speak(auto ? 'Auto mode on. Stock, confirmed aur packed ab bina pooche honge.' : 'Auto mode off. Ab har badlav se pehle poochunga.');
    } else if (command === 'new-chat') {
      if (await act('/reset', {})) speak('Nayi chat shuru. Boliye.');
    } else if (command === 'down') scroll(1);
    else if (command === 'up') scroll(-1);
    else if (command === 'more') {
      const entry = [...(state?.log ?? [])].reverse().find((e) => e.card);
      const now = entry ? limits[entry.id] ?? STEP : 0;
      if (!entry?.card || cardLength(entry.card) <= now) return speak('Aur kuch nahi hai.');
      setLimits({ ...limits, [entry.id]: now + STEP });
      engine.say('');
    } else if (command === 'back') {
      const items = chat.current?.querySelectorAll('[data-you]');
      const target = items?.[items.length - 2 - looking.current];
      if (!target) return speak('Isse pehle kuch nahi hai.');
      looking.current += 1;
      target.scrollIntoView({ block: 'start', behavior: 'smooth' });
      engine.say('');
    } else if (command === 'repeat') speak(spoken.current || 'Abhi kuch nahi bola.');
    else if (command === 'again') engine.say('Dobara boliye.');
    else if (command === 'quiet') engine.say('');
    else if (command === 'mute') {
      engine.say('');
      engine.setMuted(true);
    } else engine.stop();
  };

  useEffect(() => {
    call('').catch((e) => setError(e instanceof Error ? e.message : 'Could not open the agent.'));
  }, [call]);

  // Listens for "Hello Jarvis" by itself where the microphone is already allowed.
  const ready = Boolean(state?.configured);
  useEffect(() => {
    if (ready) void engine.startIfAllowed();
  }, [ready, engine]);

  // Live progress while the agent works. Most answers are ready at once, so the first looks are quick.
  const working = state?.status === 'working';
  useEffect(() => {
    if (!working) return;
    let looks = 0;
    let timer: ReturnType<typeof setTimeout>;
    const look = () => {
      timer = setTimeout(async () => {
        await call('').catch((e) => setError(e instanceof Error ? e.message : 'Connection lost. Trying again.'));
        look();
      }, (looks += 1) <= 3 ? 400 : 1500);
    };
    look();
    return () => clearTimeout(timer);
  }, [working, call]);

  const wasWorking = useRef(false);
  useEffect(() => {
    if (!state) return;
    if (wasWorking.current && !working) setFlash(outcome(state.log));
    wasWorking.current = working;
    if (awaiting.current && !working) {
      awaiting.current = false;
      const page = state.log[state.log.length - 1]?.open;
      speak(spokenReply(state), page && /^\/(admin|superadmin)(\/|$)/.test(page) ? () => router.push(page) : undefined);
    }
  }, [state, working, speak, router]);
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

  if (!state) return error ? <Notice tone="error">{error}</Notice> : <Spinner label="Opening agent" />;

  if (!state.configured) {
    return <Notice tone="warning">The agent is off. Add ANTHROPIC_API_KEY to the backend settings on Render, then reload this page.</Notice>;
  }

  const { phase } = voice;
  const running = phase !== 'off' && phase !== 'starting';
  const orb: OrbState = flash ?? (working ? 'thinking' : running ? (phase as OrbState) : 'asleep');
  const compact = count > 0 || Boolean(state.draft);
  // The agent keeps only its newest analysis, so only that one can be fixed from.
  const lastAnalysis = [...state.log].reverse().find((e) => e.card?.type === 'analysis')?.id;
  const summing = Boolean(state.draft && state.pending);
  const heard = Boolean(voice.transcript);
  const caption = voice.error
    ? 'Voice is off'
    : voice.muted
      ? 'Muted. Unmute to talk.'
      : heard
        ? `“${voice.transcript}”`
        : voice.silent
          ? 'Tap the orb once so I can speak'
          : VOICE_LINE[phase];
  const orbLabel = phase === 'off' ? 'Tap once to start' : phase === 'speaking' ? 'Stop speaking' : phase === 'asleep' ? 'Wake up' : voice.silent ? 'Turn sound on' : undefined;

  return (
    <div className="mx-auto max-w-5xl">
      <Stage
        compact={compact}
        state={orb}
        getLevel={engine.getLevel}
        caption={caption}
        heard={heard}
        mic={running ? (voice.muted ? 'off' : 'on') : undefined}
        auto={state.auto}
        onOrb={orbLabel ? () => engine.tap() : undefined}
        orbLabel={orbLabel}
        left={
          running && (
            <button type="button" className={stageQuiet} onClick={() => engine.setMuted(!voice.muted)}>
              {voice.muted ? <MicOff className="hidden h-5 w-5 sm:block" /> : <Mic className="hidden h-5 w-5 sm:block" />}
              {voice.muted ? 'Unmute' : 'Mute'}
            </button>
          )
        }
        right={
          running && (
            <button type="button" className={stageQuiet} onClick={engine.stop}>
              <Square className="hidden h-4 w-4 fill-current sm:block" />
              Stop voice
            </button>
          )
        }
      />

      {voice.error && <MicHelp problem={voice.error} onRetry={() => void engine.start()} />}

      <div ref={chat} className="mt-6 space-y-5" aria-live="polite">
        {state.log.map((entry) => (
          <div key={entry.id} data-you={entry.type === 'you' || undefined} className="scroll-mt-[250px]">
            <LogEntry
              entry={entry}
              limit={limits[entry.id] ?? STEP}
              busy={busy || working || Boolean(state.pending)}
              onFix={entry.id === lastAnalysis ? (n) => void act('/message', { message: `Number ${n} fix karo` }) : undefined}
            />
          </div>
        ))}
        {working && !state.log.some((e) => e.status === 'running') && (
          <p className="flex items-center gap-2 text-[14px] text-[#5A6075]">
            <Loader2 className="h-4 w-4 animate-spin text-[#4338CA]" aria-hidden="true" />
            Thinking…
          </p>
        )}
        {state.draft && !summing && !(working && state.draft.step === 'summary') && <DraftCard draft={state.draft} busy={busy || working} onAdd={addPhotos} onRemove={removePhoto} />}
        {state.pending && (
          <div data-pending className="scroll-mb-[110px] scroll-mt-[250px] space-y-3">
            {summing && <DraftPhotos photos={state.draft!.photos} />}
            <Approval actions={state.pending.actions} busy={busy} onDecide={(approve) => act('/decision', { id: state.pending!.id, approve })} />
          </div>
        )}
        {error && <Notice tone="error">{error}</Notice>}
        {!working && !voice.error && (
          <div className={compact ? 'pt-1' : 'text-center'}>
            <h2 className="text-[14px] font-semibold text-[#5A6075]">Try saying</h2>
            <ul className="mt-1.5 space-y-1 text-[16px] text-[#11162B]">
              {hintsFor(state).map((hint) => (
                <li key={hint} className="break-words">
                  “{hint}”
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
