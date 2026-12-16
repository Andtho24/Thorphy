import { RELEASES } from './minigames';

/** Fjerner årstall og lignende i parentes på slutten, f.eks. «God of War (2018)» → «God of War». */
const TAIL = /\s*\((?:(?:19|20)\d{2}|originalen|original|remake)\)\s*$/i;
export const cleanTitle = (t) => {
  const s = String(t || '').trim();
  return s.replace(TAIL, '').trim() || s;
};

export const titleKey = (t) => cleanTitle(t).toLocaleLowerCase('nb').replace(/[^a-z0-9æøåéü]/g, '');

const hasRealCover = (cover) => Boolean(cover) && !cover.startsWith('gen:');

/** Titler du har fjernet fra poolen. */
export const hiddenKeys = (pool) => new Set(pool.filter((p) => p.hidden).map((p) => titleKey(p.title)));

/** Titler som finnes uten spillpoolen (standardlista og loggen). Å fjerne dem lagrer en markør i stedet for å slette. */
export function baseKeys(games) {
  const keys = new Set(RELEASES.map((r) => titleKey(r.t)));
  for (const g of games) if (!g.sample && g.title) keys.add(titleKey(g.title));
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
  const map = new Map();
  for (const r of RELEASES) {
    map.set(titleKey(r.t), { id: `std:${titleKey(r.t)}`, title: r.t, year: r.y, cover: '', source: 'builtin', needsCover: Boolean(r.needsCover) });
  }
  for (const p of pool) {
    if (p.hidden) continue;
    const k = titleKey(p.title);
    map.set(k, { ...p, title: cleanTitle(p.title), source: 'pool', needsCover: Boolean(map.get(k)?.needsCover) });
  }
  for (const g of games) {
    if (!g.releaseYear || !hasRealCover(g.cover) || g.sample) continue;
    const k = titleKey(g.title);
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
  const hidden = hiddenKeys(pool);
  const map = new Map();
  for (const e of buildHLPool(games, pool)) if (hasRealCover(e.cover)) map.set(titleKey(e.title), { id: e.id, title: e.title, cover: e.cover });
  for (const g of games) {
    if (g.sample || !hasRealCover(g.cover)) continue;
    const k = titleKey(g.title);
    if (!map.has(k) && !hidden.has(k)) map.set(k, { id: `game:${g.id}`, title: cleanTitle(g.title), cover: g.cover });
  }
  return [...map.values()];
}

/** Alle titler som kan brukes som feil svaralternativer. */
export function allTitles(games, pool) {
  const hidden = hiddenKeys(pool);
  const map = new Map();
  for (const e of buildHLPool(games, pool)) map.set(titleKey(e.title), e.title);
  for (const g of games) {
    const k = titleKey(g.title);
    if (!g.sample && g.title && !hidden.has(k)) map.set(k, cleanTitle(g.title));
  }
  return [...map.values()];
}
