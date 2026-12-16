/*
 * Leser Twitch-chatten anonymt over WebSocket (samme som en innlogget seer ser,
 * men uten konto og uten nøkkel). Siden kan bare lese, aldri skrive i chatten.
 */

const URL = 'wss://irc-ws.chat.twitch.tv:443';

function unescapeTag(v) {
  return v.replace(/\\s/g, ' ').replace(/\\:/g, ';').replace(/\\\\/g, '\\').replace(/\\r/g, '').replace(/\\n/g, '');
}

/** Tolker én IRC-linje fra Twitch. */
export function parseLine(line) {
  let rest = line;
  const tags = {};
  if (rest.startsWith('@')) {
    const sp = rest.indexOf(' ');
    for (const part of rest.slice(1, sp).split(';')) {
      const eq = part.indexOf('=');
      if (eq > 0) tags[part.slice(0, eq)] = unescapeTag(part.slice(eq + 1));
    }
    rest = rest.slice(sp + 1);
  }
  let prefix = '';
  if (rest.startsWith(':')) {
    const sp = rest.indexOf(' ');
    prefix = rest.slice(1, sp);
    rest = rest.slice(sp + 1);
  }
  let trailing = '';
  const ti = rest.indexOf(' :');
  if (ti >= 0) {
    trailing = rest.slice(ti + 2);
    rest = rest.slice(0, ti);
  } else if (rest.startsWith(':')) {
    trailing = rest.slice(1);
    rest = '';
  }
  const [command, ...params] = rest.split(' ').filter(Boolean);
  return { tags, prefix, command, params, trailing };
}

/** Gjør om en tolket PRIVMSG til en chatmelding, eller null. */
export function toMessage(p) {
  if (p.command !== 'PRIVMSG') return null;
  const login = (p.prefix.split('!')[0] || '').toLowerCase();
  if (!login) return null;
  let text = p.trailing;
  if (text.startsWith('\u0001ACTION ')) text = text.slice(8).replace(/\u0001$/, '');
  return {
    userId: p.tags['user-id'] || `login:${login}`,
    login,
    displayName: p.tags['display-name'] || login,
    color: p.tags.color || '',
    text,
    ts: Number(p.tags['tmi-sent-ts']) || Date.now(),
  };
}

/**
 * Kobler til kanalen og kaller onMessage for hver chatmelding.
 * onStatus: 'kobler' | 'tilkoblet' | 'kobler-til-igjen' | 'stoppet'
 * Returnerer en funksjon som kobler fra.
 */
export function connectTwitchChat(channel, { onMessage, onBan = () => {}, onStatus = () => {} }) {
  const chan = channel.toLowerCase().replace(/^#/, '');
  let ws = null;
  let stopped = false;
  let tries = 0;
  let timer = null;

  const open = () => {
    if (stopped) return;
    onStatus(tries ? 'kobler-til-igjen' : 'kobler');
    try {
      ws = new WebSocket(URL);
    } catch {
      retry();
      return;
    }
    ws.onopen = () => {
      ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
      ws.send('PASS SCHMOOPIIE');
      ws.send(`NICK justinfan${Math.floor(10000 + Math.random() * 80000)}`);
      ws.send(`JOIN #${chan}`);
    };
    ws.onmessage = (ev) => {
      for (const line of String(ev.data).split('\r\n')) {
        if (!line) continue;
        if (line.startsWith('PING')) {
          ws.send(line.replace('PING', 'PONG'));
          continue;
        }
        const p = parseLine(line);
        if (p.command === 'JOIN' || p.command === '366' || p.command === 'ROOMSTATE') {
          tries = 0;
          onStatus('tilkoblet');
        } else if (p.command === 'CLEARCHAT' && p.trailing && !p.tags['ban-duration']) {
          // Permanent utestengt av deg eller en moderator
          onBan({ userId: p.tags['target-user-id'] || `login:${p.trailing.toLowerCase()}`, login: p.trailing.toLowerCase() });
        } else if (p.command === 'RECONNECT') {
          ws.close();
        } else {
          const m = toMessage(p);
          if (m) onMessage(m);
        }
      }
    };
    ws.onclose = () => retry();
    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        /* lukkes uansett */
      }
    };
  };

  const retry = () => {
    if (stopped) return;
    ws = null;
    tries += 1;
    onStatus('kobler-til-igjen');
    clearTimeout(timer);
    timer = setTimeout(open, Math.min(30000, 1000 * 2 ** Math.min(tries, 5)));
  };

  open();
  return () => {
    stopped = true;
    clearTimeout(timer);
    if (ws) {
      ws.onclose = null;
      try {
        ws.close();
      } catch {
        /* allerede lukket */
      }
    }
    onStatus('stoppet');
  };
}
