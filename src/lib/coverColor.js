/*
 * Henter fargene fra et coverbilde, til glød, nordlys og aksenter.
 * Bildet tegnes lite på et canvas, pikslene sorteres i fargetoner, og tonen med
 * mest farge (metning × lysstyrke) blir hovedfargen. Aksenten er den nest
 * sterkeste tonen et stykke unna, eller en nabotone. Den mørke grunnfargen er
 * hovedtonen nesten helt nedtonet.
 *
 * Grå og nesten svarte cover gir en dempet palett («mono») i coverets egen tone,
 * så et mørkt spill gjør siden mørk. Kan ikke bildet leses, blir det null, og
 * da brukes cyan.
 *
 * Fargene er "r g b" (til rgb(var(--cover) / 0.4)).
 */

export const CYAN = '34 211 238';
export const CYAN_PALETTE = { main: CYAN, accent: '56 189 248', deep: '8 47 61', mono: false };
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
  h = ((h % 360) + 360) % 360;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255)).join(' ');
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const hueDist = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/** Paletten ut fra pikseldata (RGBA). Eksportert for testing. */
export function pickPalette(data) {
  const BINS = 24;
  const weight = new Float64Array(BINS);
  const sums = Array.from({ length: BINS }, () => [0, 0, 0]);
  let vivid = 0;
  let count = 0;
  const avg = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    count++;
    avg[0] += data[i];
    avg[1] += data[i + 1];
    avg[2] += data[i + 2];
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
  if (!count) return null;

  // Grått eller nesten svart: dempet palett i coverets egen tone.
  if (vivid / count < 0.03) {
    const [h, s] = rgbToHsl(avg[0] / count, avg[1] / count, avg[2] / count);
    const sat = clamp(s + 0.04, 0.06, 0.2);
    return { main: hslToRgb(h, sat, 0.68), accent: hslToRgb(h + 25, sat * 0.8, 0.76), deep: hslToRgb(h, sat, 0.1), mono: true };
  }

  // Naboer i fargesirkelen teller med, så en farge på grensen mellom to toner ikke deles.
  const score = (b) => weight[b] + 0.5 * (weight[(b + 1) % BINS] + weight[(b + BINS - 1) % BINS]);
  let best = 0;
  for (let b = 1; b < BINS; b++) if (score(b) > score(best)) best = b;
  const tone = (b) => {
    const w = weight[b];
    return rgbToHsl(sums[b][0] / w, sums[b][1] / w, sums[b][2] / w);
  };
  const [h, s] = tone(best);
  const main = hslToRgb(h, clamp(s, 0.55, 0.92), clamp(rgbToHsl(...[0, 1, 2].map((k) => sums[best][k] / weight[best]))[2], 0.56, 0.66));

  // Aksent: nest sterkeste tone i en annen fargetone og med nok vekt, ellers en nabotone.
  let second = -1;
  for (let b = 0; b < BINS; b++) {
    if (!weight[b] || hueDist(b * 15, best * 15) < 15) continue;
    if (second < 0 || score(b) > score(second)) second = b;
  }
  let accent;
  const t2 = second >= 0 && score(second) >= score(best) * 0.18 ? tone(second) : null;
  // Nesten samme tone som hovedfargen gir et flatt nordlys, så da brukes en nabotone.
  if (t2 && hueDist(t2[0], h) >= 10) {
    accent = hslToRgb(t2[0], clamp(t2[1], 0.5, 0.9), clamp(t2[2], 0.58, 0.7));
  } else {
    // Gule og oransje toner får en varmere nabo (mot rødt), resten går videre rundt fargesirkelen.
    const shift = h >= 20 && h <= 100 ? -30 : 32;
    accent = hslToRgb(h + shift, clamp(s, 0.5, 0.85), 0.64);
  }
  const deep = hslToRgb(h, clamp(s, 0.35, 0.6), 0.13);
  return { main, accent, deep, mono: false };
}

/** Bare hovedfargen (eller null). */
export const pickColor = (data) => pickPalette(data)?.main ?? null;

/** Promise med paletten til en bildekilde, eller null. Resultatet huskes. */
export function paletteFromSrc(src) {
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
        resolve(pickPalette(ctx.getImageData(0, 0, size, size).data));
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

/** Hovedfargen til en bildekilde, eller null. */
export const colorFromSrc = (src) => paletteFromSrc(src).then((p) => p?.main ?? null);

/** Paletter som allerede er funnet (synkront), ellers undefined. */
const known = new Map();
export const knownPalette = (src) => known.get(src);
export function rememberPalette(src, palette) {
  known.set(src, palette);
}
