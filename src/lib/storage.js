import { CRITERIA, STATUS_ORDER } from './constants';
import { uid } from './format';

/*
 * Lagring:
 *  - Spilldata (tekst/tall) → localStorage
 *  - Opplastede cover (1024×1024) → IndexedDB, fordi localStorage bare rommer ca. 5 MB.
 *    Spillet peker til bildet med cover: 'idb:<nøkkel>'.
 */
const GAMES_KEY = 'thorsno.spillogg.v1';
const UI_KEY = 'thorsno.spillogg.ui.v1';

const clamp = (v, min, max) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};
const half = (v) => {
  const n = clamp(v, 1, 10);
  return n == null ? null : Math.round(n * 2) / 2;
};
const ym = (v) => (typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : '');

/** Gjør et spill-objekt trygt og komplett (brukes ved lasting, lagring og import). */
export function normalizeGame(g) {
  if (!g || typeof g !== 'object') return null;
  const title = String(g.title ?? '').trim();
  if (!title) return null;
  const ratings = {};
  for (const c of CRITERIA) ratings[c.key] = half(g.ratings?.[c.key]) ?? 7.5;
  const year = clamp(g.releaseYear, 1970, 2100);
  const tTotal = clamp(g.trophiesTotal, 0, 9999);
  const tEarnedRaw = clamp(g.trophiesEarned, 0, 9999);
  const trophiesTotal = tTotal ? Math.round(tTotal) : null;
  const trophiesEarned = tEarnedRaw == null ? null : Math.round(trophiesTotal ? Math.min(tEarnedRaw, trophiesTotal) : tEarnedRaw);
  const now = Date.now();
  return {
    id: String(g.id || uid()),
    title,
    status: STATUS_ORDER.includes(g.status) ? g.status : 'backlog',
    platform: String(g.platform || 'PS5'),
    genre: String(g.genre || '').trim(),
    releaseYear: year == null ? null : Math.round(year),
    completedDate: ym(g.completedDate),
    plannedFor: ym(g.plannedFor),
    hours: Math.round((clamp(g.hours, 0, 99999) ?? 0) * 10) / 10,
    platinum: !!g.platinum,
    upNext: !!g.upNext && g.status !== 'playing' && g.status !== 'completed',
    trophiesEarned,
    trophiesTotal,
    progress: trophiesTotal
      ? Math.round(((trophiesEarned || 0) / trophiesTotal) * 100)
      : Math.round(clamp(g.progress, 0, 100) ?? 0),
    statusNote: String(g.statusNote || '').trim(),
    notes: String(g.notes || '').trim(),
    ratings,
    cover: typeof g.cover === 'string' ? g.cover.trim() : '',
    sample: !!g.sample,
    addedAt: clamp(g.addedAt, 0, 9e15) ?? now,
    updatedAt: clamp(g.updatedAt, 0, 9e15) ?? clamp(g.addedAt, 0, 9e15) ?? now,
  };
}

export function loadGames() {
  try {
    const raw = localStorage.getItem(GAMES_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const list = Array.isArray(data) ? data : data?.games;
    if (!Array.isArray(list)) return null;
    return list.map(normalizeGame).filter(Boolean);
  } catch {
    return null;
  }
}

export function saveGames(games) {
  try {
    localStorage.setItem(GAMES_KEY, JSON.stringify({ version: 1, games }));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalGames() {
  try {
    localStorage.removeItem(GAMES_KEY);
  } catch {
    /* ikke kritisk */
  }
}

export function loadUi() {
  try {
    return JSON.parse(localStorage.getItem(UI_KEY) || 'null');
  } catch {
    return null;
  }
}

export function saveUi(ui) {
  try {
    localStorage.setItem(UI_KEY, JSON.stringify(ui));
  } catch {
    /* ikke kritisk */
  }
}

/* ---------- IndexedDB for coverbilder ---------- */
const memCovers = new Map();
let dbPromise = null;

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open('thorsno-spillogg', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('covers');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (e) {
        reject(e);
      }
    });
  }
  return dbPromise;
}

