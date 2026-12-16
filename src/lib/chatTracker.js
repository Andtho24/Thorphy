/*
 * Chatte-telleren: teller meldinger, aktive minutter og streamdager per chatter,
 * og deler ut Grunnlegger-merket til de ti første. Bare admin-siden teller og lagrer;
 * alle andre leser tallene.
 */

export const CHANNEL = 'thorsno';
export const FOUNDERS = 10;
/** Poeng: ett per aktive minutt (maks ett i minuttet, så spam lønner seg ikke) + 5 per stream du er med på. */
export const DAY_POINTS = 5;
export const points = (r) => (r?.minutes || 0) + DAY_POINTS * (r?.days || 0);

const BOTS = new Set([
  'nightbot',
  'streamelements',
  'streamlabs',
  'moobot',
  'fossabot',
  'wizebot',
  'soundalerts',
  'sery_bot',
  'commanderroot',
  'kofistreambot',
  'own3d',
  'streamstickers',
  'botrixoficial',
  'lumiastream',
  'pokemoncommunitygame',
  // kjente «seer-botter» som henger i mange kanaler
  'anotherttvviewer',
  'lurxx',
  'drapsnatt',
  'v_and_k',
  'aliceydra',
  'kattah',
  '0ax2',
  'arctlco',
  'creatisbot',
  'elbierro',
  'discordstreamercommunity',
  'streamersdiscordcommunity',
  'smallstreamersdccommunity',
]);
export const isCounted = (login) => !!login && login !== CHANNEL && !BOTS.has(login);

/** Typisk spam: «kjøp seere/følgere», promo-sider og lignende. Slike chattere blokkeres automatisk. */
const SPAM =
  /(best|cheap|buy|get|free|real|more)\W+(?:\w+\W+){0,4}(viewers|followers|follows|views|primes|subs|viewbot)|become famous|streamboo|dogehype|bigfollows|streamskill|twitchboost|viewerlabs|promotion for your (?:stream|channel)|upgrade your stream|onlyfans|crypto ?wallet/i;
/** Lenker: fra en helt ny chatter telles ikke meldingen (de fleste spam-botter skriver bare én). */
const LINK = /https?:\/\/|www\.|\b[a-z0-9-]{2,}\s?(?:\.|\(dot\)|\[dot\]| dot )\s?(?:com|net|org|ru|xyz|top|io|shop|store|live|tv|me|cc|ly|gg|site|online|pro|biz|info)\b/i;
export const isSpam = (text) => SPAM.test(text || '');
export const hasLink = (text) => LINK.test(text || '');

const dayFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo', year: 'numeric', month: '2-digit', day: '2-digit' });
/** Streamdagen skifter kl. 06, så en stream som går over midnatt teller som én dag. */
export const streamDay = (ts) => dayFmt.format(new Date(ts - 6 * 3600e3));
export const monthOf = (day) => day.slice(0, 7);
export const currentMonth = (now = Date.now()) => monthOf(streamDay(now));

/** Chatfargen gjort lys nok til å leses på mørk bakgrunn. */
export function readableColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return `hsl(${Math.round(h)} ${Math.round(Math.min(s, 0.85) * 100)}% ${Math.round(Math.max(l, 0.7) * 100)}%)`;
}

/** Topplista for perioden: 'month' (denne måneden) eller 'total'. Skjulte chattere tas aldri med. */
export function ranking(chatters, months, period, month = currentMonth()) {
  const byId = new Map(chatters.filter((c) => !c.hidden && !c.blocked).map((c) => [c.user_id, c]));
  const rows =
    period === 'total'
      ? [...byId.values()]
      : months
          .filter((m) => m.month === month && byId.has(m.user_id))
          .map((m) => ({ ...byId.get(m.user_id), messages: m.messages, minutes: m.minutes, days: m.days }));
  return rows
    .filter((r) => r.messages > 0)
    .sort((a, b) => points(b) - points(a) || b.messages - a.messages || (a.first_seen || 0) - (b.first_seen || 0));
}

/* ---------- Lagring ---------- */

