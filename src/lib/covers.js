import { peekCover } from './storage';

/*
 * Genererte 1024×1024 SVG-landskap brukes som cover for eksempelspillene
 * og som reserve når et spill ikke har eget bilde. Vektor = alltid skarpt.
 *
 * cover-verdier:
 *   ''            → automatisk landskap basert på tittelen
 *   'gen:<navn>'  → et bestemt landskap fra ART
 *   'idb:<nøkkel>'→ opplastet bilde i IndexedDB (lokal modus)
 *   'asset:<id>'  → opplastet bilde i artifactens bildelagring (/_blob/<id>)
 *   'https://…' / 'data:…' → bilde-URL
 */

const S = 1024;
const cache = new Map();
const f = (n) => Math.round(n);

export function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ART = {
  yotei: {
    motif: 'mountains', peak: true, peakColor: '#7a2c30', snow: '#f6e2d3',
    sky: ['#2a0f16', '#e0703f'], sun: '#ffd9a8', sunPos: [0.5, 0.33], sunR: 170,
    layers: ['#8e3a35', '#5a1f26', '#34121a', '#18080c'],
  },
  ragnarok: {
    motif: 'mountains', aurora: '#5ef2d2', edge: '#e8f4ff', stars: 110,
    sky: ['#050d18', '#2c5676'], sun: '#e6f2fa', sunPos: [0.74, 0.2], sunR: 40,
    layers: ['#5d84a3', '#38597a', '#1f3a55', '#0a1624'],
  },
  cyberpunk: {
    motif: 'city', stars: 40, windows: ['#ffe15a', '#4fe3ff', '#ff4f8b'],
    sky: ['#04070d', '#123f52'], sun: '#ff4f8b', sunPos: [0.3, 0.3], sunR: 120,
    layers: ['#15364a', '#0b2232', '#040d14'],
  },
  alanwake: {
    motif: 'forest', stars: 70, lamp: '#ffe7a3', lampPos: [0.3, 0.86],
    sky: ['#030507', '#1b2b30'], sun: '#dfe8ea', sunPos: [0.7, 0.2], sunR: 52,
    layers: ['#1b2d31', '#0f1d20', '#050b0c'],
  },
  clair: {
    motif: 'sea', monolith: '#120d18', stars: 25,
    sky: ['#1a1426', '#e7b06f'], sun: '#fff1d1', sunPos: [0.42, 0.52], sunR: 92,
    sea: ['#5b4660', '#140f1d'], layers: ['#2b2236', '#3a2e47', '#211a2c'],
  },
  mafia: {
    motif: 'hills', sky: ['#2b1a12', '#e39b58'], sun: '#ffe2b4', sunPos: [0.66, 0.38], sunR: 110,
    layers: ['#a47d48', '#765832', '#4d391f', '#2a1e10'],
  },
  stranding: {
    motif: 'mountains', fog: 0.18, sky: ['#28333c', '#aebcc1'], sun: '#f2f5f4',
    sunPos: [0.62, 0.28], sunR: 34, layers: ['#8799a3', '#63767f', '#435560', '#222d33'],
  },
  kcd: {
    motif: 'forest', sky: ['#3d5a44', '#ead79f'], sun: '#fff4cf', sunPos: [0.24, 0.3], sunR: 84,
    layers: ['#647f54', '#3b5737', '#1d321f'],
  },
  indiana: {
    motif: 'hills', sky: ['#45210d', '#f3a64f'], sun: '#ffe6ad', sunPos: [0.6, 0.42], sunR: 135,
    layers: ['#d58a47', '#ab5c29', '#7d3d19', '#4a210c'],
  },
  silenthill: {
    motif: 'forest', fog: 0.38, sky: ['#5a5b57', '#bebdb4'], sun: '#ecebe4', sunR: 0,
    layers: ['#8f8f88', '#64645e', '#3a3a36'],
  },
  /* Reserve-paletter for spill uten eget bilde */
  dusk: {
    motif: 'mountains', sky: ['#0f1a2a', '#3e8a9a'], sun: '#d9fbff', sunPos: [0.3, 0.32], sunR: 70,
    stars: 50, layers: ['#3b7484', '#24525f', '#143540', '#081a20'],
  },
  harbor: {
    motif: 'sea', sky: ['#081520', '#2f7f8f'], sun: '#cffafe', sunPos: [0.62, 0.48], sunR: 70,
    stars: 60, sea: ['#1d5563', '#061018'], layers: ['#103340', '#164452', '#0b2630'],
  },
  pinewood: {
    motif: 'forest', sky: ['#0b1418', '#3b6b6f'], sun: '#e6fffb', sunPos: [0.7, 0.26], sunR: 60,
    stars: 50, layers: ['#2b5156', '#173236', '#08171a'],
  },
  neon: {
    motif: 'city', stars: 30, windows: ['#67e8f9', '#e0f2fe', '#22d3ee'],
    sky: ['#03080d', '#0e3442'], sun: '#a5f3fc', sunPos: [0.7, 0.28], sunR: 80,
    layers: ['#103042', '#0a1f2c', '#030b11'],
  },
  ember: {
    motif: 'hills', sky: ['#1a0d10', '#c4573a'], sun: '#ffd5a8', sunPos: [0.4, 0.4], sunR: 100,
    layers: ['#8a3b2c', '#5f2620', '#3a1615', '#1c0a0b'],
  },
  glacier: {
    motif: 'mountains', edge: '#ffffff', stars: 80, sky: ['#071221', '#4f7ea8'], sun: '#eef6ff',
    sunPos: [0.5, 0.24], sunR: 46, layers: ['#7c9fc0', '#4d7092', '#2a4864', '#0f2134'],
  },
};
const AUTO = ['dusk', 'harbor', 'pinewood', 'neon', 'ember', 'glacier'];

