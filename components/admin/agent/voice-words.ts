import type { Action, AnalysisData, AgentState, Draft, Entry } from './types';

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

// ---- what the page does itself, without asking the agent --------------------------------------------

export type LocalCommand = 'auto-on' | 'auto-off' | 'new-chat' | 'down' | 'up' | 'more' | 'back' | 'repeat' | 'again' | 'quiet' | 'mute' | 'stop-voice';
const DO = '(?: (?:karo|kar do|kardo|kar|do|jao|please))*';
const LOCAL: [RegExp, LocalCommand][] = [
  [`auto(?: mode)?(?: ko)? (?:on|chalu|start)${DO}`, 'auto-on'],
  [`auto(?: mode)?(?: ko)? (?:off|of|band|stop)${DO}`, 'auto-off'],
  [`(?:new|nayi|naya|nai) chat(?: shuru| start)?${DO}|chat (?:clear|saaf|reset)${DO}`, 'new-chat'],
  [`(?:page )?scroll down|(?:aur |thoda )?(?:neeche|niche)(?: scroll)?${DO}|scroll${DO}`, 'down'],
  [`(?:page )?scroll up|(?:aur |thoda )?(?:upar|uper|oopar)(?: scroll)?${DO}`, 'up'],
  ['(?:show|load) more|(?:aur|or|zyada|jyada|baki|baaki) (?:dikhao|dikha do|dikhaiye|batao)', 'more'],
  [`go back|(?:wapas|vapas|peeche|piche)${DO}`, 'back'],
  ['repeat|repeat (?:karo|that|again)|(?:dobara|phir se|fir se|wapas|ek baar aur) (?:bolo|batao|boliye)|kya (?:kaha|bola)|say again', 'repeat'],
  ['(?:dobara|phir se|fir se) (?:suno|sunna|suniye)|galat suna|listen again', 'again'],
  ['stop(?: speaking| talking)?|chup(?: ho jao| raho| karo)?|bas(?: karo)?|ruko|quiet|shut up|bolna band karo', 'quiet'],
  ['mute(?: karo| kar do)?|(?:mic|mike|microphone) (?:band|off|mute)(?: karo| kar do)?', 'mute'],
  ['(?:stop|end) voice|voice (?:band|off|stop)(?: karo| kar do)?', 'stop-voice'],
].map(([re, name]) => [new RegExp(`^(?:jarvis )?(?:${re})$`), name as LocalCommand]);
export const localCommand = (text: string): LocalCommand | null => LOCAL.find(([re]) => re.test(clean(text)))?.[1] ?? null;

/** "Nahi, maine kaha black hoodie dikhao": only the corrected part counts. */
const CORRECTION = /^(?:(?:nahi|nahin|nai|no|are|arre|galat)[\s,.]+)*(?:maine|mene|main ne|mane|i)\s+(?:kaha|kha|bola|said)(?:\s+(?:tha|thi|ki|ke|that))*[\s,:]+(.+)$/i;
export const corrected = (text: string) => text.trim().match(CORRECTION)?.[1].trim() || text;

/** Said while the assistant is talking. Its own voice is heard too, so only the last words count. */
export const isInterruption = (text: string) => /(?:^| )(?:stop|stop speaking|stop talking|chup|chup ho jao|chup karo|ruko|quiet|चुप|रुको|स्टॉप)$/.test(clean(text));

// ---- hints ------------------------------------------------------------------------------------------