export function supabaseChatStore(sb) {
  return {
    async load() {
      const [a, b] = await Promise.all([
        sb.from('chatters').select('*'),
        sb.from('chat_months').select('*').eq('month', currentMonth()),
      ]);
      if (a.error) throw a.error;
      if (b.error) throw b.error;
      const chatters = a.data || [];
      // Grunnleggere som har skjult seg, vises som «Anonym grunnlegger» (navnet hentes aldri).
      const h = await sb.rpc('hidden_founders');
      const taken = new Set(chatters.map((c) => c.founder_no).filter(Boolean));
      for (const f of h.error ? [] : h.data || []) {
        if (!taken.has(f.founder_no)) {
          chatters.push({ user_id: `skjult-${f.founder_no}`, display_name: '', founder_no: f.founder_no, first_seen: f.first_seen, hidden: true, messages: 0, minutes: 0, days: 0 });
        }
      }
      return { chatters, months: b.data || [] };
    },
    needsMigration: false,
    async save(chatters, months) {
      if (chatters.length) {
        let { error } = await sb.from('chatters').upsert(chatters, { onConflict: 'user_id' });
        if (error && /blocked/i.test(error.message || '')) {
          // Eldre tabell uten «blocked»: lagre resten, og be admin kjøre chatten.sql på nytt.
          this.needsMigration = true;
          ({ error } = await sb.from('chatters').upsert(
            chatters.filter((c) => !c.blocked).map(({ blocked, ...c }) => c),
            { onConflict: 'user_id' },
          ));
        }
        if (error) throw error;
      }
      if (months.length) {
        const { error } = await sb.from('chat_months').upsert(months, { onConflict: 'user_id,month' });
        if (error) throw error;
      }
    },
  };
}

export const isMissingTable = (e) => /relation .* does not exist|Could not find the table|schema cache/i.test(String(e?.message || ''));

/* ---------- Telleren ---------- */

