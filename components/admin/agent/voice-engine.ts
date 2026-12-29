import { GREETING, SLEEP_AFTER_MS, isSleep, isWake, withoutWake } from './voice-words';

// The voice session: microphone, speech recognition, speech and the rules between them. No React here.
// It only listens when it should: never while it speaks, thinks, or is muted.

export type VoicePhase = 'off' | 'starting' | 'asleep' | 'waking' | 'listening' | 'thinking' | 'speaking';
export type VoiceState = { phase: VoicePhase; muted: boolean; transcript: string; error: string };
export const VOICE_OFF: VoiceState = { phase: 'off', muted: false, transcript: '', error: '' };

const WAKE_MS = 1200;
const END_OF_COMMAND_MS = 900;
// The last bit of the assistant's own voice must be gone from the room before listening again.
const EARS_DELAY_MS = 300;

const UNSUPPORTED = 'This browser cannot do voice. Use Chrome or Edge, or type below.';
const BLOCKED = 'The microphone is blocked. Allow it in the browser’s site settings, or type below.';
const NO_MIC = 'No microphone was found. Connect one, or type below.';
const NO_SERVICE = 'The browser’s speech service cannot be reached. Check the internet, or type below.';

// A calm British butler voice from the ones the browser already has. Chrome, then Edge, then Windows.
const BUTLER = [/^Google UK English Male$/i, /\b(Ryan|Thomas)\b/i, /\b(George|Daniel|Arthur)\b/i];
const pickVoice = (voices: SpeechSynthesisVoice[]) => {
  const lang = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-');
  const british = voices.filter((v) => lang(v) === 'en-GB');
  const butler = BUTLER.map((name) => british.find((v) => name.test(v.name))).find(Boolean);
  const voice = butler || ['en-IN', 'hi-IN'].map((l) => voices.find((v) => lang(v) === l)).find(Boolean) || voices.find((v) => v.lang.startsWith('en'));
  return { voice, butler: Boolean(butler) };
};

type Options = { lang: () => string; onCommand: (text: string) => void; onChange: (state: VoiceState) => void };

export class VoiceEngine {
  private state = VOICE_OFF;
  private session = 0;
  private recogniser: any = null;
  private stream: MediaStream | null = null;
  private audio: AudioContext | null = null;
  private meter: AnalyserNode | null = null;
  private samples: Float32Array | null = null;
  private heardAt = 0;
  private final = '';
  private interim = '';
  private quickEnds = 0;
  private utterance: SpeechSynthesisUtterance | null = null;
  private timers: Record<string, ReturnType<typeof setTimeout> | undefined> = {};

  constructor(private options: Options) {}

  // ---- what the page calls ---------------------------------------------------------------------

