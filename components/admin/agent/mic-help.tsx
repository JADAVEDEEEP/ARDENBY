import { btnPrimary } from '@/components/admin/ui';
import { cn } from '@/lib/utils';
import type { VoiceProblem } from './voice-engine';

const HELP: Record<VoiceProblem, { title: string; steps: string[] }> = {
  blocked: {
    title: 'The microphone is blocked',
    steps: ['Press the icon to the left of the web address.', 'Turn Microphone on, or choose Allow.', 'Come back here and press Try again.'],
  },
  'no-mic': {
    title: 'No microphone was found',
    steps: ['Connect a microphone or headset.', 'Check in the computer’s sound settings that it is on.', 'Press Try again.'],
  },
  unsupported: {
    title: 'This browser cannot do voice',
    steps: ['Open this page in Chrome or Edge.', 'Sign in and open AI Agent.'],
  },
  'no-service': {
    title: 'The browser’s speech service does not answer',
    steps: ['Check the internet connection.', 'Turn off a VPN or ad blocker for this page.', 'Press Try again.'],
  },
};

/** The one message shown when voice cannot run, with what to do about it. */
export function MicHelp({ problem, onRetry }: { problem: VoiceProblem; onRetry: () => void }) {
  const { title, steps } = HELP[problem];
  return (
    <section role="alert" className="mx-auto mt-6 max-w-xl rounded-xl border border-[#E3E5EE] bg-white p-5">
      <h2 className="text-[18px] font-bold text-[#11162B]">{title}</h2>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15px] text-[#11162B]">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <button type="button" onClick={onRetry} className={cn(btnPrimary, 'mt-5 min-h-[44px]')}>
        Try again
      </button>
    </section>
  );
}
