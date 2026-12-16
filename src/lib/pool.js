import { RELEASES } from './minigames';

export const titleKey = (t) => String(t || '').toLocaleLowerCase('nb').replace(/[^a-z0-9æøåéü]/g, '');

const hasRealCover = (cover) => Boolean(cover) && !cover.startsWith('gen:');

/**
 * Hele utvalget til «Høyere eller lavere»:
 *  - standardlista i koden (uten bilde),
 *  - spillpoolen (egne tillegg og bilder, overstyrer standardlista ved samme tittel),
 *  - spill fra loggen som har bilde og utgivelsesår (vinner hvis de har bilde).
 * source: 'builtin' | 'pool' | 'games'
 */
export function buildHLPool(games, pool) {
  const map = new Map();
  for (const r of RELEASES) map.set(titleKey(r.t), { id: `std:${titleKey(r.t)}`, title: r.t, year: r.y, cover: '', source: 'builtin' });
  for (const p of pool) map.set(titleKey(p.title), { ...p, source: 'pool' });
  for (const g of games) {
    if (!g.releaseYear || !hasRealCover(g.cover) || g.sample) continue;
    const k = titleKey(g.title);
    const existing = map.get(k);
    if (!existing || !existing.cover) map.set(k, { id: `game:${g.id}`, title: g.title, year: g.releaseYear, cover: g.cover, source: 'games' });
  }
  return [...map.values()];
}

/**
 * Spillene til «Gjett coveret»: alt med ekte coverbilde fra spillpoolen og loggen
 * (også spill i loggen uten utgivelsesår). Hver tittel bare én gang.
 */
export function buildCoverPool(games, pool) {
  const map = new Map();
  for (const e of buildHLPool(games, pool)) if (hasRealCover(e.cover)) map.set(titleKey(e.title), { id: e.id, title: e.title, cover: e.cover });
  for (const g of games) {
    if (g.sample || !hasRealCover(g.cover)) continue;
    const k = titleKey(g.title);
    if (!map.has(k)) map.set(k, { id: `game:${g.id}`, title: g.title, cover: g.cover });
  }
  return [...map.values()];
}

/** Alle titler som kan brukes som feil svaralternativer. */
export function allTitles(games, pool) {
  const map = new Map();
  for (const e of buildHLPool(games, pool)) map.set(titleKey(e.title), e.title);
  for (const g of games) if (!g.sample && g.title) map.set(titleKey(g.title), g.title);
  return [...map.values()];
}