export function createTracker(store, { onChange = () => {} } = {}) {
  const chatters = new Map();
  const months = new Map();
  const dirtyC = new Set();
  const dirtyM = new Set();
  const queue = [];
  let ready = false;
  let loadError = null;
  let saveError = null;
  let lastSaved = null;
  let session = 0;
  let flushing = null;
  let spam = 0;

  /** Fjern fra (eller legg tilbake på) lista. En blokkert chatter telles aldri og mister grunnlegger-plassen. */
  function setBlocked(id, v) {
    const c = chatters.get(id);
    if (!c) return;
    c.blocked = !!v;
    if (v) c.founder_no = null;
    dirtyC.add(id);
    emit();
  }
  /** Utestengt på Twitch: blokkeres her også. */
  function banned({ userId, login }) {
    const c = chatters.get(userId) || [...chatters.values()].find((x) => x.login === login);
    if (c && !c.blocked) setBlocked(c.user_id, true);
  }

  const snapshot = () => ({
    ready,
    loadError,
    saveError,
    lastSaved,
    session,
    spam,
    unsaved: dirtyC.size + dirtyM.size,
    chatters: [...chatters.values()],
    months: [...months.values()],
  });
  const emit = () => onChange(snapshot());

  function handle(msg) {
    if (!ready) {
      if (!loadError) queue.push(msg);
      return;
    }
    if (!isCounted(msg.login)) return;
    const known = chatters.get(msg.userId);
    if (known?.blocked) return;
    if (isSpam(msg.text)) {
      if (known) {
        spam += 1;
        setBlocked(known.user_id, true);
      } else {
        // Lagres som blokkert, så den aldri får en plass eller poeng.
        chatters.set(msg.userId, { user_id: msg.userId, login: msg.login, display_name: msg.displayName, color: msg.color || null, messages: 0, minutes: 0, days: 0, last_day: null, first_seen: msg.ts || Date.now(), last_seen: null, founder_no: null, hidden: false, blocked: true });
        dirtyC.add(msg.userId);
        spam += 1;
        emit();
      }
      return;
    }
    if (!known && hasLink(msg.text)) {
      spam += 1;
      emit();
      return;
    }
    const ts = msg.ts || Date.now();
    const day = streamDay(ts);
    const month = monthOf(day);
    const minute = Math.floor(ts / 60000);

    let c = chatters.get(msg.userId);
    if (!c) {
      const used = new Set([...chatters.values()].map((x) => x.founder_no).filter(Boolean));
      let founder = null;
      for (let i = 1; i <= FOUNDERS && used.size < FOUNDERS; i++) {
        if (!used.has(i)) {
          founder = i;
          break;
        }
      }
      c = {
        user_id: msg.userId,
        login: msg.login,
        display_name: msg.displayName,
        color: msg.color || null,
        messages: 0,
        minutes: 0,
        days: 0,
        last_day: null,
        first_seen: ts,
        last_seen: null,
        founder_no: founder,
        hidden: false,
      };
      chatters.set(c.user_id, c);
    }
    c.login = msg.login;
    c.display_name = msg.displayName || c.display_name;
    if (msg.color) c.color = msg.color;
    dirtyC.add(c.user_id);

    const cmd = msg.text.trim().toLowerCase();
    if (cmd === '!skjulmeg' || cmd === '!vismeg') {
      c.hidden = cmd === '!skjulmeg';
      emit();
      return;
    }

    const newMinute = c.last_seen == null || Math.floor(c.last_seen / 60000) !== minute;
    c.messages += 1;
    if (newMinute) c.minutes += 1;
    if (c.last_day !== day) {
      c.days += 1;
      c.last_day = day;
    }
    c.last_seen = Math.max(c.last_seen || 0, ts);

    const key = `${c.user_id}|${month}`;
    let m = months.get(key);
    if (!m) {
      m = { user_id: c.user_id, month, messages: 0, minutes: 0, days: 0, last_day: null };
      months.set(key, m);
    }
    m.messages += 1;
    if (newMinute) m.minutes += 1;
    if (m.last_day !== day) {
      m.days += 1;
      m.last_day = day;
    }
    dirtyM.add(key);
    session += 1;
    emit();
  }

  function flush() {
    if (flushing) return flushing;
    if (!ready || (!dirtyC.size && !dirtyM.size)) return Promise.resolve();
    const cs = [...dirtyC].map((id) => ({ ...chatters.get(id) }));
    const ms = [...dirtyM].map((k) => ({ ...months.get(k) }));
    dirtyC.clear();
    dirtyM.clear();
    flushing = store
      .save(cs, ms)
      .then(() => {
        lastSaved = Date.now();
        saveError = null;
      })
      .catch((e) => {
        cs.forEach((c) => dirtyC.add(c.user_id));
        ms.forEach((m) => dirtyM.add(`${m.user_id}|${m.month}`));
        saveError = e;
      })
      .finally(() => {
        flushing = null;
        emit();
      });
    return flushing;
  }

  store
    .load()
    .then(({ chatters: cs, months: ms }) => {
      cs.forEach((c) => chatters.set(c.user_id, { ...c }));
      ms.forEach((m) => months.set(`${m.user_id}|${m.month}`, { ...m }));
      ready = true;
      queue.splice(0).forEach(handle);
      emit();
    })
    .catch((e) => {
      loadError = e;
      queue.length = 0;
      emit();
    });

  return { handle, flush, snapshot, setBlocked, banned };
}

/* ---------- Bare én fane teller om gangen ---------- */

const LOCK_KEY = 'thorphy.chatLaas';
export function holdLock(id) {
  try {
    const cur = JSON.parse(localStorage.getItem(LOCK_KEY) || 'null');
    if (cur && cur.id !== id && Date.now() - cur.ts < 25000) return false;
    localStorage.setItem(LOCK_KEY, JSON.stringify({ id, ts: Date.now() }));
    return true;
  } catch {
    return true;
  }
}
/** Ta over tellingen fra en annen fane (den andre stopper ved neste sjekk). */
export function forceLock(id) {
  try {
    localStorage.setItem(LOCK_KEY, JSON.stringify({ id, ts: Date.now() }));
  } catch {
    /* ikke kritisk */
  }
}
export function releaseLock(id) {
  try {
    const cur = JSON.parse(localStorage.getItem(LOCK_KEY) || 'null');
    if (cur?.id === id) localStorage.removeItem(LOCK_KEY);
  } catch {
    /* ikke kritisk */
  }
}
