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
