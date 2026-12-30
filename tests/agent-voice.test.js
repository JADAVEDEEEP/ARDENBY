// The AI Agent's voice mode: what wakes it, what it may approve, what it says aloud, and that the
// microphone is really released. Browser speech is simulated.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const root = path.join(__dirname, '..');
require(path.join(root, 'node_modules', 'sucrase', 'register'));
const words = require(path.join(root, 'components', 'admin', 'agent', 'voice-words.ts'));
const { VoiceEngine } = require(path.join(root, 'components', 'admin', 'agent', 'voice-engine.ts'));

const card = (danger, title = 'Change Black Hoodie') => ({ id: 'x', actions: [{ title, rows: [{ label: 'Price', from: '₹1,299', to: '₹1,499' }], note: null, danger, confirm: danger ? 'confirm delete Black Hoodie' : null }] });

test('wake phrases work with near spellings, and ordinary talk does not wake it', () => {
  for (const t of ['Hello Jarvis', 'hey jarvis', 'Jarvis, wake up!', 'hello jarwis', 'hey javis', 'service wake up', 'jarvis wakeup', 'um okay hello jarvish', 'हेलो जार्विस', 'जार्विस वेक अप']) assert.ok(words.isWake(t), t);
  for (const t of ['hello', 'jarvis', 'hello customer', 'products dikhao', 'wake up', 'hey java script', '']) assert.ok(!words.isWake(t), t);
  assert.equal(words.withoutWake('hey jarvis orders dikhao'), 'orders dikhao');
  assert.equal(words.withoutWake('Black Hoodie ka price 1499 karo'), 'Black Hoodie ka price 1499 karo');
  for (const t of ['so jao', 'Sleep.', 'jarvis so jao', 'सो जाओ']) assert.ok(words.isSleep(t), t);
  assert.ok(!words.isSleep('sleep tshirt dikhao'));
});

test('the page does its own commands, and everything else goes to the agent', () => {
  for (const [said, command] of [
    ['Auto on', 'auto-on'], ['auto mode band karo', 'auto-off'], ['new chat', 'new-chat'], ['nayi chat shuru karo', 'new-chat'], ['scroll down', 'down'], ['neeche jao', 'down'], ['upar karo', 'up'],
    ['show more', 'more'], ['aur dikhao', 'more'], ['go back', 'back'], ['wapas jao', 'back'], ['repeat', 'repeat'], ['dobara bolo', 'repeat'], ['dobara suno', 'again'], ['stop speaking', 'quiet'], ['chup', 'quiet'], ['Mute.', 'mute'], ['mic band karo', 'mute'], ['stop voice', 'stop-voice'],
  ]) assert.equal(words.localCommand(said), command, said);
  for (const said of ['haan', 'nahi', 'help', 'banner band karo', 'stock dikhao', 'open number 2', 'orders dikhao', 'confirm delete black hoodie', 'scroll tshirt ka price 999 karo', 'number 2 ka stock 5 karo']) assert.equal(words.localCommand(said), null, said);
});

test('"nahi, maine kaha ..." replaces what was heard', () => {
  assert.equal(words.corrected('Nahi, maine kaha Black Hoodie dikhao'), 'Black Hoodie dikhao');
  assert.equal(words.corrected('no I said orders dikhao'), 'orders dikhao');
  assert.equal(words.corrected('maine bola price 1499 karo'), 'price 1499 karo');
  for (const t of ['nahi', 'haan', 'black hoodie dikhao']) assert.equal(words.corrected(t), t);
});

test('hints and speech while a product is being made', () => {
  assert.equal(words.hintsFor({ log: [], pending: null, draft: { step: 'mrp' } })[1], 'Same');
  const pending = { id: 'x', actions: [{ title: 'Add product Midnight Hoodie', rows: [['Price', '₹1,499'], ['MRP', '₹1,999'], ['Total stock', '30'], ['Category', 'Hoodies'], ['S / Black', '10']].map(([label, to]) => ({ label, to })), note: null, danger: false }] };
  assert.equal(words.spokenReply({ log: [], pending }), 'Add product Midnight Hoodie, Price 1499 rupaye, MRP 1999 rupaye, Total stock 30, Category Hoodies, sahi hai? Haan ya nahi?');
  assert.equal(words.speakable('Price ₹1,499. MRP kitna? Ya **same** bolo.'), 'Price 1499 rupaye. MRP kitna?');
});

