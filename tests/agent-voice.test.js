// The AI Agent's voice mode: what wakes it, what it may approve, what it says aloud, and that the
// microphone is really released. Browser speech is simulated.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const root = path.join(__dirname, '..');
require(path.join(root, 'node_modules', 'sucrase', 'register'));
const words = require(path.join(root, 'components', 'admin', 'agent', 'voice-words.ts'));
const { VoiceEngine } = require(path.join(root, 'components', 'admin', 'agent', 'voice-engine.ts'));

const card = (danger, title = 'Change Black Hoodie') => ({ id: 'x', actions: [{ title, rows: [{ label: 'Price', from: '₹1,299', to: '₹1,499' }], note: null, danger }] });

test('wake phrases work with near spellings, and ordinary talk does not wake it', () => {
  for (const t of ['Hello Jarvis', 'hey jarvis', 'Jarvis, wake up!', 'hello jarwis', 'hey javis', 'service wake up', 'jarvis wakeup', 'um okay hello jarvish', 'हेलो जार्विस', 'जार्विस वेक अप']) assert.ok(words.isWake(t), t);
  for (const t of ['hello', 'jarvis', 'hello customer', 'products dikhao', 'wake up', 'hey java script', '']) assert.ok(!words.isWake(t), t);
  assert.equal(words.withoutWake('hey jarvis orders dikhao'), 'orders dikhao');
  assert.equal(words.withoutWake('Black Hoodie ka price 1499 karo'), 'Black Hoodie ka price 1499 karo');
  for (const t of ['so jao', 'Sleep.', 'jarvis so jao', 'सो जाओ']) assert.ok(words.isSleep(t), t);
  assert.ok(!words.isSleep('sleep tshirt dikhao'));
});

test('danger actions cannot be approved by voice, only refused', () => {
  for (const yes of ['haan', 'Yes', 'haan ji', 'kar do', 'okay', 'हाँ']) {
    assert.equal(words.voiceReply(yes, card(false)), 'yes', yes);
    assert.equal(words.voiceReply(yes, card(true)), 'needs-button', yes);
    assert.equal(words.voiceReply(yes, { id: 'x', actions: [...card(false).actions, ...card(true).actions] }), 'needs-button');
  }
  for (const no of ['nahi', 'No', 'नहीं']) assert.equal(words.voiceReply(no, card(true)), 'no', no);
  assert.equal(words.voiceReply('haan', null), 'message');
  assert.equal(words.voiceReply('haan products dikhao', card(false)), 'message');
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
  assert.ok(!/ARD|Asha/.test(order), order);
  const cancel = words.spokenReply({ log, pending: card(true, 'Cancel order ARD-7-AB (Asha Patel)') });
  assert.ok(!/ARD|Asha/.test(cancel) && /button/.test(cancel), cancel);
  assert.equal(words.spokenReply({ log, pending: card(false) }), 'Change Black Hoodie, Price 1499 rupaye. Haan ya nahi?');
  const both = card(false);
  both.actions[0].rows.push({ label: 'MRP', from: '₹1,299', to: '₹1,499' });
  assert.equal(words.spokenReply({ log, pending: both }), 'Change Black Hoodie, Price 1499 rupaye, MRP 1499 rupaye. Haan ya nahi?');
  const unclear = [...log, { id: '2', type: 'agent', text: 'Samajh nahi aaya, isliye kuch nahi kiya.' }];
  assert.match(words.spokenReply({ log: unclear, pending: both }), /^Samajh nahi aaya\. Change Black Hoodie/);
});

// ---- the engine with simulated browser parts ------------------------------------------------------

const browser = (t, { mic = 'ok' } = {}) => {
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
  put('navigator', { userAgent: 'Chrome', mediaDevices: { getUserMedia: async () => {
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

test('a blocked microphone and a browser without speech are explained in one line', async (t) => {
  const b = browser(t, { mic: 'NotAllowedError' });
  await b.engine.start();
  assert.equal(b.state.phase, 'off');
  assert.match(b.state.error, /blocked.*type below/);
  delete b.win.SpeechRecognition;
  await b.engine.start();
  assert.match(b.state.error, /cannot do voice.*type below/);
});