/* ---------- Byggeklosser ---------- */

function stars(p, r) {
  let s = '';
  for (let i = 0; i < (p.stars || 0); i++) {
    s += `<circle cx="${f(r() * S)}" cy="${f(r() * S * 0.55)}" r="${(0.8 + r() * 1.8).toFixed(1)}" fill="#fff" opacity="${(0.25 + r() * 0.6).toFixed(2)}"/>`;
  }
  return s;
}

function sun(p) {
  if (!p.sunR) return '';
  const cx = f(p.sunPos[0] * S);
  const cy = f(p.sunPos[1] * S);
  return `<circle cx="${cx}" cy="${cy}" r="${f(p.sunR * 3)}" fill="url(#glow)"/><circle cx="${cx}" cy="${cy}" r="${p.sunR}" fill="${p.sun}"/>`;
}

function aurora(r) {
  let s = '';
  for (let i = 0; i < 3; i++) {
    const y = 110 + i * 70 + r() * 40;
    const d = `M-60 ${f(y + 120)}C250 ${f(y - 80 + r() * 60)} 600 ${f(y + 180)} 1100 ${f(y - 20)}L1100 ${f(y + 40)}C600 ${f(y + 240)} 250 ${f(y - 10)} -60 ${f(y + 190)}Z`;
    s += `<path d="${d}" fill="url(#aur)" opacity="${(0.16 + i * 0.07).toFixed(2)}"/>`;
  }
  return s;
}

const mistRect = (y) =>
  `<rect x="0" y="${f(y)}" width="${S}" height="${f(S - y)}" fill="url(#mist)"/>`;

function ridgePath(r, base, amp, step) {
  let x = -40;
  let up = r() > 0.5;
  let d = `M-40 ${S + 40}L-40 ${f(base - amp * 0.3)}`;
  while (x < S + 40) {
    x += step * (0.55 + r() * 0.9);
    const y = up ? base - amp * (0.55 + r() * 0.45) : base - amp * r() * 0.3;
    d += `L${f(x)} ${f(y)}`;
    up = !up;
  }
  return `${d}L${S + 40} ${S + 40}Z`;
}

function peak(p) {
  const cx = 512;
  const top = 300;
  const bw = 560;
  const cone = `M${cx - bw} ${S}L${cx - 70} ${top + 14}Q${cx} ${top - 8} ${cx + 70} ${top + 14}L${cx + bw} ${S}Z`;
  const cap = `M${cx - 170} ${top + 150}L${cx - 70} ${top + 14}Q${cx} ${top - 8} ${cx + 70} ${top + 14}L${cx + 180} ${top + 160}L${cx + 120} ${top + 135}L${cx + 85} ${top + 178}L${cx + 40} ${top + 128}L${cx} ${top + 188}L${cx - 45} ${top + 132}L${cx - 92} ${top + 172}L${cx - 125} ${top + 138}Z`;
  return `<defs><clipPath id="pk"><path d="${cone}"/></clipPath></defs><path d="${cone}" fill="${p.peakColor}"/><g clip-path="url(#pk)"><path d="${cap}" fill="${p.snow}"/><path d="M${cx} ${top - 10}L${cx + bw + 60} ${S}L${cx + 110} ${S}Z" fill="#000" opacity=".24"/></g>`;
}

/* ---------- Motiver ---------- */