test('three hints that fit what is on the screen', () => {
  const at = (log, pending = null) => words.hintsFor({ log, pending });
  const shown = (c) => [{ id: '1', type: 'you', text: 'x' }, { id: '2', type: 'step', text: 'y', card: c }, { id: '3', type: 'agent', text: '**2** hain.' }];
  assert.equal(at([]).length, 3);
  assert.equal(at([], card(true))[0], 'confirm delete Black Hoodie');
  assert.deepEqual(at([], card(false)).slice(0, 2), ['Haan', 'Nahi']);
  assert.match(at(shown({ type: 'list', title: 'Coupons', rows: [] }))[1], /Number 1/);
  assert.match(at(shown({ type: 'orders', orders: [{}, {}] }))[0], /packed/);
  assert.equal(at([{ id: '1', type: 'agent', text: 'Kaunsa product? 1 se 3 tak number bolo.' }])[2], 'Rehne do');
});

test('speech is one or two sentences without lists, order numbers or customer names', () => {
  const log = [{ id: '1', type: 'step', text: 'Reading orders', card: { type: 'orders', total: 1, orders: [{ orderNumber: 'ARD-7-AB', customer: 'Asha Patel' }] } }];
  assert.equal(words.speakable('**17 orders** mile.', log), '17 orders mile.');
  assert.equal(words.speakable('Sale **₹48,750**, **37 orders**.'), 'Sale 48750 rupaye, 37 orders.');
  assert.equal(words.speakable('Coupons:\n• SAVE10\n• SAVE20'), 'Coupons screen par hain.');
  for (const t of ['Order ARD-7-AB pack ho gaya.', 'Asha Patel ka order aaya.', 'Nahi hua: Order ARD-9-ZZ is Shipped.']) assert.equal(words.speakable(t, log), 'Jawab screen par hai.', t);
  assert.ok(words.speakable('bahut lamba jawab '.repeat(40)).length <= 181);
  assert.equal(words.speakable('Ek. Do. Teen.'), 'Ek. Do.');
  const order = words.spokenReply({ log, pending: card(false, 'Order ARD-7-AB (Asha Patel, ₹500)') });
  assert.ok(!/ARD|Asha/.test(order) && /D 7 A B/.test(order), order);
  const cancel = words.spokenReply({ log, pending: card(true, 'Cancel order ARD-7-AB (Asha Patel)') });
  assert.ok(!/ARD|Asha/.test(cancel) && /confirm/.test(cancel) && /button/.test(cancel), cancel);
  assert.equal(words.spokenReply({ log, pending: card(false) }), 'Change Black Hoodie, Price 1499 rupaye, sahi hai? Haan ya nahi?');
  const both = card(false);
  both.actions[0].rows.push({ label: 'MRP', from: '₹1,299', to: '₹1,499' });
  assert.equal(words.spokenReply({ log, pending: both }), 'Change Black Hoodie, Price 1499 rupaye, MRP 1499 rupaye, sahi hai? Haan ya nahi?');
  const unclear = [...log, { id: '2', type: 'agent', text: 'Samajh nahi aaya, isliye kuch nahi kiya.' }];
  assert.match(words.spokenReply({ log: unclear, pending: both }), /^Samajh nahi aaya\. Change Black Hoodie/);
});

test('a website analysis is spoken as scores, three problems and the waiting work only', () => {
  const problem = (title, fixes = 0) => ({ title, detail: 'SECRET DETAIL', why: 'why', how: 'how', fixes });
  const analysis = { type: 'analysis', scores: { security: 80, speed: 70, shop: 90, seo: null, overall: 81 }, problems: [problem('One'), problem('Two', 1), problem('Three'), problem('Four')], pendingTotal: 7 };
  const log = [{ type: 'you', text: 'analysis' }, { type: 'step', text: 'Checking', card: analysis }, { type: 'agent', text: 'Security **80**' }];
  assert.equal(words.spokenReply({ log, pending: null }), 'Security 80, Speed 70, Shop 90, SEO check nahi hua, kul 81. Sabse badi problems: One. Two. Three. 7 kaam baaki hain.');
  assert.equal(words.hintsFor({ log, pending: null })[0], 'Number 2 fix karo');
  assert.equal(words.spokenReply({ log: [...log, { type: 'you', text: 'help' }, { type: 'agent', text: 'Bolo.' }], pending: null }), 'Bolo.');
});

// ---- the engine with simulated browser parts ------------------------------------------------------

