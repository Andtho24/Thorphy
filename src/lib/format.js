import { CRITERIA } from './constants';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const MONTHS = [
  'januar', 'februar', 'mars', 'april', 'mai', 'juni',
  'juli', 'august', 'september', 'oktober', 'november', 'desember',
];
export const MONTH_NAMES = MONTHS.map(cap);

/** '2024-10' → 'Oktober 2024' (short: 'Okt 2024') */
export function fmtMonth(ym, short = false) {
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m || m > 12) return '';
  const name = MONTHS[m - 1];
  return `${cap(short ? name.slice(0, 3) : name)} ${y}`;
}

export const fmtScore = (n) =>
  n == null || !Number.isFinite(n) ? '–' : n.toFixed(1).replace('.', ',');

export function fmtHours(h, short = false) {
  const n = Number(h) || 0;
  const v = Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
  if (short) return `${v} t`;
  return `${v} ${n === 1 ? 'time' : 'timer'}`;
}

export const fmtInt = (n) => Math.round(n).toLocaleString('nb-NO');

/**
 * Totalscore = gjennomsnittet av de fem kategoriene.
 * Når hver del går i 0,5-steg blir snittet alltid et helt tidels tall,
 * så én desimal er eksakt.
 */
export function totalScore(ratings) {
  if (!ratings) return null;
  let sum = 0;
  for (const c of CRITERIA) {
    const v = Number(ratings[c.key]);
    if (!Number.isFinite(v)) return null;
    sum += v;
  }
  return Math.round((sum / CRITERIA.length) * 10) / 10;
}

export const scoreOf = (g) => (g.status === 'completed' ? totalScore(g.ratings) : null);

export function scoreLabel(n) {
  if (n == null) return '';
  if (n >= 9.5) return 'Mesterverk';
  if (n >= 9) return 'Enestående';
  if (n >= 8) return 'Fremragende';
  if (n >= 7) return 'Veldig bra';
  if (n >= 6) return 'Bra';
  if (n >= 5) return 'Helt grei';
  return 'Skuffende';
}

/** Lokal måned i formatet 'ÅÅÅÅ-MM' */
export function thisMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Alltid en gyldig UUID (v4), også på sider uten https, der randomUUID mangler. Supabase-tabellen krever det. */
export const uid = () => {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

export const isUrl = (s) => /^https?:\/\//i.test(s || '');

/**
 * Trofé-status for et spill: { earned, total, pct } når antall er lagt inn,
 * ellers bare pct (fra Platinum eller eldre prosentverdi), eller null.
 */
export function trophyInfo(g) {
  const total = g.trophiesTotal || 0;
  if (total > 0) {
    const earned = Math.min(g.trophiesEarned || 0, total);
    return { earned, total, pct: Math.round((earned / total) * 100) };
  }
  if (g.platinum) return { earned: null, total: null, pct: 100 };
  if (g.status === 'playing' && g.progress > 0) return { earned: null, total: null, pct: g.progress };
  return null;
}

export const trophyShort = (t) => (t.total ? `${t.earned}/${t.total}` : `${t.pct} %`);
export const trophyLong = (t) => (t.total ? `${t.earned} av ${t.total} · ${t.pct} %` : `${t.pct} %`);

/** Relativ bildesti i eget repo, f.eks. «covers/ratchet.webp». */
export const isImagePath = (s) => /^(\.\/)?[\w\-./ %]+\.(png|jpe?g|webp|gif|avif)$/i.test(s || '') && !s.startsWith('/');

/** Neste i køen: spillet som er valgt, ellers det første planlagte. */
export function pickUpNext(games) {
  const chosen = games.find((g) => g.upNext && g.status !== 'playing' && g.status !== 'completed');
  if (chosen) return chosen;
  return (
    games
      .filter((g) => g.status === 'planned')
      .sort((a, b) => (a.plannedFor || '9999').localeCompare(b.plannedFor || '9999') || a.title.localeCompare(b.title, 'nb'))[0] ??
    null
  );
}