function mountains(p, r) {
  const L = p.layers;
  const n = L.length;
  let s = stars(p, r) + sun(p) + (p.aurora ? aurora(r) : '');
  if (p.peak) s += peak(p);
  const b0 = p.peak ? 720 : 470;
  const span = p.peak ? 300 : 470;
  L.forEach((c, i) => {
    const base = b0 + (i * span) / n;
    const amp = (p.peak ? 100 : 230) * (1 - i * 0.12);
    const edge = p.edge && i < 2 ? ` stroke="${p.edge}" stroke-width="2.5" stroke-opacity=".35"` : '';
    s += `<path d="${ridgePath(r, base, amp, 150 - i * 12)}" fill="${c}"${edge}/>`;
    if (i < n - 1) s += mistRect(base - amp * 0.4);
  });
  return s;
}

function city(p, r) {
  const L = p.layers;
  const n = L.length;
  let s = stars(p, r) + sun(p);
  L.forEach((c, i) => {
    const near = i === n - 1;
    const hMin = [400, 270, 150][i] ?? 150;
    const hVar = [300, 260, 220][i] ?? 200;
    let x = -30;
    let d = '';
    let win = '';
    while (x < S + 30) {
      const w = 46 + r() * (near ? 120 : 80);
      const h = hMin + r() * hVar;
      const y = S - h;
      d += `M${f(x)} ${S}V${f(y)}H${f(x + w)}V${S}Z`;
      if (!near && r() < 0.25) d += `M${f(x + w / 2 - 2)} ${f(y)}V${f(y - 40 - r() * 60)}h4V${f(y)}Z`;
      if (i >= n - 2 && p.windows) {
        const prob = near ? 0.2 : 0.09;
        for (let wy = y + 18; wy < S - 20; wy += 22) {
          for (let wx = x + 10; wx < x + w - 12; wx += 16) {
            if (r() < prob) {
              win += `<rect x="${f(wx)}" y="${f(wy)}" width="7" height="10" fill="${p.windows[Math.floor(r() * p.windows.length)]}" opacity="${near ? 0.9 : 0.5}"/>`;
            }
          }
        }
      }
      x += w + r() * 6;
    }
    s += `<path d="${d}" fill="${c}"/>${win}`;
    if (!near) s += mistRect(S - hMin - hVar * 0.25);
  });
  return s;
}

function pine(x, y, h, w) {
  const t = (top, bot, half) => `M${f(x)} ${f(top)}L${f(x + half)} ${f(bot)}L${f(x - half)} ${f(bot)}Z`;
  return t(y - h, y - h * 0.5, w * 0.3) + t(y - h * 0.8, y - h * 0.22, w * 0.42) + t(y - h * 0.58, y, w * 0.5);
}

function forest(p, r) {
  const L = p.layers;
  const n = L.length;
  let s = stars(p, r) + sun(p);
  L.forEach((c, i) => {
    const base = 640 + (i * 300) / n + (i === n - 1 ? 60 : 0);
    const h0 = 150 + i * 120;
    let d = `M0 ${f(base)}H${S}V${S}H0Z`;
    let x = -40;
    while (x < S + 40) {
      const h = h0 * (0.65 + r() * 0.6);
      d += pine(x, base + 6, h, h * 0.45);
      x += h * 0.45 * (0.3 + r() * 0.5);
    }
    s += `<path d="${d}" fill="${c}"/>`;
    if (i < n - 1) s += mistRect(base - h0 * 0.5);
  });
  if (p.lamp) {
    const lx = f(p.lampPos[0] * S);
    const ly = f(p.lampPos[1] * S);
    s += `<circle cx="${lx}" cy="${ly}" r="280" fill="url(#lamp)"/><circle cx="${lx}" cy="${ly}" r="9" fill="${p.lamp}"/>`;
  }
  return s;
}

