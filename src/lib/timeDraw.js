/*
 * Trekking av spill til Tidsmaskinen og Tidslinja.
 * Nivåene i Tidsmaskinen: årsforskjellen mellom de to spillene krymper jo lengre rekka blir.
 */
export const LEVELS = [
  { from: 0, name: 'Lett', min: 6, max: 99 },
  { from: 3, name: 'Middels', min: 3, max: 10 },
  { from: 6, name: 'Vanskelig', min: 1, max: 5 },
  { from: 10, name: 'Ekspert', min: 1, max: 2 },
];
export const levelFor = (streak) => LEVELS.reduce((cur, l) => (streak >= l.from ? l : cur), LEVELS[0]);

/** Tilfeldig spill, helst med cover (tre av fire ganger når det finnes). */
export function pickCover(arr, rand = Math.random) {
  const withCover = arr.filter((r) => r.cover);
  const from = withCover.length >= 2 && rand() < 0.75 ? withCover : arr;
  return from[Math.floor(rand() * from.length)] ?? null;
}

/** Neste spill mot «a»: aldri samme år, og med årsforskjell etter nivået. Vides ut steg for steg hvis poolen ikke har noe som passer. */
export function drawFor(list, a, recent, streak, rand = Math.random) {
  const lvl = levelFor(streak);
  const base = list.filter((r) => r.id !== a.id && r.year !== a.year);
  if (!base.length) return pickCover(list.filter((r) => r.id !== a.id), rand);
  const fresh = base.filter((r) => !recent.includes(r.id));
  const from = fresh.length ? fresh : base;
  for (const widen of [0, 2, 5]) {
    const fit = from.filter((r) => {
      const gap = Math.abs(r.year - a.year);
      return gap >= Math.max(1, lvl.min - widen) && gap <= lvl.max + widen;
    });
    if (fit.length) return pickCover(fit, rand);
  }
  return pickCover(from, rand);
}
