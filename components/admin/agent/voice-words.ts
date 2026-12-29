import type { AgentState, Entry } from './types';

// What the voice mode understands and what it may say aloud. Plain functions, no browser needed.

/** Say one of these to wake the assistant. Near spellings of each word are below. */
export const WAKE_PHRASES = ['hello jarvis', 'hey jarvis', 'jarvis wake up'];
export const GREETING = 'Hello sir, what can I do for you?';
export const SLEEP_AFTER_MS = 30_000;

// What the browser tends to write instead, in English and in Hindi script.
const HEARD_AS: Record<string, string[]> = {
  jarvis: ['service', 'jarves', 'jarvice', 'charvis', 'garvis', 'jarvas', 'जार्विस', 'जारविस', 'जर्विस', 'जार्वीस', 'सर्विस'],
  hello: ['helo', 'hallo', 'hullo', 'halo', 'हेलो', 'हैलो', 'हलो', 'हेल्लो'],
  hey: ['hay', 'hei', 'he', 'hi', 'हे', 'हाय', 'हेय'],
  wake: ['vake', 'week', 'वेक'],
  up: ['app', 'अप'],
};
const JARVIS_LIKE = /^j[ae]+r*[vw]+[ie]*(s+h?|z)$/;

const SLEEP_WORDS = ['so jao', 'sojao', 'so jaao', 'so ja', 'soja', 'sleep', 'go to sleep', 'sleep now', 'सो जाओ', 'सो जा', 'स्लीप'];
const YES_WORDS = [
  'haan', 'han', 'haa', 'ha', 'haan ji', 'ha ji', 'han ji', 'yes', 'yes do it', 'yes please', 'ok', 'okay', 'haan karo', 'ha karo', 'han karo', 'haan kar do', 'kar do',
  'हां', 'हाँ', 'हा', 'जी हां', 'जी हाँ', 'हां जी', 'हाँ जी', 'हां करो', 'हाँ करो', 'कर दो', 'यस', 'ओके',
];
const NO_WORDS = ['nahi', 'nahin', 'nahi ji', 'nai', 'na', 'no', 'no no', 'mat karo', 'nahi karo', 'rehne do', 'cancel', 'नहीं', 'नही', 'ना', 'नो', 'मत करो', 'रहने दो'];

const clean = (text: string) =>
  text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\bwakeup\b/g, 'wake up').replace(/\s+/g, ' ').trim();

const sounds = (word: string, wanted: string) =>
  word === wanted || Boolean(HEARD_AS[wanted]?.includes(word)) || (wanted === 'jarvis' && JARVIS_LIKE.test(word));

const findWake = (words: string[]) => {
  for (const phrase of WAKE_PHRASES) {
    const parts = phrase.split(' ');
    for (let i = 0; i + parts.length <= words.length; i += 1) {
      if (parts.every((part, j) => sounds(words[i + j], part))) return { at: i, length: parts.length };
    }
  }
  return null;
};

export const isWake = (text: string) => findWake(clean(text).split(' ')) !== null;
/** The command without a wake phrase in front of it ("hey jarvis orders dikhao"). */
export const withoutWake = (text: string) => {
  const words = clean(text).split(' ');
  const found = findWake(words);
  return found ? words.slice(found.at + found.length).join(' ') : text.trim();
};
export const isSleep = (text: string) => {
  const said = clean(text);
  return SLEEP_WORDS.some((w) => said === w || (said.endsWith(` ${w}`) && sounds(said.slice(0, -w.length - 1), 'jarvis')) || (said.startsWith(`${w} `) && sounds(said.slice(w.length + 1), 'jarvis')));
};

/**
 * What a spoken sentence means while a Yes / No card may be open. A dangerous card (delete, cancel an
 * order) can be refused by voice but never approved: that needs a click. The server refuses it too.
 */
export const voiceReply = (text: string, pending: AgentState['pending']): 'message' | 'yes' | 'no' | 'needs-button' => {
  const said = clean(text);
  if (!pending) return 'message';
  if (NO_WORDS.includes(said)) return 'no';
  if (!YES_WORDS.includes(said)) return 'message';
  return pending.actions.some((a) => a.danger) ? 'needs-button' : 'yes';
};

// ---- speaking ------------------------------------------------------------------------------------

const ORDER_NUMBER = /#\w+|\b[A-Z]{2,}[A-Z0-9]*(?:-[A-Z0-9]+)+\b|\b\d{6,}\b/;
const money = (text: string) => text.replace(/₹\s?(\d+(?:,\d+)*(?:\.\d+)?)/g, (_, n: string) => `${n.replace(/,/g, '')} rupaye`);

const customerNames = (log: Entry[]) => {
  const names = new Set<string>();
  for (const e of log) {
    if (e.card?.type === 'orders') e.card.orders.forEach((o) => o.customer && names.add(o.customer.toLowerCase()));
    const inTitle = e.type === 'step' && /^(?:cancel )?order .*?\(([^,)]+)/i.exec(e.text)?.[1];
    if (inTitle) names.add(inTitle.toLowerCase());
  }
  return Array.from(names);
};

/** At most two short sentences: the first line only, without order numbers or customer names. */
export const speakable = (text: string, log: Entry[] = []) => {
  const names = customerNames(log);
  const line = text.replace(/\*\*/g, '').split('\n')[0].trim().replace(/:$/, ' screen par hain.');
  const safe = line
    .replace(/([.?!])\s+/g, '$1\n')
    .split('\n')
    .filter((s) => s.trim() && !ORDER_NUMBER.test(s) && !names.some((n) => s.toLowerCase().includes(n)));
  const said = money(safe.slice(0, 2).join(' '));
  if (!said) return 'Jawab screen par hai.';
  return said.length > 180 ? `${said.slice(0, 180).replace(/\s+\S*$/, '')}.` : said;
};

/** The short spoken version of what the page now shows. */
export const spokenReply = (state: AgentState) => {
  if (state.pending) {
    const { actions } = state.pending;
    const [first] = actions;
    const danger = actions.some((a) => a.danger);
    let what = 'Ek badlav taiyar hai';
    if (actions.length > 1) what = `${actions.length} badlav taiyar hain`;
    else if (/^cancel order/i.test(first.title)) what = 'Order cancel karna hai';
    else if (/^order /i.test(first.title)) what = `Order ka status ${first.rows[0]?.to ?? ''} karna hai`;
    else if (/^(change|stock:|delete) /i.test(first.title)) {
      // Every new price and stock is read back; long texts are only on the card.
      const values = first.rows.filter((r) => r.to && r.to.length < 24).slice(0, 4).map((r) => `${r.label} ${r.to}`);
      what = [first.title.replace(/[():]/g, ''), ...values].join(', ');
    }
    const last = state.log[state.log.length - 1];
    const again = last?.type === 'agent' && last.text.startsWith('Samajh nahi aaya') ? 'Samajh nahi aaya. ' : '';
    return money(`${again}${what}. ${danger ? 'Iske liye screen par button dabana hoga.' : 'Haan ya nahi?'}`);
  }
  const last = [...state.log].reverse().find((e) => e.type === 'agent' || e.type === 'error');
  return last ? speakable(last.text, state.log) : '';
};
