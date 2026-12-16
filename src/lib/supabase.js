import { createClient } from '@supabase/supabase-js';
import { normalizeGame, normalizePoolItem, POOL_HIDDEN } from './storage';
import { uid } from './format';

/*
 * Supabase-modus (egen hosting). Skrus på når siden finner en Supabase-adresse og anon-nøkkel:
 *  - VITE_SUPABASE_URL og VITE_SUPABASE_ANON_KEY ved bygging (f.eks. i Vercel), eller
 *  - public/supabase-config.json: { "url": "...", "anonKey": "..." }
 * Anon-nøkkelen er laget for å ligge i nettleseren; sikkerheten styres av reglene i supabase/oppsett.sql.
 */

let client = null;

export async function loadSupabaseConfig() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (url && anonKey) return { url, anonKey };
  try {
    const res = await fetch('supabase-config.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const c = await res.json();
    return c?.url && c?.anonKey ? { url: String(c.url).trim(), anonKey: String(c.anonKey).trim() } : null;
  } catch {
    return null;
  }
}

export function getSupabase(cfg) {
  if (!client) client = createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}

/* ---------- Tabellrad ⇄ spill ---------- */
const nul = (v) => (v === '' || v === undefined ? null : v);

export const gameToRow = (g) => ({
  id: g.id,
  title: g.title,
  status: g.status,
  platform: g.platform,
  genre: nul(g.genre),
  release_year: g.releaseYear,
  completed_date: nul(g.completedDate),
  planned_for: nul(g.plannedFor),
  hours: g.hours,
  platinum: g.platinum,
  trophies_earned: g.trophiesEarned,
  trophies_total: g.trophiesTotal,
  progress: g.progress,
  status_note: nul(g.statusNote),
  notes: nul(g.notes),
  ratings: g.ratings,
  cover: nul(g.cover),
  up_next: g.upNext,
  added_at: g.addedAt,
  updated_at: g.updatedAt,
});

export const rowToGame = (r) =>
  normalizeGame({
    id: r.id,
    title: r.title,
    status: r.status,
    platform: r.platform,
    genre: r.genre,
    releaseYear: r.release_year,
    completedDate: r.completed_date,
    plannedFor: r.planned_for,
    hours: r.hours,
    platinum: r.platinum,
    trophiesEarned: r.trophies_earned,
    trophiesTotal: r.trophies_total,
    progress: r.progress,
    statusNote: r.status_note,
    notes: r.notes,
    ratings: r.ratings,
    cover: r.cover,
    upNext: r.up_next,
    addedAt: r.added_at,
    updatedAt: r.updated_at,
  });

export const poolToRow = (p) => ({ id: p.id, title: p.title, release_year: p.year, cover_url: p.hidden ? POOL_HIDDEN : nul(p.cover) });
export const rowToPool = (r) => normalizePoolItem({ id: r.id, title: r.title, year: r.release_year, cover: r.cover_url });

/* ---------- Lesing og skriving ---------- */
export async function fetchAll(sb) {
  const [g, p] = await Promise.all([sb.from('games').select('*'), sb.from('higher_lower_games').select('*')]);
  if (g.error) throw g.error;
  return {
    games: (g.data || []).map(rowToGame).filter(Boolean),
    pool: p.error ? [] : (p.data || []).map(rowToPool).filter(Boolean),
    poolError: p.error || null,
  };
}

/** Skriver bare det som er endret: nye og endrede rader upsertes, fjernede slettes. */
export async function syncTable(sb, table, prev, next, toRow) {
  const before = new Map(prev.map((x) => [x.id, JSON.stringify(x)]));
  const keep = new Set(next.map((x) => x.id));
  const upserts = next.filter((x) => before.get(x.id) !== JSON.stringify(x)).map(toRow);
  const deletes = prev.filter((x) => !keep.has(x.id)).map((x) => x.id);
  if (upserts.length) {
    const { error } = await sb.from(table).upsert(upserts);
    if (error) throw error;
  }
  if (deletes.length) {
    const { error } = await sb.from(table).delete().in('id', deletes);
    if (error) throw error;
  }
}

/* ---------- Bilder i Storage (bøtta «covers») ---------- */
export async function uploadImage(sb, blob, folder) {
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
  const path = `${folder}/${uid()}.${ext}`;
  const { error } = await sb.storage.from('covers').upload(path, blob, { contentType: blob.type || 'image/webp', cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return sb.storage.from('covers').getPublicUrl(path).data.publicUrl;
}

export async function removeImage(sb, url) {
  const m = /\/storage\/v1\/object\/public\/covers\/(.+)$/.exec(url || '');
  if (!m) return;
  try {
    await sb.storage.from('covers').remove([decodeURIComponent(m[1])]);
  } catch {
    /* ikke kritisk */
  }
}

/* ---------- Innlogging ---------- */
export async function checkAdmin(sb) {
  const { data, error } = await sb.rpc('is_admin');
  return !error && data === true;
}

export function supabaseErrorMessage(e) {
  const msg = String(e?.message || '');
  if (/row-level security|permission denied|not authorized|JWT/i.test(msg)) return 'Du har ikke tilgang til å lagre. Er du logget inn som admin?';
  if (/relation .* does not exist|Could not find the table/i.test(msg)) return 'Fant ikke tabellen i Supabase. Har du kjørt supabase/oppsett.sql?';
  if (/Bucket not found/i.test(msg)) return 'Fant ikke bildebøtta «covers». Har du kjørt supabase/oppsett.sql?';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Fikk ikke kontakt med Supabase. Sjekk nettet og prøv igjen.';
  return msg ? `Supabase: ${msg}` : 'Kunne ikke lagre i Supabase. Prøv igjen.';
}
