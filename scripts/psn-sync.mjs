/*
 * PSN-synk: henter trofé-progresjonen og spilletiden din fra PlayStation Network og
 * oppdaterer PS4/PS5-spillene med status «playing» eller «completed» i Thorsno (Supabase).
 * Hvert enkelt trofé lagres i tabellen psn_trophies («Recent trophies» på Andtho).
 * Tallene går bare oppover. Overlayet og nettsiden
 * oppdaterer seg selv når tallene endrer seg.
 *
 * Miljøvariabler (legges inn som hemmeligheter i GitHub, aldri i koden):
 *   PSN_NPSSO             64-tegns token fra https://ca.account.sony.com/api/v1/ssocookie
 *   SUPABASE_SERVICE_KEY  «service_role»/«secret»-nøkkelen fra Supabase (Project Settings › API)
 *   SUPABASE_URL          valgfri – hentes ellers fra public/supabase-config.json
 *
 * Bruk:
 *   node scripts/psn-sync.mjs                      én sjekk
 *   node scripts/psn-sync.mjs --live 30 --minutter 300   sjekk hvert 30. sekund i 5 timer (strømmemodus)
 *   node scripts/psn-sync.mjs --test               vis hva som ville blitt oppdatert, uten å skrive
 *   node scripts/psn-sync.mjs --auto --live 30      sjekk om du er live på Twitch: er du live, kjøres
 *                                                   strømmemodus til streamen slutter; ellers én vanlig sjekk
 *   node scripts/psn-sync.mjs --vakt --live 30 --hvile 300 --minutter 330
 *                                                   vakt: går hele tiden. Live → sjekk hvert 30. sek,
 *                                                   ellers hvert 5. min (og se etter stream hvert minutt).
 *                                                   GitHub-workflowen starter vakta på nytt når den er ferdig.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  exchangeNpssoForAccessCode,
  exchangeAccessCodeForAuthTokens,
  exchangeRefreshTokenForAuthTokens,
  getUserTitles,
  getUserPlayedGames,
  getUserTrophiesEarnedForTitle,
  getTitleTrophies,
} from 'psn-api';

/* ---------- tittel-matching ---------- */
const STOP = new Set(['ps4', 'ps5', 'trophies', 'trophy', 'the', 'and']);
/* Vanlige forkortelser, så «GTA VI» i loggen treffer «Grand Theft Auto VI» på PSN. */
const ALIAS = { gta: 'grand theft auto', rdr: 'red dead redemption', rdr2: 'red dead redemption 2', tlou: 'last of us', gow: 'god of war', ff: 'final fantasy', ac: "assassin's creed", cod: 'call of duty', re: 'resident evil' };