const browser = (t, { mic = 'ok', allowed = 'granted' } = {}) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const world = { open: null, opened: 0, spoken: [], tracks: [], cancelled: 0 };
  class Recognition {
    start() { assert.equal(world.open, null, 'only one recogniser at a time'); world.open = this; world.opened += 1; }
    abort() { if (world.open === this) world.open = null; }
  }
  const win = new EventTarget();
  Object.assign(win, {
    SpeechRecognition: Recognition,
    speechSynthesis: {
      getVoices: () => [{ lang: 'en-US', name: 'us' }, { lang: 'hi-IN', name: 'hi' }, { lang: 'en-IN', name: 'in' }],
      speak: (u) => { if (u.text) { assert.equal(world.open, null, 'never listens while speaking'); world.spoken.push(u); } },
      cancel: () => { world.cancelled += 1; },
    },
  });
  const old = Object.fromEntries(['window', 'navigator', 'SpeechSynthesisUtterance', 'AudioContext'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  put('window', win);
  put('SpeechSynthesisUtterance', class { constructor(text) { this.text = text; } });
  put('AudioContext', undefined);
  put('navigator', { userAgent: 'Chrome', permissions: { query: async () => ({ state: allowed }) }, mediaDevices: { getUserMedia: async () => {
    if (mic !== 'ok') throw Object.assign(new Error(mic), { name: mic });
    const track = { live: true, stop() { this.live = false; }, addEventListener() {} };
    world.tracks.push(track);
    return { getTracks: () => [track], getAudioTracks: () => [track] };
  } } });
  t.after(() => Object.entries(old).forEach(([k, d]) => (d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k])));

  let state;
  const commands = [];
  const engine = new VoiceEngine({ lang: () => 'en-IN', onCommand: (c) => commands.push(c), onChange: (s) => (state = s) });
  // Small steps, so a timer started inside another timer runs at its real time.
  const wait = (ms) => { for (let i = 0; i < ms; i += 50) t.mock.timers.tick(50); };
  const hear = (transcript, isFinal = true) => { wait(400); world.open.onresult({ resultIndex: 0, results: [Object.assign([{ transcript }], { isFinal })] }); };
  const finishSpeaking = () => world.spoken.at(-1).onend();
  const wake = async () => { await engine.start(); hear('hello jarvis'); wait(1200); finishSpeaking(); };
  return { world, win, engine, commands, wait, hear, finishSpeaking, wake, get state() { return state; } };
};

test('wake, greet, hear a command, answer, and sleep after 30 seconds of silence', async (t) => {
  const b = browser(t);
  await b.engine.start();
  assert.equal(b.state.phase, 'asleep');
  b.hear('products dikhao');
  assert.equal(b.commands.length, 0, 'asleep means only the wake phrase counts');
  b.hear('hey jarvis', false);
  assert.equal(b.state.phase, 'waking');
  assert.equal(b.world.open, null);
  b.wait(1200);
  assert.equal(b.world.spoken.at(-1).text, words.GREETING);
  assert.equal(b.world.spoken.at(-1).voice.name, 'in', 'prefers an Indian voice');
  b.finishSpeaking();
  assert.equal(b.state.phase, 'listening');

  b.hear('black hoodie ka price');
  b.wait(400);
  assert.equal(b.commands.length, 0, 'a short pause is not the end');
  b.hear('1499 karo');
  assert.equal(b.state.transcript, 'black hoodie ka price 1499 karo');
  b.wait(900);
  assert.deepEqual(b.commands, ['black hoodie ka price 1499 karo']);
  assert.equal(b.state.phase, 'thinking');
  assert.equal(b.world.open, null);

  b.engine.say('Ho gaya.');
  b.engine.tap();
  assert.equal(b.state.phase, 'listening', 'tapping the orb stops speech');
  b.wait(30_000);
  assert.equal(b.state.phase, 'asleep');
  b.engine.say('should stay quiet');
  assert.equal(b.world.spoken.at(-1).text, 'Ho gaya.');
  b.engine.stop();
});

test('speaks with a British male voice when the browser has one', async (t) => {
  const b = browser(t);
  b.win.speechSynthesis.getVoices = () => [{ lang: 'en-IN', name: 'in' }, { lang: 'en-GB', name: 'Google UK English Female' }, { lang: 'en-GB', name: 'Google UK English Male' }];
  await b.wake();
  const u = b.world.spoken.at(-1);
  assert.equal(u.voice.name, 'Google UK English Male');
  assert.equal(u.lang, 'en-GB');
  assert.ok(u.pitch < 1);
  b.engine.stop();
});

test('recognition restarts when Chrome ends it, "so jao" sleeps, and a lost end-of-speech recovers', async (t) => {
  const b = browser(t);
  await b.wake();
  b.wait(5000);
  const before = b.world.opened;
  const r = b.world.open;
  b.world.open = null;
  r.onend();
  b.wait(700);
  assert.equal(b.world.opened, before + 1);
  b.engine.say('Hello');
  b.wait(10_000);
  assert.equal(b.state.phase, 'listening');
  b.hear('so jao');
  b.wait(900);
  assert.equal(b.state.phase, 'asleep');
  assert.equal(b.commands.length, 0);
  b.engine.stop();
});

