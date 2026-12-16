/*
 * Henter en fargerik hovedfarge fra et coverbilde, til glød og aksenter.
 * Bildet tegnes lite på et canvas, pikslene sorteres i fargetoner, og den
 * tonen som har mest farge (metning × lysstyrke) vinner. Fargen justeres så
 * den lyser godt mot den mørke bakgrunnen. Grå eller nesten svart-hvite cover
 * gir null, og da brukes vanlig cyan.
 *
 * Svaret er "r g b" (til rgb(var(--cover) / 0.4)).
 */

export const CYAN = '34 211 238';
const cache = new Map();

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}

/** Velger fargen ut fra pikseldata (RGBA). Eksportert for testing. */
export function pickColor(data) {
  const BINS = 24;
  const weight = new Float64Array(BINS);
  const sums = Array.from({ length: BINS }, () => [0, 0, 0]);
  let vivid = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    count++;
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    // Mest vekt til mettede farger med middels lysstyrke; nesten svart og nesten hvitt teller lite.
    const w = s * s * (1 - Math.abs(l - 0.5) * 1.8);
    if (w <= 0.02) continue;
    const bin = Math.floor(h / (360 / BINS)) % BINS;
    weight[bin] += w;
    sums[bin][0] += data[i] * w;
    sums[bin][1] += data[i + 1] * w;
    sums[bin][2] += data[i + 2] * w;
    vivid += w;
  }
  if (!count || vivid / count < 0.03) return null;
  // Naboer i fargesirkelen teller med, så en farge som ligger på grensen mellom to toner ikke deles.
  let best = 0;
  let bestScore = -1;
  for (let b = 0; b < BINS; b++) {
    const score = weight[b] + 0.5 * (weight[(b + 1) % BINS] + weight[(b + BINS - 1) % BINS]);
    if (score > bestScore) {
      bestScore = score;
      best = b;
    }
  }
  const w = weight[best];
  const [h, s, l] = rgbToHsl(sums[best][0] / w, sums[best][1] / w, sums[best][2] / w);
  const rgb = hslToRgb(h, Math.min(0.92, Math.max(0.55, s)), Math.min(0.66, Math.max(0.56, l)));
  return rgb.join(' ');
}

/** Promise med fargen til en bildekilde, eller null. Resultatet huskes. */
export function colorFromSrc(src) {
  if (!src || typeof document === 'undefined') return Promise.resolve(null);
  if (cache.has(src)) return cache.get(src);
  const p = new Promise((resolve) => {
    const img = new Image();
    // Bilder fra andre nettsteder (f.eks. Supabase) må hentes med CORS, ellers kan ikke pikslene leses.
    if (/^https?:/i.test(src) && !src.startsWith(window.location.origin)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, size, size);
        resolve(pickColor(ctx.getImageData(0, 0, size, size).data));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
  cache.set(src, p);
  return p;
}

/** Fargen som allerede er funnet for en kilde (synkront), ellers undefined. */
const known = new Map();
export const knownColor = (src) => known.get(src);
export function rememberColor(src, color) {
  known.set(src, color);
}
