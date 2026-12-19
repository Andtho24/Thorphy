import { CRITERIA } from './constants';
import { totalScore } from './format';

/*
 * Tallene til Thorsno Wrapped: alt regnes ut fra spillene som ble fullført i året
 * (completedDate begynner med året). Timer er timene i disse spillene.
 */

const yearOf = (g) => (g.status === 'completed' && g.completedDate ? Number(g.completedDate.slice(0, 4)) : null);

/** Første år med Wrapped (2026 var bare noen få dager med logg). */
export const WRAPPED_FROM = 2027;

/** Årene som har minst ett fullført spill, nyeste først (fra WRAPPED_FROM). */
export function wrappedYears(games) {
  return [...new Set(games.map(yearOf).filter((y) => y && y >= WRAPPED_FROM))].sort((a, b) => b - a);
}

/** Året som vises som standard: fjoråret i januar og februar, ellers i år (eller siste år med data). */
export function defaultWrappedYear(games, now = new Date()) {
  const wanted = now.getMonth() <= 1 ? now.getFullYear() - 1 : now.getFullYear();
  const years = wrappedYears(games);
  return years.includes(wanted) || !years.length ? wanted : years[0];
}

/** Vises Wrapped i det hele tatt nå? Først når standardåret er WRAPPED_FROM eller senere. */
export const wrappedAvailable = (games, now = new Date()) => defaultWrappedYear(games, now) >= WRAPPED_FROM;

/** Er året ferdig (eller nesten: desember regnes som ferdig)? */
export const yearIsOver = (year, now = new Date()) => year < now.getFullYear() || (year === now.getFullYear() && now.getMonth() === 11);

const byScore = (a, b) => (b.score ?? -1) - (a.score ?? -1) || (b.hours || 0) - (a.hours || 0);

export function computeWrapped(games, year) {
  const done = games
    .filter((g) => yearOf(g) === year)
    .map((g) => ({ ...g, score: totalScore(g.ratings) }))
    .sort((a, b) => a.completedDate.localeCompare(b.completedDate) || a.title.localeCompare(b.title, 'nb'));

  const hours = done.reduce((s, g) => s + (Number(g.hours) || 0), 0);
  const plats = done.filter((g) => g.platinum);
  const rated = done.filter((g) => g.score != null);
  const avg = rated.length ? rated.reduce((s, g) => s + g.score, 0) / rated.length : null;
  const top = [...rated].sort(byScore)[0] || null;

  // Ved delt toppkarakter får et spill som ikke alt har vunnet en kategori, plassen, så flere spill blir nevnt.
  const used = new Set();
  const categories = CRITERIA.map((c) => {
    const list = rated
      .filter((g) => Number(g.ratings?.[c.key]) > 0)
      .sort((a, b) => Number(b.ratings[c.key]) - Number(a.ratings[c.key]) || byScore(a, b));
    if (!list.length) return null;
    const topValue = Number(list[0].ratings[c.key]);
    const best = list.find((g) => Number(g.ratings[c.key]) === topValue && !used.has(g.id)) || list[0];
    used.add(best.id);
    return { ...c, game: best, value: topValue };
  }).filter(Boolean);

  const withHours = done.filter((g) => g.hours > 0).sort((a, b) => b.hours - a.hours);
  const longest = withHours[0] || null;
  const shortest = withHours.length > 1 ? withHours[withHours.length - 1] : null;

  const count = (key) => {
    const m = new Map();
    for (const g of done) if (g[key]) m.set(g[key], (m.get(g[key]) || 0) + 1);
    return [...m.entries()].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'nb'));
  };
  const genres = count('genre');
  const platforms = count('platform');

  const months = Array.from({ length: 12 }, (_, i) => {
    const list = done.filter((g) => Number(g.completedDate.slice(5, 7)) === i + 1);
    return { month: i, n: list.length, hours: list.reduce((s, g) => s + (Number(g.hours) || 0), 0), games: list };
  });
  // Travleste måned: flest timer (eller flest spill når timer mangler).
  const byHours = months.some((m) => m.hours > 0);
  const busiest = months.reduce(
    (a, b) => (byHours ? b.hours > a.hours || (b.hours === a.hours && b.n > a.n) : b.n > a.n) ? b : a,
    months[0],
  );

  const trophies = done.reduce((s, g) => s + (g.trophiesTotal > 0 ? Math.min(g.trophiesEarned || 0, g.trophiesTotal) : 0), 0);

  return {
    year,
    done,
    count: done.length,
    hours,
    plats,
    avg,
    top,
    categories,
    longest,
    shortest,
    genres,
    platforms,
    months,
    busiest: busiest.n ? busiest : null,
    trophies,
    first: done[0] || null,
    last: done[done.length - 1] || null,
  };
}