const LIST_HINTS: Record<string, string[]> = {
  Coupons: ['Coupon banao', 'Number 1 band karo', 'Number 1 ki expiry 31 March karo'],
  Banners: ['Number 1 band karo', 'Number 1 ka link shop karo', 'Banners page kholo'],
  'Featured Drops': ['Number 1 live karo', 'Number 1 ka price 999 karo', 'Number 1 ko 2 number par lao'],
  Reviews: ['Number 1 hide karo', '1 star reviews dikhao', 'Show more'],
  Returns: ['Number 1 approve karo', 'Number 1 mil gaya', 'Returns page kholo'],
  Categories: ['Category Jackets banao', 'Number 1 ka naam badlo', 'Categories page kholo'],
  'What changed': ['Puri website ka analysis karo', 'Repeat', 'Go back'],
  'Store settings': ['Announcement badlo', 'Support email badlo', 'Return window 7 din karo'],
};
const DRAFT_HINTS: Record<Draft['step'], string[]> = {
  name: ['Midnight Hoodie', 'Dobara suno', 'Cancel'],
  category: ['Number 1', 'Skip', 'Peeche jao'],
  price: ['1499', 'Peeche jao', 'Cancel'],
  mrp: ['1999', 'Same', 'Price badlo'],
  sizes: ['S M L XL', 'S se XL tak', 'Peeche jao'],
  colours: ['Black', 'Black aur White', 'Peeche jao'],
  stock: ['10', 'S 10, M 20', 'Size badlo'],
  fabric: ['Cotton fleece', 'Skip', 'Peeche jao'],
  description: ['Haan', 'Skip', 'Peeche jao'],
  photos: ['Ho gaya', 'Bina photo ke banao', 'Price badlo'],
  summary: ['Price badlo', 'Haan', 'Cancel'],
};
/** Three things that can be said right now. */
export const hintsFor = (state: AgentState): string[] => {
  if (state.pending) {
    const phrase = state.pending.actions.length === 1 && state.pending.actions[0].confirm;
    return phrase ? [phrase, 'Nahi', 'Repeat'] : state.pending.actions.some((a) => a.danger) ? ['Nahi', 'Repeat', 'Help'] : ['Haan', 'Nahi', 'Nahi, maine kaha …'];
  }
  if (state.draft) return DRAFT_HINTS[state.draft.step];
  const last = state.log[state.log.length - 1];
  if (last?.type === 'agent' && /^Kaunsa/.test(last.text)) return ['Number 1', 'Doosra wala', 'Rehne do'];
  if (last?.type === 'agent' && /\b(bolo|kitna|kitne)\b/i.test(last.text.split('\n')[0]) && !/^Mujhe aise/.test(last.text)) return ['Rehne do', 'Repeat', 'Dobara suno'];
  const card = [...state.log].reverse().find((e) => e.card || e.type === 'you')?.card;
  if (card?.type === 'products') return card.products.length > 1 ? ['Number 1 ka price 1499 karo', 'Number 2 kholo', 'Show more'] : ['Iska price 1499 karo', 'Iska sab size ka stock 20 karo', 'Iska description badlo'];
  if (card?.type === 'orders') return ['Number 1 ko packed karo', 'Number 1 cancel karo', 'COD orders dikhao'];
  if (card?.type === 'list') return LIST_HINTS[card.title] ?? ['Go back', 'Help', 'New chat'];
  if (card?.type === 'analysis') {
    const n = card.problems.findIndex((p) => p.fixes > 0) + 1;
    return [n ? `Number ${n} fix karo` : 'Aaj ke orders dikhao', 'Pichli baar se kya badla', 'Show more'];
  }
  if (card?.type === 'sales') return ['Aaj ki sale batao', 'Aaj ke orders dikhao', 'Analytics page kholo'];
  return ['Naya product add karo', 'Aaj ke orders dikhao', 'Puri website ka analysis karo'];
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

const spell = (code: string) => code.split('').join(' ');
const lastFour = (title: string) => spell((title.match(ORDER_NUMBER)?.[0] ?? '').replace(/[^A-Za-z0-9]/g, '').slice(-4).toUpperCase());

/** What a Yes / No card would do, said aloud. Prices and stock are read back; long texts stay on the card. */
const spokenAction = ({ title, rows, confirm }: Action) => {
  if (/^cancel order/i.test(title)) return `Order ${lastFour(title)} cancel karna hai`;
  if (/^order /i.test(title)) return `Order ${lastFour(title)} ka status ${rows[0]?.to ?? ''} karna hai`;
  if (ORDER_NUMBER.test(title)) return `${title.split(':')[0]}, return`;
  const name = title.replace(/\([^)]*\)/g, '').replace(/:/g, '').replace(/\bcoupon (\S+)/i, (_, code: string) => `coupon ${spell(code)}`).trim();
  if (confirm) return name;
  return [name, ...rows.filter((r) => r.to && r.to.length < 24 && !ORDER_NUMBER.test(r.to)).slice(0, 4).map((r) => `${r.label} ${r.to}`)].join(', ');
};

/** Only the scores, the three worst problems and how much work is waiting. */
const spokenAnalysis = ({ scores, problems, pendingTotal }: AnalysisData) => {
  const score = (label: string, n: number | null) => `${label} ${n ?? 'check nahi hua'}`;
  const top = problems.slice(0, 3).map((p) => p.title);
  return [
    `${[score('Security', scores.security), score('Speed', scores.speed), score('Shop', scores.shop), score('SEO', scores.seo), score('kul', scores.overall)].join(', ')}.`,
    top.length ? `Sabse badi problems: ${top.join('. ')}.` : 'Koi problem nahi mili.',
    `${pendingTotal} kaam baaki hain.`,
  ].join(' ');
};

/** The short spoken version of what the page now shows. */
export const spokenReply = (state: AgentState) => {
  if (state.pending) {
    const { actions } = state.pending;
    const [first] = actions;
    const last = state.log[state.log.length - 1];
    const again = last?.type === 'agent' && /^(Samajh nahi aaya|Kuch nahi kiya)/.test(last.text) ? `${last.text.split(/[.,]/)[0]}. ` : '';
    const what = actions.length > 1 ? `${actions.length} badlav taiyar hain` : spokenAction(first);
    const names = customerNames(state.log);
    const safe = names.some((n) => what.toLowerCase().includes(n)) ? 'Ek badlav taiyar hai' : what;
    if (!actions.some((a) => a.danger)) return money(`${again}${safe}, sahi hai? Haan ya nahi?`);
    return money(`${again}${safe}. ${actions.length === 1 && first.confirm ? `Pakka karne ke liye bolo, ${first.confirm}. Ya button dabao.` : 'Iske liye screen par button dabao.'}`);
  }
  const analysis = state.log.slice(state.log.map((e) => e.type).lastIndexOf('you') + 1).find((e) => e.card?.type === 'analysis')?.card;
  if (analysis?.type === 'analysis') return spokenAnalysis(analysis);
  const last = [...state.log].reverse().find((e) => e.type === 'agent' || e.type === 'error');
  return last ? speakable(last.text, state.log) : '';
};
