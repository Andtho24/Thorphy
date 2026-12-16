/*
 * Bare for testsiden: en liksom-chat med oppdiktede chattere, lagret i minnet.
 */
import { FOUNDERS, currentMonth, streamDay } from './chatTracker';

const NAMES = [
  ['NordlysNina', '#8A2BE2'],
  ['KaffeKarl', '#D2691E'],
  ['PixelPer', '#1E90FF'],
  ['TrollTrine', '#FF69B4'],
  ['Vikingvenn', '#B22222'],
  ['SnoUgla', '#00FF7F'],
  ['BergenBjorn', '#0000FF'],
  ['LoffenLise', '#DAA520'],
  ['RatchetRune', '#FF4500'],
  ['MoseMarit', '#2E8B57'],
  ['KlippeKare', '#5F9EA0'],
  ['TrofeTone', '#9ACD32'],
  ['LavaLars', '#FF0000'],
  ['Fjellrev', ''],
  ['GlitchGunn', '#00CED1'],
];
const TEXTS = ['hei hei!', 'for en boss 😮', 'GG', 'den var nær', 'platinum når?', 'haha', 'kos!', 'senere!!', 'gå til venstre', 'nydelig grafikk'];

let data = { chatters: [], months: [] };
const msgFns = new Set();
const resetFns = new Set();
const clone = (x) => JSON.parse(JSON.stringify(x));

export const simStore = {
  load: async () => clone(data),
  save: async (cs, ms) => {
    for (const c of cs) {
      const i = data.chatters.findIndex((x) => x.user_id === c.user_id);
      if (i >= 0) data.chatters[i] = { ...c };
      else data.chatters.push({ ...c });
    }
    for (const m of ms) {
      const i = data.months.findIndex((x) => x.user_id === m.user_id && x.month === m.month);
      if (i >= 0) data.months[i] = { ...m };
      else data.months.push({ ...m });
    }
  },
};

const hash = (s) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** 'Tom' (ingen har chattet), 'Noen' (4 grunnleggere) eller 'Full' (alle 10 grunnleggerne + flere). */
export function seedChat(kind) {
  const n = kind === 'Tom' ? 0 : kind === 'Noen' ? 4 : 14;
  const now = Date.now();
  const day = streamDay(now);
  const month = currentMonth(now);
  const chatters = [];
  const months = [];
  NAMES.slice(0, n).forEach(([name, color], i) => {
    const h = hash(name);
    const days = 1 + (h % 6);
    const minutes = days * (8 + (h % 40));
    const c = {
      user_id: `sim-${i}`,
      login: name.toLowerCase(),
      display_name: name,
      color: color || null,
      messages: minutes + (h % 90),
      minutes,
      days,
      last_day: day,
      first_seen: now - (40 - i) * 86400e3,
      last_seen: now - 3600e3,
      founder_no: i < FOUNDERS ? i + 1 : null,
      hidden: name === 'KlippeKare',
    };
    chatters.push(c);
    const md = Math.max(1, days - 2);
    months.push({ user_id: c.user_id, month, messages: Math.round(c.messages * 0.6), minutes: Math.round(minutes * 0.6), days: md, last_day: day });
  });
  data = { chatters, months };
  resetFns.forEach((f) => f());
}

const SPAMS = [
  'Best viewers and followers on streamboo .com',
  'Wanna become famous? Buy followers, primes and viewers on dogehype . com',
  'Hey! Cheap viewers for your stream: bigfollows . xyz',
];

/** Sender én melding fra en tilfeldig chatter (av og til en helt ny), eller fra en spam-bot. */
export function simulate({ fresh = false, spam = false } = {}) {
  if (spam) {
    const k = Math.floor(Math.random() * 100000);
    const msg = { userId: `sim-bot-${k}`, login: `viewers_bot${k}`, displayName: `Viewers_Bot${k}`, color: '', text: SPAMS[k % SPAMS.length], ts: Date.now() };
    msgFns.forEach((f) => f(msg));
    return;
  }
  const known = data.chatters.length;
  let name;
  let color;
  let id;
  if (fresh || !known || Math.random() < 0.15) {
    const k = known + Math.floor(Math.random() * 1000);
    name = `NyChatter${k}`;
    color = '#7FFFD4';
    id = `sim-ny-${k}`;
  } else {
    const c = data.chatters[Math.floor(Math.random() * known)];
    name = c.display_name;
    color = c.color;
    id = c.user_id;
  }
  const msg = {
    userId: id,
    login: name.toLowerCase(),
    displayName: name,
    color,
    text: TEXTS[Math.floor(Math.random() * TEXTS.length)],
    ts: Date.now() + Math.floor(Math.random() * 1000),
  };
  msgFns.forEach((f) => f(msg));
}

export function onSimMessage(fn) {
  msgFns.add(fn);
  return () => msgFns.delete(fn);
}
export function onSimReset(fn) {
  resetFns.add(fn);
  return () => resetFns.delete(fn);
}
