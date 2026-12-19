import { RELEASES } from './minigames';

/** Fjerner årstall og lignende i parentes på slutten, f.eks. «God of War (2018)» → «God of War». */
const TAIL = /\s*\((?:(?:19|20)\d{2}|originalen|original|remake)\)\s*$/i;
export const cleanTitle = (t) => {
  const s = String(t || '').trim();
  return s.replace(TAIL, '').trim() || s;
};

export const titleKey = (t) => cleanTitle(t).toLocaleLowerCase('nb').replace(/[^a-z0-9æøåéü]/g, '');

/**
 * Et spill i poolen kjennes igjen på tittel og år til sammen, så en remake med
 * samme navn (og nytt år) er et eget spill, med sitt eget cover.
 */
export const poolKey = (title, year) => `${titleKey(title)}|${year ?? ''}`;

/**
 * Spill på ønskelista (status «backlog») er ofte ikke kommet ut ennå, så de er aldri med i minispillene.
 */
export const playableGames = (games = []) => games.filter((g) => g.status !== 'backlog');

const hasRealCover = (cover) => Boolean(cover) && !cover.startsWith('gen:');

/** Spill du har fjernet fra poolen. */
export const hiddenKeys = (pool) => new Set(pool.filter((p) => p.hidden).map((p) => poolKey(p.title, p.year)));

/** Spill som finnes uten spillpoolen (standardlista og loggen). Å fjerne dem lagrer en markør i stedet for å slette. */
export function baseKeys(games) {
  games = playableGames(games);
  const keys = new Set(RELEASES.map((r) => poolKey(r.t, r.y)));
  for (const g of games) if (!g.sample && g.title && g.releaseYear) keys.add(poolKey(g.title, g.releaseYear));
  return keys;
}

/**
 * Hele utvalget til Tidsmaskinen (og Spillklassikere i Blind rangering):
 *  - standardlista i koden (uten bilde),
 *  - spillpoolen (egne tillegg og bilder, overstyrer standardlista ved samme tittel),
 *  - spill fra loggen som har bilde og utgivelsesår (vinner hvis de har bilde).
 * Spill du har fjernet, er tatt ut. source: 'builtin' | 'pool' | 'games'.
 * needsCover: tittelen er tvetydig uten bilde (nyinnspilling eller omstart), så den brukes bare i Tidsmaskinen når den har bilde.
 */
export function buildHLPool(games, pool) {
  games = playableGames(games);
  const map = new Map();
  for (const r of RELEASES) {
    map.set(poolKey(r.t, r.y), { id: `std:${titleKey(r.t)}`, title: r.t, year: r.y, cover: '', source: 'builtin', needsCover: Boolean(r.needsCover) });
  }
  for (const p of pool) {
    if (p.hidden) continue;
    const k = poolKey(p.title, p.year);
    map.set(k, { ...p, title: cleanTitle(p.title), source: 'pool', needsCover: Boolean(map.get(k)?.needsCover) });
  }
  for (const g of games) {
    if (!g.releaseYear || !hasRealCover(g.cover) || g.sample) continue;
    const k = poolKey(g.title, g.releaseYear);
    const existing = map.get(k);
    if (!existing || !existing.cover) map.set(k, { id: `game:${g.id}`, title: cleanTitle(g.title), year: g.releaseYear, cover: g.cover, source: 'games' });
  }
  for (const k of hiddenKeys(pool)) map.delete(k);
  return [...map.values()];
}

/**
 * Spillene til «Gjett coveret»: alt med ekte coverbilde fra spillpoolen og loggen
 * (også spill i loggen uten utgivelsesår). Hver tittel bare én gang.
 */
export function buildCoverPool(games, pool) {
  games = playableGames(games);
  const map = new Map();
  for (const e of buildHLPool(games, pool)) if (hasRealCover(e.cover)) map.set(poolKey(e.title, e.year), { id: e.id, title: e.title, cover: e.cover });
  // Spill i loggen uten utgivelsesår er ikke med over; ta dem med hvis tittelen ikke finnes fra før.
  const titles = new Set([...map.keys()].map((k) => k.split('|')[0]));
  const hiddenTitles = new Set([...hiddenKeys(pool)].map((k) => k.split('|')[0]));
  for (const g of games) {
    if (g.sample || g.releaseYear || !hasRealCover(g.cover)) continue;
    const t = titleKey(g.title);
    if (!titles.has(t) && !hiddenTitles.has(t)) {
      titles.add(t);
      map.set(`${t}|`, { id: `game:${g.id}`, title: cleanTitle(g.title), cover: g.cover });
    }
  }
  return [...map.values()];
}

/** Alle titler som kan brukes som feil svaralternativer. */
export function allTitles(games, pool) {
  games = playableGames(games);
  const hidden = hiddenKeys(pool);
  const map = new Map();
  for (const e of buildHLPool(games, pool)) map.set(titleKey(e.title), e.title);
  for (const g of games) {
    if (!g.sample && g.title && !hidden.has(poolKey(g.title, g.releaseYear))) map.set(titleKey(g.title), cleanTitle(g.title));
  }
  return [...map.values()];
}