function hillPath(r, base, amp, segs, overshoot = 60) {
  const pts = [];
  for (let k = 0; k <= segs; k++) pts.push([-overshoot + (k * (S + overshoot * 2)) / segs, base - r() * amp]);
  let d = `M${-overshoot} ${S}L${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let k = 0; k < segs; k++) {
    const [x0, y0] = pts[k];
    const [x1, y1] = pts[k + 1];
    const cx = (x0 + x1) / 2;
    d += `C${f(cx)} ${f(y0)} ${f(cx)} ${f(y1)} ${f(x1)} ${f(y1)}`;
  }
  return `${d}L${S + overshoot} ${S}Z`;
}

function hills(p, r) {
  const L = p.layers;
  const n = L.length;
  let s = stars(p, r) + sun(p);
  L.forEach((c, i) => {
    const base = 610 + (i * 380) / n;
    const amp = 130 - i * 15;
    s += `<path d="${hillPath(r, base, amp, 3 + Math.floor(r() * 2))}" fill="${c}"/>`;
    if (i < n - 1) s += mistRect(base - amp * 0.3);
  });
  return s;
}

function sea(p, r) {
  const hz = 610;
  let s = stars(p, r) + sun(p);
  s += `<rect y="${hz}" width="${S}" height="${S - hz}" fill="url(#sea)"/>`;
  if (p.sunR) {
    const cx = p.sunPos[0] * S;
    for (let y = hz + 10; y < S - 40; y += 15) {
      const k = (y - hz) / (S - hz);
      const w = (50 + r() * 140) * (1 - k * 0.4);
      s += `<rect x="${f(cx - w / 2)}" y="${f(y)}" width="${f(w)}" height="3" rx="1.5" fill="${p.sun}" opacity="${(0.55 - k * 0.45).toFixed(2)}"/>`;
    }
  }
  const [island, wave1, wave2] = p.layers;
  s += `<path d="M-20 ${hz}L50 ${hz - 60}L120 ${hz - 34}L210 ${hz - 104}L300 ${hz - 28}L370 ${hz}Z" fill="${island}"/>`;
  if (p.monolith) {
    const mx = 720;
    s += `<path d="M${mx} ${hz}L${mx + 8} ${hz - 380}L${mx + 46} ${hz - 394}L${mx + 54} ${hz}Z" fill="${p.monolith}"/>`;
    s += `<path d="M${mx + 8} ${hz - 380}L${mx + 46} ${hz - 394}L${mx + 47} ${hz - 360}Z" fill="${p.sun}" opacity=".4"/>`;
  }
  s += `<path d="${hillPath(r, 870, 40, 4)}" fill="${wave1}" opacity=".85"/>`;
  s += `<path d="${hillPath(r, 970, 50, 3)}" fill="${wave2}"/>`;
  return s;
}

const MOTIFS = { mountains, city, forest, hills, sea };

function defs(p) {
  const mist = p.mist || p.sky[1];
  return `<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[0]}"/><stop offset="1" stop-color="${p.sky[1]}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="${p.sun}" stop-opacity=".5"/><stop offset=".4" stop-color="${p.sun}" stop-opacity=".14"/><stop offset="1" stop-color="${p.sun}" stop-opacity="0"/></radialGradient>
<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mist}" stop-opacity="0"/><stop offset="1" stop-color="${mist}" stop-opacity=".42"/></linearGradient>
<radialGradient id="vig" cx=".5" cy=".42" r=".78"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
${p.aurora ? `<linearGradient id="aur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${p.aurora}" stop-opacity="0"/><stop offset=".5" stop-color="${p.aurora}"/><stop offset="1" stop-color="${p.aurora}" stop-opacity="0"/></linearGradient>` : ''}
${p.lamp ? `<radialGradient id="lamp"><stop offset="0" stop-color="${p.lamp}" stop-opacity=".55"/><stop offset=".35" stop-color="${p.lamp}" stop-opacity=".14"/><stop offset="1" stop-color="${p.lamp}" stop-opacity="0"/></radialGradient>` : ''}
${p.sea ? `<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sea[0]}"/><stop offset="1" stop-color="${p.sea[1]}"/></linearGradient>` : ''}
</defs>`;
}

export function genCover(preset, seed = preset) {
  const key = `${preset}|${seed}`;
  if (cache.has(key)) return cache.get(key);
  const p = ART[preset] ?? ART.dusk;
  const r = rng(hashStr(seed));
  const body = MOTIFS[p.motif](p, r);
  const fog = p.fog ? `<rect width="${S}" height="${S}" fill="${p.sky[1]}" opacity="${p.fog}"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">${defs(p)}<rect width="${S}" height="${S}" fill="url(#sky)"/>${body}${fog}<rect width="${S}" height="${S}" fill="url(#vig)"/></svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(key, url);
  return url;
}

export function autoCover(title) {
  const t = title || 'spill';
  return genCover(AUTO[hashStr(t) % AUTO.length], t);
}

/** Returnerer bildekilden med en gang, eller null hvis den må hentes fra IndexedDB. */
export function coverSrcSync(cover, title) {
  if (!cover) return autoCover(title);
  if (cover.startsWith('gen:')) return genCover(cover.slice(4));
  if (cover.startsWith('idb:')) return peekCover(cover.slice(4)) ?? null;
  if (cover.startsWith('asset:')) {
    const id = cover.slice(6);
    return /^[A-Za-z0-9_-]+$/.test(id) ? `/_blob/${id}` : autoCover(title);
  }
  if (/^(https:\/\/|http:\/\/|data:image\/|blob:)/i.test(cover)) return cover;
  if (/^(\.\/)?[\w\-./ %]+\.(png|jpe?g|webp|gif|avif)$/i.test(cover) && !cover.startsWith('/')) return cover;
  return autoCover(title);
}