test('mute, stop and leaving the page release the microphone', async (t) => {
  const b = browser(t);
  await b.wake();
  b.wait(400);
  b.engine.setMuted(true);
  assert.ok(b.world.tracks.every((x) => !x.live));
  assert.equal(b.world.open, null);
  b.engine.setMuted(false);
  await new Promise((ok) => setImmediate(ok));
  b.wait(400);
  assert.ok(b.world.tracks.at(-1).live && b.world.open);
  b.engine.stop();
  assert.ok(b.world.tracks.every((x) => !x.live));
  assert.equal(b.world.open, null);
  assert.equal(b.state.phase, 'off');

  await b.engine.start();
  b.wait(400);
  b.win.dispatchEvent(new Event('pagehide'));
  assert.ok(b.world.tracks.every((x) => !x.live));
  assert.equal(b.world.open, null);
  b.wait(60_000);
  assert.equal(b.world.open, null, 'nothing restarts after leaving');
});

test('a blocked microphone and a browser without speech are told apart', async (t) => {
  const b = browser(t, { mic: 'NotAllowedError' });
  await b.engine.start();
  assert.equal(b.state.phase, 'off');
  assert.equal(b.state.error, 'blocked');
  delete b.win.SpeechRecognition;
  await b.engine.start();
  assert.equal(b.state.error, 'unsupported');
});

test('starts by itself only where the microphone was already allowed', async (t) => {
  const b = browser(t, { allowed: 'prompt' });
  await b.engine.startIfAllowed();
  assert.equal(b.state, undefined, 'nothing happens before the tap');
  b.engine.tap();
  await new Promise((ok) => setImmediate(ok));
  assert.equal(b.state.phase, 'asleep');
  b.engine.stop();
});

test('a quiet start that the browser refuses asks for a tap, not for settings', async (t) => {
  const b = browser(t);
  await b.engine.startIfAllowed();
  assert.equal(b.state.phase, 'asleep');
  b.wait(400);
  b.world.open.onerror({ error: 'not-allowed' });
  assert.deepEqual([b.state.phase, b.state.error], ['off', '']);
});

test('while it speaks only "stop" is heard, so its own voice can never say yes', async (t) => {
  const b = browser(t);
  await b.wake();
  b.engine.say('Price 1499 rupaye, sahi hai? Haan ya nahi?');
  for (const own of ['Price 1499 rupaye sahi hai', 'haan', 'haan ya nahi']) b.hear(own);
  b.wait(1000);
  assert.deepEqual([b.commands.length, b.state.phase], [0, 'speaking']);
  b.hear('haan ya nahi stop');
  assert.equal(b.state.phase, 'listening');
  b.wait(1500);
  assert.equal(b.commands.length, 0, 'nothing heard during the speech is kept');
  b.hear('haan');
  b.wait(900);
  assert.deepEqual(b.commands, ['haan']);
  b.engine.stop();
});

test('speech the browser blocks is shown, and one tap allows it', async (t) => {
  const b = browser(t);
  await b.engine.startIfAllowed();
  b.hear('hello jarvis');
  b.wait(1200);
  b.world.spoken.at(-1).onerror({ error: 'not-allowed' });
  assert.deepEqual([b.state.phase, b.state.silent], ['listening', true]);
  b.engine.tap();
  assert.equal(b.state.silent, false);
  b.engine.stop();
});

test('a page is opened only after its sentence was spoken', async (t) => {
  const b = browser(t);
  await b.wake();
  let opened = 0;
  b.engine.say('Orders page khol raha hoon.', () => (opened += 1));
  assert.equal(opened, 0);
  b.finishSpeaking();
  b.wait(20_000);
  assert.equal(opened, 1);
  b.engine.stop();
});

test('the page has no text box, Send button or checkbox', () => {
  const fs = require('fs');
  const page = fs.readFileSync(path.join(root, 'app', 'admin', 'agent', 'page.tsx'), 'utf8');
  const parts = fs.readdirSync(path.join(root, 'components', 'admin', 'agent')).filter((f) => f.endsWith('.tsx')).map((f) => fs.readFileSync(path.join(root, 'components', 'admin', 'agent', f), 'utf8'));
  for (const file of [page, ...parts]) assert.ok(!/<(textarea|form|select|details)\b|<input(?![^>]*type="file")/.test(file));
});
