import { useMemo, useRef, useState } from 'react';
import { Check, Share2 } from 'lucide-react';

/* Felles byggeklosser for minispillene. */
export const LETTERS = ['A', 'B', 'C', 'D'];
export const pad = (n) => String(n).padStart(2, '0');
export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const todayLabel = () => new Date().toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });
export const dayIndex = () => {
  const d = new Date();
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 86400000);
};
export const reduceMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
export const isTyping = (el) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(el?.tagName);
export const readNum = (key) => {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
};
export const writeNum = (key, n) => {
  try {
    localStorage.setItem(key, String(n));
  } catch {
    /* ikke kritisk */
  }
};

export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(arr, rnd) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const take = (arr, start, n) => Array.from({ length: n }, (_, i) => arr[(start + i) % arr.length]);

/* ---------- Felles byggeklosser ---------- */
export function Chip({ icon: Icon, label, value, accent }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-1.5 ring-1 ring-inset ring-white/[0.08]">
      <Icon size={16} className={accent ? 'text-cyan-300' : 'text-slate-400'} />
      <span className="text-[13px] text-slate-400">{label}</span>
      <b key={value} className={`pop font-display text-lg leading-none tabular-nums ${accent ? 'text-cyan-300' : 'text-white'}`}>
        {value}
      </b>
    </span>
  );
}

export function ShareButton({ text, label = 'Del resultat' }) {
  const [state, setState] = useState('idle');
  const areaRef = useRef(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
      setTimeout(() => setState('idle'), 2200);
    } catch {
      setState('manual');
      setTimeout(() => areaRef.current?.select(), 30);
    }
  };
  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" onClick={copy} className="btn-primary h-12 px-5">
        {state === 'copied' ? <Check size={18} /> : <Share2 size={18} />}
        {state === 'copied' ? 'Kopiert – lim inn i chatten' : label}
      </button>
      {state === 'manual' && (
        <div className="w-full max-w-md">
          <label htmlFor="share-text" className="mb-1 block text-[13px] text-slate-400">
            Kopier teksten og lim den inn i chatten:
          </label>
          <textarea id="share-text" ref={areaRef} readOnly value={text} rows={4} className="field h-auto resize-none py-2 font-mono text-[13px]" />
        </div>
      )}
    </div>
  );
}

export function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => {
        const a = (i / 36) * Math.PI * 2 + Math.random() * 0.3;
        const d = 140 + Math.random() * 220;
        return { dx: Math.cos(a) * d, dy: Math.sin(a) * d - 40, r: Math.random() * 720 - 360, c: ['#22d3ee', '#a5f3fc', '#ffffff', '#67e8f9'][i % 4], delay: Math.random() * 0.15 };
      }),
    [],
  );
  if (reduceMotion()) return null;
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {bits.map((b, i) => (
        <span key={i} className="confetti" style={{ '--dx': `${b.dx}px`, '--dy': `${b.dy}px`, '--r': `${b.r}deg`, background: b.c, animationDelay: `${b.delay}s` }} />
      ))}
    </div>
  );
}

export function Panel({ children, className = '' }) {
  return (
    <div
      className={`relative overflow-hidden rounded-3xl bg-gradient-to-b from-ink-800 to-ink-850 p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,.9)] ring-1 ring-inset ring-white/[0.08] sm:p-8 ${className}`}
    >
      {children}
    </div>
  );
}


/** Tekst ved milepæler i en rekke: 5, 10, 15, 20 og så hver femte. */
export function milestoneText(n) {
  if (n < 5 || n % 5) return null;
  if (n === 5) return '5 på rad!';
  if (n === 10) return '10 på rad – brennhet!';
  if (n === 15) return '15 på rad – legendarisk!';
  if (n === 20) return '20 på rad – tidsherre!';
  return `${n} på rad!`;
}

/** Kort feiringsmelding som spretter frem (milepæl, nytt nivå, ny rekord). */
export function Toast({ toast, inside = false }) {
  if (!toast) return null;
  return (
    <span key={toast.id} className={`ms-toast ${inside ? 'ms-toast-in' : ''}`} role="status">
      <span className="block font-display text-lg font-extrabold text-white sm:text-xl">{toast.text}</span>
      {toast.sub && <span className="block text-[13px] font-semibold text-cyan-200">{toast.sub}</span>}
    </span>
  );
}