function run(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction('covers', mode);
        const req = fn(tx.objectStore('covers'));
        tx.oncomplete = () => resolve(req?.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

export const peekCover = (key) => memCovers.get(key);

export async function getCover(key) {
  if (memCovers.has(key)) return memCovers.get(key);
  try {
    const v = await run('readonly', (s) => s.get(key));
    if (v) memCovers.set(key, v);
    return v ?? null;
  } catch {
    return null;
  }
}

export async function putCover(key, dataUrl) {
  await run('readwrite', (s) => s.put(dataUrl, key));
  memCovers.set(key, dataUrl);
}

export async function deleteCover(key) {
  memCovers.delete(key);
  try {
    await run('readwrite', (s) => s.delete(key));
  } catch {
    /* ignorer */
  }
}

/** Sletter IndexedDB-bilder som fantes i `prev`, men ikke lenger i `next`. */
export function cleanupCovers(prev, next) {
  const keep = new Set(next.map((g) => g.cover));
  for (const g of prev) {
    if (g.cover.startsWith('idb:') && !keep.has(g.cover)) deleteCover(g.cover.slice(4));
  }
}

/* ---------- Bildebehandling ---------- */

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl) {
  const [head, body] = dataUrl.split(',');
  const type = /data:([^;,]+)/.exec(head)?.[1] || 'application/octet-stream';
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

const canvasBlob = (canvas, type, q) => new Promise((resolve) => canvas.toBlob(resolve, type, q));

/** Leser en bildefil, beskjærer den til kvadrat fra midten og skalerer til maks 1024×1024. */
export function processImageFile(file, size = 1024) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) {
      reject(new Error('Filen er ikke et bilde.'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const side = Math.min(w, h);
        const out = Math.min(size, side);
        const canvas = document.createElement('canvas');
        canvas.width = out;
        canvas.height = out;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, out, out);
        let blob = await canvasBlob(canvas, 'image/webp', 0.9);
        if (!blob || blob.type !== 'image/webp') blob = await canvasBlob(canvas, 'image/jpeg', 0.9);
        if (!blob) throw new Error('Kunne ikke behandle bildet.');
        const dataUrl = await blobToDataUrl(blob);
        resolve({ blob, dataUrl, width: w, height: h, out });
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Kunne ikke lese bildet.'));
    };
    img.src = url;
  });
}

/* ---------- Backup ---------- */

async function coverToDataUrl(cover) {
  if (cover.startsWith('idb:')) return (await getCover(cover.slice(4))) || '';
  if (cover.startsWith('asset:')) {
    try {
      const res = await fetch(`/_blob/${cover.slice(6)}`);
      if (res.ok) return await blobToDataUrl(await res.blob());
    } catch {
      /* behold referansen */
    }
  }
  return cover;
}

/** JSON-backup med opplastede cover lagt inn som data-URL-er, så den kan flyttes. */
export async function exportBackup(games) {
  const out = [];
  for (const g of games) out.push({ ...g, cover: await coverToDataUrl(g.cover) });
  return JSON.stringify({ app: 'thorsno-spillogg', version: 1, games: out }, null, 2);
}

/**
 * Leser en backup. `storeImage(dataUrl, id)` lagrer et innebygd bilde og
 * returnerer ny cover-verdi (IndexedDB lokalt, assets i Claude).
 */
export async function importBackup(text, storeImage) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Teksten er ikke gyldig JSON.');
  }
  const list = Array.isArray(data) ? data : data?.games;
  if (!Array.isArray(list)) throw new Error('Fant ingen spill-liste i backupen.');
  const seen = new Set();
  const games = [];
  for (const raw of list) {
    const g = normalizeGame(raw);
    if (!g) continue;
    if (seen.has(g.id)) g.id = uid();
    seen.add(g.id);
    if (/^data:image\/(png|jpe?g|webp|gif)/.test(g.cover)) {
      try {
        g.cover = await storeImage(g.cover, g.id);
      } catch {
        g.cover = '';
      }
    } else if (g.cover.startsWith('idb:')) {
      g.cover = '';
    }
    games.push(g);
  }
  if (!games.length) throw new Error('Fant ingen gyldige spill i backupen.');
  return games;
}
