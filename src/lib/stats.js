import { scoreOf } from './format';

/** Regner ut alle tallene til stats-dashboardet fra spillene. */
export function computeStats(games) {
  const done = games.filter((g) => g.status === 'completed');
  const played = games.filter((g) => g.status === 'completed' || g.status === 'playing');
  const scored = done.map((g) => ({ g, s: scoreOf(g) })).filter((x) => x.s != null);
  const hours = played.reduce((sum, g) => sum + (Number(g.hours) || 0), 0);
  const withHours = played.filter((g) => g.hours > 0).length;

  const best = scored.sort((a, b) => b.s - a.s || (b.g.completedDate || '').localeCompare(a.g.completedDate || ''))[0] ?? null;

  // Plattform: flest timer (spill fullført eller i gang)
  const pMap = new Map();
  for (const g of played) {
    const p = pMap.get(g.platform) ?? { name: g.platform, hours: 0, count: 0 };
    p.hours += Number(g.hours) || 0;
    p.count += 1;
    pMap.set(g.platform, p);
  }
  const platforms = [...pMap.values()].sort((a, b) => b.hours - a.hours || b.count - a.count);

  // Sjanger: flest fullførte, likt antall avgjøres av snittscore
  const gMap = new Map();
  for (const { g, s } of done.map((g) => ({ g, s: scoreOf(g) }))) {
    if (!g.genre) continue;
    const e = gMap.get(g.genre) ?? { name: g.genre, count: 0, sum: 0 };
    e.count += 1;
    e.sum += s ?? 0;
    gMap.set(g.genre, e);
  }
  const genres = [...gMap.values()]
    .map((e) => ({ ...e, avg: Math.round((e.sum / e.count) * 10) / 10 }))
    .sort((a, b) => b.count - a.count || b.avg - a.avg);

  const avg = scored.length ? Math.round((scored.reduce((a, x) => a + x.s, 0) / scored.length) * 10) / 10 : null;

  return {
    total: games.length,
    completed: done.length,
    platinum: done.filter((g) => g.platinum).length,
    hours: Math.round(hours * 10) / 10,
    hoursPerGame: withHours ? Math.round(hours / withHours) : null,
    avg,
    best: best ? { title: best.g.title, score: best.s, id: best.g.id } : null,
    platforms,
    genres,
  };
}

/**
 * Fullførte spill med karakter, sortert etter totalscore (høyest først).
 * Lik score gir delt plass (1, 2, 2, 4 …).
 */
export function rankGames(games, excludeId = null) {
  const list = games
    .filter((g) => g.status === 'completed' && g.id !== excludeId)
    .map((g) => ({ g, s: scoreOf(g) }))
    .filter((x) => x.s != null)
    .sort(
      (a, b) =>
        b.s - a.s ||
        (b.g.completedDate || '').localeCompare(a.g.completedDate || '') ||
        a.g.title.localeCompare(b.g.title, 'nb'),
    );
  return list;
}

export const rankOf = (score, scores) => 1 + scores.filter((x) => x > score).length;
