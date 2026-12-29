'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { VOICE_OFF, VoiceEngine, type VoiceState } from './voice-engine';

/** One voice session for the page. The microphone is always released when the page goes away. */
export function useVoice(lang: string, onCommand: (text: string) => void) {
  const [state, setState] = useState<VoiceState>(VOICE_OFF);
  const latest = useRef({ lang, onCommand });
  latest.current = { lang, onCommand };

  const engine = useMemo(
    () => new VoiceEngine({ lang: () => latest.current.lang, onCommand: (text) => latest.current.onCommand(text), onChange: setState }),
    []
  );
  useEffect(() => engine.stop, [engine]);

  return { ...state, engine };
}