export function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[™®©]/g, '')
    .replace(/&/g, ' and ')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9æøå]+/g, ' ')
    .split(' ')
    .flatMap((w) => (ALIAS[w] ? ALIAS[w].replace(/'/g, '').split(' ') : [w]))
    .filter((w) => w && !STOP.has(w))
    .join(' ');
}

export function score(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.includes(y) || y.includes(x)) return 0.9;
  const A = new Set(x.split(' ')), B = new Set(y.split(' '));
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Beste PSN-tittel for et Thorsno-spill, eller null hvis ingen er nær nok. */
export function bestMatch(title, psnTitles, min = 0.6) {
  let best = null;
  for (const t of psnTitles) {
    const s = score(title, t.trophyTitleName);
    if (s < min) continue;
    const newer = best && s === best.s && t.lastUpdatedDateTime > best.t.lastUpdatedDateTime;
    if (!best || s > best.s || newer) best = { s, t };
  }
  return best?.t || null;
}

/** «PT228H56M33S» → 229 (timer, én desimal). */
export function durationHours(d) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?$/.exec(String(d || ''));
  if (!m) return null;
  const h = (Number(m[1] || 0) * 24) + Number(m[2] || 0) + Number(m[3] || 0) / 60 + Number(m[4] || 0) / 3600;
  return Math.round(h * 10) / 10;
}

/*
 * Spilletid fra PSN («Spilte spill»): hentes høyst hvert 5. minutt, siden PSN uansett
 * bare oppdaterer tiden når en spilløkt avsluttes. Feil her stopper aldri trofésynken.
 */
let played = { at: 0, list: [] };
let playedWarned = false;
async function playedGames(accessToken) {
  if (Date.now() - played.at < 5 * 60_000) return played.list;
  try {
    const r = await getUserPlayedGames({ accessToken }, 'me', { limit: 200 });
    played = {
      at: Date.now(),
      list: (r?.titles || []).map((t) => ({ trophyTitleName: t.name, lastUpdatedDateTime: t.lastPlayedDateTime || '', hours: durationHours(t.playDuration) })),
    };
  } catch (e) {
    if (!playedWarned) console.log(`[${stamp()}] Kunne ikke hente spilletid fra PSN (${e.message}). Trofeene synkes som før.`);
    playedWarned = true;
    played.at = Date.now();
  }
  return played.list;
}

export function counts(t) {
  const sum = (c) => (c?.bronze || 0) + (c?.silver || 0) + (c?.gold || 0) + (c?.platinum || 0);
  return { earned: sum(t.earnedTrophies), total: sum(t.definedTrophies), platinum: t.earnedTrophies?.platinum === 1 };
}

/* ---------- oppsett ---------- */
function config() {
  let url = process.env.SUPABASE_URL;
  if (!url) {
    try {
      url = JSON.parse(readFileSync(new URL('../public/supabase-config.json', import.meta.url))).url;
    } catch {
      /* håndteres under */
    }
  }
  return {
    npsso: (process.env.PSN_NPSSO || '').trim(),
    key: (process.env.SUPABASE_SERVICE_KEY || '').trim(),
    url: String(url || '').trim().replace(/\/$/, ''),
  };
}

/* ---------- PSN-innlogging (fornyes automatisk med refresh-token) ---------- */
let tokens = null;
async function auth(npsso) {
  const now = Date.now();
  if (tokens && now < tokens.expiresAt - 60_000) return tokens.accessToken;
  let r;
  if (tokens?.refreshToken && now < tokens.refreshExpiresAt - 60_000) {
    r = await exchangeRefreshTokenForAuthTokens(tokens.refreshToken);
  } else {
    try {
      r = await exchangeAccessCodeForAuthTokens(await exchangeNpssoForAccessCode(npsso));
    } catch (e) {
      const err = new Error('PSN-innloggingen feilet. NPSSO-tokenet har trolig utløpt (varer ca. 2 måneder). ' +
        'Hent et nytt på https://ca.account.sony.com/api/v1/ssocookie og oppdater hemmeligheten PSN_NPSSO i GitHub.');
      err.fatal = true; err.cause = e; throw err;
    }
  }
  tokens = {
    accessToken: r.accessToken,
    refreshToken: r.refreshToken,
    expiresAt: now + (r.expiresIn || 3600) * 1000,
    refreshExpiresAt: now + (r.refreshTokenExpiresIn || 5_000_000) * 1000,
  };
  return tokens.accessToken;
}

/* ---------- Supabase ---------- */
async function sb(cfg, path, opts = {}) {
  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    ...opts,
    headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal', ...(opts.headers || {}) },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const body = await res.text();
  return body ? JSON.parse(body) : null; // POST med return=minimal svarer 201 uten innhold
}

/* ---------- enkelttrofeer (tabellen psn_trophies) ---------- */
/** Slår sammen «hva jeg har låst opp» og «hva trofeene heter» til rader for tabellen. */
export function trophyRows(gameId, commId, earned, defs) {
  const byId = new Map(defs.map((d) => [d.trophyId, d]));
  return earned
    .filter((t) => t.earned && t.earnedDateTime && byId.get(t.trophyId)?.trophyName)
    .map((t) => {
      const d = byId.get(t.trophyId);
      const rarity = Number.parseFloat(t.trophyEarnedRate);
      return {
        id: `${gameId}:${commId}:${t.trophyId}`,
        game_id: gameId,
        name: d.trophyName,
        detail: d.trophyDetail || null,
        type: d.trophyType || t.trophyType,
        rarity: Number.isFinite(rarity) ? rarity : null,
        hidden: !!(d.trophyHidden ?? t.trophyHidden),
        earned_at: t.earnedDateTime,
      };
    });
}

const savedCount = new Map(); // spill-id → antall trofeer som er lagret (eller forsøkt lagret)
const retryAt = new Map(); // spill-id → tidligst nytt forsøk etter en feil
/**
 * Henter detaljene bare når spillet har flere trofeer enn vi har lagret, så PSN ikke spørres unødig.
 * Feil her (f.eks. at tabellen mangler) stopper aldri resten av synken.
 */
async function syncTrophies(cfg, accessToken, g, t, earnedCount, dry) {
  if (Date.now() < (retryAt.get(g.id) || 0)) return;
  try {
    if (!savedCount.has(g.id)) {
      const have = await sb(cfg, `psn_trophies?game_id=eq.${encodeURIComponent(g.id)}&select=id`);
      savedCount.set(g.id, have?.length || 0);
    }
    if (earnedCount <= savedCount.get(g.id)) return;
    const opts = { npServiceName: t.npServiceName, headerOverrides: { 'Accept-Language': 'en-US' } };
    const [mine, all] = await Promise.all([
      getUserTrophiesEarnedForTitle({ accessToken }, 'me', t.npCommunicationId, 'all', opts),
      getTitleTrophies({ accessToken }, t.npCommunicationId, 'all', opts),
    ]);
    if (!Array.isArray(mine?.trophies) || !Array.isArray(all?.trophies)) throw new Error('uventet svar fra PSN');
    const rows = trophyRows(g.id, t.npCommunicationId, mine.trophies, all.trophies);
    if (rows.length && !dry) {
      await sb(cfg, 'psn_trophies', { method: 'POST', body: JSON.stringify(rows), headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    }
    console.log(`[${stamp()}] ${g.title}: ${dry ? 'ville lagret' : 'lagret'} ${rows.length} enkelttrofeer.`);
    // PSN kan henge litt etter: mangler noen, prøves det igjen om 5 minutter.
    savedCount.set(g.id, rows.length);
    if (rows.length < earnedCount) retryAt.set(g.id, Date.now() + 5 * 60_000);
  } catch (e) {
    retryAt.set(g.id, Date.now() + 5 * 60_000);
    console.log(`[${stamp()}] ${g.title}: kunne ikke lagre enkelttrofeer (${e.message}). Resten synkes som før.`);
  }
}

/* ---------- én runde ---------- */
let shownRecent = false;
const stamp = () => new Date().toLocaleTimeString('nb-NO', { timeZone: 'Europe/Oslo' });

export async function syncOnce(cfg, { dry = false } = {}) {
  // Alle PlayStation-spill som spilles nå eller er fullført (f.eks. Platinum-grinding etterpå).
  // Ønskeliste og Kommende hoppes over, og det samme gjør spill på andre plattformer.
  const games = await sb(cfg, 'games?status=in.(playing,completed)&platform=in.(PS5,PS4)&select=id,title,status,trophies_earned,trophies_total,platinum,hours');
  if (!games?.length) { console.log(`[${stamp()}] Ingen PlayStation-spill med status «Spiller nå» eller «Fullført» i Thorsno.`); return 0; }
  const accessToken = await auth(cfg.npsso);
  const { trophyTitles = [] } = await getUserTitles({ accessToken }, 'me', { limit: 200 });
  const playedList = await playedGames(accessToken);
  let changed = 0;
  for (const g of games) {
    // Spilletid: bare oppover, så en timeverdi du har skrevet inn selv aldri blir mindre.
    const pg = bestMatch(g.title, playedList);
    const hours = pg?.hours != null && pg.hours > (Number(g.hours) || 0) + 0.05 ? pg.hours : null;
    if (hours != null) {
      console.log(`[${stamp()}] ${g.title}: spilletid ${Number(g.hours) || 0} t → ${hours} t  (PSN: «${pg.trophyTitleName}»)`);
      if (!dry) {
        await sb(cfg, `games?id=eq.${encodeURIComponent(g.id)}`, { method: 'PATCH', body: JSON.stringify({ hours, updated_at: Date.now() }) });
      }
      changed++;
    }
    const t = bestMatch(g.title, trophyTitles);
    const playing = g.status === 'playing';
    if (!t && !playing) continue;
    if (!t) {
      console.log(`[${stamp()}] Fant ikke «${g.title}» blant PSN-spillene dine (ingen trofeer ennå, eller annet navn).`);
      if (!shownRecent) {
        shownRecent = true;
        const recent = [...trophyTitles].sort((a, b) => String(b.lastUpdatedDateTime).localeCompare(String(a.lastUpdatedDateTime))).slice(0, 5);
        console.log(`           Sist oppdaterte på PSN: ${recent.map((r) => `«${r.trophyTitleName}» (${counts(r).earned}/${counts(r).total})`).join(', ') || 'ingen'}`);
      }
      continue;
    }
    const c = counts(t);
    // Aldri nedover: færre trofeer eller tapt Platinum betyr nesten alltid feil PSN-treff
    // (eller spillet tatt på en annen konto), så da beholdes tallene i loggen.
    if (c.earned < (g.trophies_earned || 0) || (g.platinum && !c.platinum)) {
      if (playing) console.log(`[${stamp()}] ${g.title}: PSN viser ${c.earned}/${c.total}, loggen har mer – lar loggen stå.`);
      continue;
    }
    await syncTrophies(cfg, accessToken, g, t, c.earned, dry);
    const same = c.earned === g.trophies_earned && c.total === g.trophies_total && c.platinum === !!g.platinum;
    if (same) { if (playing) console.log(`[${stamp()}] ${g.title}: ${c.earned}/${c.total} (uendret)`); continue; }
    console.log(`[${stamp()}] ${g.title}: ${g.trophies_earned ?? 0}/${g.trophies_total ?? 0} → ${c.earned}/${c.total}${c.platinum ? ' · PLATINUM!' : ''}  (PSN: «${t.trophyTitleName}»)`);
    if (!dry) {
      await sb(cfg, `games?id=eq.${encodeURIComponent(g.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ trophies_earned: c.earned, trophies_total: c.total, platinum: c.platinum, updated_at: Date.now() }),
      });
    }
    changed++;
  }
  return changed;
}

/* ---------- er Thorsno live på Twitch? ---------- */
export async function isLive(channel) {
  try {
    const r = await fetch(`https://decapi.me/twitch/uptime/${encodeURIComponent(channel)}`, { headers: { 'User-Agent': 'thorphy-psn-sync' } });
    const t = (await r.text()).trim();
    return r.ok && !/offline|error|not found|no user/i.test(t) && /\d/.test(t);
  } catch {
    return false;
  }
}

/* ---------- kjøring ---------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Vakt: én lang kjøring som alltid passer på. Er kanalen live, sjekkes PSN hvert
 * `live`. sekund; ellers hvert `idle`. sekund, men det ses etter stream hvert minutt,
 * så strømmemodus starter senest et minutt etter at du går live.
 */
export async function vakt(cfg, { live = 30, idle = 300, minutes = 330, channel = 'thorsno', dry = false } = {}) {
  const end = Date.now() + minutes * 60_000;
  console.log(`[${stamp()}] Vakt startet: live → hvert ${live}. sek, ellers hvert ${Math.round(idle / 60)}. min (i ${minutes} min).`);
  let on = await isLive(channel);
  let checked = Date.now();
  if (on) console.log(`[${stamp()}] ${channel} er live – strømmemodus.`);
  let ok = 0, fails = 0;
  while (Date.now() < end) {
    let wait;
    try {
      await syncOnce(cfg, { dry });
      ok++;
      fails = 0;
      wait = (on ? live : idle) * 1000;
    } catch (e) {
      if (e.fatal) throw e;
      fails++;
      const rate = /429|rate/i.test(String(e?.message));
      wait = Math.min(600_000, (rate ? 60_000 : live * 1000) * 2 ** Math.min(4, fails - 1));
      console.log(`[${stamp()}] Feil: ${e.message} – prøver igjen om ${Math.round(wait / 1000)} s`);
    }
    // Vent, men se etter stream-start hvert minutt (og etter stream-slutt hvert 2. minutt).
    const until = Math.min(end, Date.now() + wait);
    while (Date.now() < until) {
      await sleep(Math.min(60_000, until - Date.now()));
      if (Date.now() - checked < (on ? 120_000 : 55_000)) continue;
      checked = Date.now();
      const now = await isLive(channel);
      if (now !== on) {
        console.log(`[${stamp()}] ${channel} ${now ? 'er live – strømmemodus' : 'er ikke live lenger – rolig modus'}.`);
        on = now;
        if (now) break;
      }
    }
  }
  if (!ok) throw new Error('Ingen sjekk lyktes i vakta – se feilmeldingene over.');
  console.log(`[${stamp()}] Vakt ferdig (${ok} vellykkede sjekker). Workflowen starter en ny vakt.`);
}

async function main() {
  const argv = process.argv.slice(2);
  const arg = (name, def) => { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : def; };
  const live = argv.includes('--live') ? Math.max(15, Number(arg('--live', 30)) || 30) : 0;
  const minutes = Number(arg('--minutter', 300)) || 300;
  const dry = argv.includes('--test');
  const cfg = config();
  if (!cfg.npsso || !cfg.key) {
    console.log('PSN-synk er ikke satt opp ennå: legg inn hemmelighetene PSN_NPSSO og SUPABASE_SERVICE_KEY i GitHub. Hopper over.');
    return;
  }
  if (!cfg.url) throw new Error('Fant ikke Supabase-adressen (SUPABASE_URL eller public/supabase-config.json).');
  const auto = argv.includes('--auto');
  const channel = process.env.TWITCH_KANAL || 'thorsno';
  if (argv.includes('--vakt')) {
    await vakt(cfg, { live: live || 30, idle: Math.max(60, Number(arg('--hvile', 300)) || 300), minutes, channel, dry });
    return;
  }
  if (auto && !(await isLive(channel))) {
    console.log(`[${stamp()}] ${channel} er ikke live – én vanlig sjekk.`);
    await syncOnce(cfg, { dry });
    return;
  }
  if (!live) { await syncOnce(cfg, { dry }); return; }

  console.log(auto
    ? `[${stamp()}] ${channel} er live! Strømmemodus: sjekker PSN hvert ${live}. sekund til streamen slutter (maks ${minutes} min).`
    : `Strømmemodus: sjekker PSN hvert ${live}. sekund i ${minutes} minutter.`);
  let offlineHits = 0, round = 0;
  const end = Date.now() + minutes * 60_000;
  let wait = live * 1000;
  let ok = 0;
  while (Date.now() < end) {
    try {
      await syncOnce(cfg, { dry });
      ok++;
      wait = live * 1000;
    } catch (e) {
      if (e.fatal) throw e;
      const rate = /429|rate/i.test(String(e?.message));
      wait = Math.min(300_000, rate ? wait * 2 : live * 1000);
      console.log(`[${stamp()}] Feil: ${e.message}${rate ? ` – venter ${Math.round(wait / 1000)} s` : ''}`);
    }
    round++;
    if (auto && round % Math.max(1, Math.round(120 / live)) === 0) {
      offlineHits = (await isLive(channel)) ? 0 : offlineHits + 1;
      if (offlineHits >= 2) {
        console.log(`[${stamp()}] Streamen er over – siste sjekk og stopp.`);
        try { await syncOnce(cfg, { dry }); ok++; } catch (e) { console.log(`[${stamp()}] Feil: ${e.message}`); }
        break;
      }
    }
    await sleep(wait);
  }
  if (!ok) throw new Error('Ingen sjekk lyktes i strømmemodus – se feilmeldingene over.');
  console.log(`Strømmemodus ferdig (${ok} vellykkede sjekker).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => { console.error(e.message); process.exit(e.fatal ? 2 : 1); });
}