  /** Must be called from a click: browsers only then allow the microphone and sound. */
  async start() {
    if (this.state.phase !== 'off') return;
    const w = window as any;
    if (!(w.SpeechRecognition || w.webkitSpeechRecognition) || !w.speechSynthesis || !navigator.mediaDevices?.getUserMedia) {
      this.set({ error: UNSUPPORTED });
      return;
    }
    const session = (this.session += 1);
    this.set({ ...VOICE_OFF, phase: 'starting' });
    // An empty sentence inside the click unlocks speech for later; asking for the voices loads them.
    window.speechSynthesis.getVoices();
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(''));
    window.addEventListener('pagehide', this.stop);
    if (await this.openMic(session)) this.enter('asleep');
  }

  /** Everything off: recognition, microphone, sound and timers. */
  stop = () => this.shutDown('');

  setMuted(muted: boolean) {
    if (this.state.phase === 'off' || this.state.phase === 'starting' || muted === this.state.muted) return;
    this.final = this.interim = '';
    this.set({ muted, transcript: '' });
    if (muted) this.closeMic();
    else void this.openMic(this.session).then((ok) => ok && this.updateEars());
    this.updateEars();
  }

  /** Tapping the orb: stops speech, or wakes the assistant. */
  tap() {
    if (this.state.phase === 'speaking') this.listen();
    else if (this.state.phase === 'asleep') this.wake();
  }

  /** The agent started working (also on a typed message), so stop listening until it answers. */
  think() {
    if (this.awake()) this.enter('thinking');
  }

  /** Speaks, then listens for the next command. Does nothing while asleep or off. */
  say(text: string) {
    if (!this.awake()) return;
    if (!text) return this.listen();
    this.hush();
    this.enter('speaking');
    const synth = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    const { voice, butler } = pickVoice(synth.getVoices());
    if (voice) u.voice = voice;
    if (butler) u.pitch = 0.85;
    u.lang = voice?.lang || 'en-IN';
    const done = () => {
      if (this.utterance === u) this.listen();
    };
    u.onend = done;
    u.onerror = done;
    this.utterance = u;
    synth.speak(u);
    // Chrome sometimes never reports the end of a sentence.
    this.after('speech', 4000 + text.length * 110, done);
  }

  /** 0 to 1: how loud the microphone is now. */
  getLevel = () => {
    if (this.meter && this.samples) {
      this.meter.getFloatTimeDomainData(this.samples);
      let sum = 0;
      for (let i = 0; i < this.samples.length; i += 1) sum += this.samples[i] * this.samples[i];
      return Math.min(1, Math.max(0, Math.sqrt(sum / this.samples.length) - 0.008) * 7);
    }
    // Phones cannot measure and recognise at once: use how recently words were heard.
    return Math.max(0, 0.7 - (Date.now() - this.heardAt) / 700);
  };

  // ---- inside ------------------------------------------------------------------------------------

  private awake = () => ['waking', 'listening', 'thinking', 'speaking'].includes(this.state.phase);

  private set(patch: Partial<VoiceState>) {
    this.state = { ...this.state, ...patch };
    this.options.onChange(this.state);
  }

  private after(name: string, ms: number, run: () => void) {
    clearTimeout(this.timers[name]);
    this.timers[name] = setTimeout(run, ms);
  }

  private enter(phase: VoicePhase) {
    this.final = this.interim = '';
    ['speech', 'silence', 'command', 'wake'].forEach((name) => clearTimeout(this.timers[name]));
    this.set({ phase, transcript: phase === 'thinking' ? this.state.transcript : '' });
    if (phase === 'listening') this.countSilence();
    this.updateEars();
  }

  private listen() {
    this.hush();
    this.enter('listening');
  }

  private wake() {
    this.enter('waking');
    this.after('wake', WAKE_MS, () => this.say(GREETING));
  }

  private hush() {
    this.utterance = null;
    window.speechSynthesis?.cancel();
  }

  private countSilence() {
    this.after('silence', SLEEP_AFTER_MS, () => this.enter('asleep'));
  }

  private shutDown(error: string) {
    if (this.state.phase === 'off') return;
    this.session += 1;
    Object.values(this.timers).forEach((t) => clearTimeout(t));
    window.removeEventListener('pagehide', this.stop);
    this.set({ ...VOICE_OFF, error });
    this.updateEars();
    this.hush();
    this.closeMic();
  }

  private async openMic(session: number) {
    const phone = /Android|iPhone|iPad/i.test(navigator.userAgent);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (session !== this.session || (this.state.muted && this.state.phase !== 'starting')) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      if (phone) {
        // Only the permission was needed; holding the microphone would starve the recogniser.
        stream.getTracks().forEach((t) => t.stop());
        return true;
      }
      this.closeMic();
      this.stream = stream;
      stream.getAudioTracks()[0]?.addEventListener('ended', () => this.stream === stream && this.shutDown(NO_MIC));
      try {
        this.audio = new AudioContext();
        void this.audio.resume();
        this.meter = this.audio.createAnalyser();
        this.meter.fftSize = 512;
        this.samples = new Float32Array(this.meter.fftSize);
        this.audio.createMediaStreamSource(stream).connect(this.meter);
      } catch {
        this.meter = null;
      }
      return true;
    } catch (e: any) {
      if (session === this.session) this.shutDown(e?.name === 'NotFoundError' ? NO_MIC : BLOCKED);
      return false;
    }
  }

  private closeMic() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.meter = null;
    void this.audio?.close().catch(() => {});
    this.audio = null;
  }

  private updateEars() {
    const wanted = () => !this.state.muted && (this.state.phase === 'asleep' || this.state.phase === 'listening');
    if (!wanted()) {
      clearTimeout(this.timers.ears);
      const r = this.recogniser;
      this.recogniser = null;
      r?.abort();
      return;
    }
    if (this.recogniser) return;
    this.after('ears', EARS_DELAY_MS * 2 ** Math.min(this.quickEnds, 4), () => wanted() && !this.recogniser && this.openEars());
  }

  private openEars() {
    const w = window as any;
    const r = new (w.SpeechRecognition || w.webkitSpeechRecognition)();
    const opened = Date.now();
    r.lang = this.options.lang();
    r.interimResults = true;
    r.continuous = !/Android/i.test(navigator.userAgent); // Android repeats old words in continuous mode
    const mine = (run: (e: any) => void) => (e: any) => {
      if (this.recogniser === r) run(e);
    };
    r.onresult = mine((e) => {
      this.quickEnds = 0;
      this.heardAt = Date.now();
      this.hear(e);
    });
    r.onerror = mine((e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.shutDown(BLOCKED);
      else if (e.error === 'audio-capture') this.shutDown(NO_MIC);
      // "no-speech", "aborted" and short network drops: onend follows and starts it again.
    });
    // Chrome ends recognition by itself every minute or so, and after silence.
    r.onend = mine(() => {
      this.recogniser = null;
      if (this.interim) {
        this.final = `${this.final} ${this.interim}`.trim();
        this.interim = '';
        this.finishSoon();
      }
      this.quickEnds = Date.now() - opened < 1000 ? this.quickEnds + 1 : 0;
      if (this.quickEnds > 6) this.shutDown(NO_SERVICE);
      else this.updateEars();
    });
    this.recogniser = r;
    try {
      r.start();
    } catch {
      this.recogniser = null;
      this.quickEnds += 1;
      if (this.quickEnds > 6) this.shutDown(NO_SERVICE);
      else this.updateEars();
    }
  }

  private hear(e: any) {
    let interim = '';
    let final = '';
    for (let i = e.resultIndex; i < e.results.length; i += 1) {
      const text = e.results[i][0].transcript;
      if (e.results[i].isFinal) final += ` ${text}`;
      else interim += ` ${text}`;
    }
    if (this.state.phase === 'asleep') {
      if (isWake(`${final} ${interim}`)) this.wake();
      return;
    }
    this.final = `${this.final}${final}`.trim();
    this.interim = interim.trim();
    this.set({ transcript: `${this.final} ${this.interim}`.trim() });
    this.countSilence();
    if (this.final) this.finishSoon();
  }

  // People pause inside a sentence, so wait a moment before treating it as finished.
  private finishSoon() {
    if (this.state.phase !== 'listening') return;
    this.after('command', END_OF_COMMAND_MS, () => {
      const said = withoutWake(`${this.final} ${this.interim}`.trim());
      this.final = this.interim = '';
      if (!said) return this.set({ transcript: '' });
      if (isSleep(said)) return this.enter('asleep');
      this.set({ transcript: said });
      this.enter('thinking');
      this.options.onCommand(said);
    });
  }
}
