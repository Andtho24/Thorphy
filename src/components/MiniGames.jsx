import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Brain,
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheck,
  CircleX,
  Eye,
  Flame,
  ListOrdered,
  RotateCcw,
  Settings2,
  Share2,
  Shuffle,
  Trophy,
  X,
} from 'lucide-react';
import Cover from './Cover';
import { BLIND_SETS, NORSK, QUIZ, RELEASES } from '../lib/minigames';
import { buildHLPool } from '../lib/pool';
import { hashStr } from '../lib/covers';

const LETTERS = ['A', 'B', 'C', 'D'];
const pad = (n) => String(n).padStart(2, '0');
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const todayLabel = () => new Date().toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });
const dayIndex = () => {
  const d = new Date();
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 86400000);
};
const reduceMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const isTyping = (el) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(el?.tagName);
const readNum = (key) => {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
};
const writeNum = (key, n) => {
  try {
    localStorage.setItem(key, String(n));
  } catch {
    /* ikke kritisk */
  }
};

function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rnd) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const take = (arr, start, n) => Array.from({ length: n }, (_, i) => arr[(start + i) % arr.length]);

/* ---------- Felles byggeklosser ---------- */
function Chip({ icon: Icon, label, value, accent }) {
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

function ShareButton({ text, label = 'Del resultat' }) {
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

function Confetti() {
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

function Panel({ children, className = '' }) {
  return (
    <div
      className={`relative overflow-hidden rounded-3xl bg-gradient-to-b from-ink-800 to-ink-850 p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,.9)] ring-1 ring-inset ring-white/[0.08] sm:p-8 ${className}`}
    >
      {children}
    </div>
  );
}

/* ---------- 1. Dagens spillquiz ---------- */
const GEN_ORDER = shuffle(QUIZ, rng(hashStr('generell-v2')));
const NOR_ORDER = shuffle(NORSK, rng(hashStr('norsk-v2')));

const prepare = (q, rnd, norsk) => {
  const order = shuffle([0, 1, 2, 3], rnd);
  return { q: q.q, why: q.why, norsk, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
};

/** Dagens 7 spørsmål: 1–2 norske og resten generelle. Lista roterer, så det tar omtrent en uke før noe gjentas. */
function dailyRound(day) {
  const rnd = rng(hashStr(`dag-${day}`));
  const nNorsk = 1 + (hashStr(`antall-${day}`) % 2);
  const nor = take(NOR_ORDER, ((day * 2) % NOR_ORDER.length + NOR_ORDER.length) % NOR_ORDER.length, nNorsk).map((q) => prepare(q, rnd, true));
  const gen = take(GEN_ORDER, ((day * 6) % GEN_ORDER.length + GEN_ORDER.length) % GEN_ORDER.length, 7 - nNorsk).map((q) => prepare(q, rnd, false));
  return shuffle([...nor, ...gen], rnd);
}
function randomRound(seed) {
  const rnd = rng(hashStr(`tilfeldig-${seed}`));
  const nNorsk = rnd() < 0.5 ? 1 : 2;
  const nor = shuffle(NORSK, rnd).slice(0, nNorsk).map((q) => prepare(q, rnd, true));
  const gen = shuffle(QUIZ, rnd).slice(0, 7 - nNorsk).map((q) => prepare(q, rnd, false));
  return shuffle([...nor, ...gen], rnd);
}

const resultLabel = (score, total) => {
  if (score === total) return 'Perfekt runde!';
  if (score >= total - 2) return 'Sterkt levert!';
  if (score >= Math.ceil(total / 2)) return 'Godkjent!';
  return 'Bedre lykke i morgen!';
};

function Quiz() {
  const [round, setRound] = useState(() => ({ kind: 'daily', seed: todayKey() }));
  const set = useMemo(() => (round.kind === 'daily' ? dailyRound(dayIndex()) : randomRound(round.seed)), [round]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [results, setResults] = useState([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [done, setDone] = useState(false);
  const q = set[i];
  const score = results.filter((r) => r === true).length;

  const reset = (r) => {
    setRound(r);
    setI(0);
    setPicked(null);
    setRevealed(false);
    setResults([]);
    setStreak(0);
    setBestStreak(0);
    setDone(false);
  };
  const reveal = (k) => {
    if (revealed || done) return;
    const ok = k === q.answer;
    setPicked(k);
    setRevealed(true);
    setResults((r) => [...r, k == null ? null : ok]);
    if (k != null) {
      const s = ok ? streak + 1 : 0;
      setStreak(s);
      setBestStreak((b) => Math.max(b, s));
    }
  };
  const next = () => {
    if (i < set.length - 1) {
      setI(i + 1);
      setPicked(null);
      setRevealed(false);
    } else setDone(true);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = LETTERS.indexOf(e.key.toUpperCase());
      if (k >= 0 && !revealed && !done) {
        e.preventDefault();
        reveal(k);
      } else if (e.key === 'Enter' && revealed && !done && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const squares = results.map((r) => (r === true ? '🟩' : r === false ? '🟥' : '⬛')).join('');
  const shareText = `Thorphy · ${round.kind === 'daily' ? `Dagens spillquiz (${todayLabel()})` : 'Spillquiz'}\n${score}/${set.length} ${squares}${bestStreak > 1 ? `\nBeste rekke: ${bestStreak}` : ''}`;

  if (done) {
    return (
      <Panel className="text-center">
        {score >= set.length - 1 && <Confetti />}
        <p className="font-semibold text-cyan-300">{round.kind === 'daily' ? 'Dagens resultat' : 'Resultat'}</p>
        <p className="rise mt-2 font-display text-8xl font-extrabold tabular-nums text-white">
          {score}
          <span className="text-4xl text-slate-500"> / {set.length}</span>
        </p>
        <p className="mt-2 text-xl text-slate-200">{resultLabel(score, set.length)}</p>
        <div className="mt-5 flex justify-center gap-1.5" aria-label={`${score} av ${set.length} riktige`}>
          {results.map((r, k) => (
            <span
              key={k}
              className={`rise h-9 w-9 rounded-lg ${r === true ? 'bg-cyan-400' : r === false ? 'bg-rose-400/80' : 'bg-white/10'}`}
              style={{ animationDelay: `${0.1 + k * 0.06}s` }}
            />
          ))}
        </div>
        <div className="mt-8 flex flex-col items-center gap-3">
          <ShareButton text={shareText} />
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => reset({ kind: 'random', seed: String(Date.now()) })} className="btn-ghost h-11">
              <Shuffle size={17} /> Ny tilfeldig runde
            </button>
            <button type="button" onClick={() => reset({ kind: 'daily', seed: todayKey() })} className="btn-ghost h-11">
              <RotateCcw size={17} /> Ta dagens quiz igjen
            </button>
          </div>
        </div>
      </Panel>
    );
  }

  const right = revealed && picked === q.answer;
  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
          {round.kind === 'daily' ? <CalendarDays size={16} /> : <Shuffle size={16} />}
          {round.kind === 'daily' ? 'Dagens quiz' : 'Tilfeldig runde'} · spørsmål {i + 1} av {set.length}
        </span>
        <span className="flex flex-wrap gap-2">
          <Chip icon={Trophy} label="Poeng" value={score} accent />
          <Chip icon={Flame} label="Rekke" value={streak} />
        </span>
      </div>
      <div className="mt-4 flex gap-1.5" aria-hidden="true">
        {set.map((_, k) => (
          <span
            key={k}
            className={`h-2 flex-1 rounded-full transition-colors ${
              results[k] === true ? 'bg-cyan-400' : results[k] === false ? 'bg-rose-400/80' : results[k] === null ? 'bg-white/30' : k === i ? 'bg-cyan-400/40' : 'bg-white/10'
            }`}
          />
        ))}
      </div>

      {q.norsk && (
        <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-cyan-400/10 px-3 py-1 text-[13px] font-semibold text-cyan-200 ring-1 ring-inset ring-cyan-400/30">
          Norsk spillhistorie
        </p>
      )}
      <h2 key={`${round.seed}-${i}`} className={`rise font-display text-[clamp(1.6rem,3.6vw,2.4rem)] font-bold leading-tight text-white ${q.norsk ? 'mt-3' : 'mt-6'}`}>
        {q.q}
      </h2>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {q.options.map((opt, k) => {
          const isRight = revealed && k === q.answer;
          const isWrong = revealed && picked === k && k !== q.answer;
          const dim = revealed && !isRight && !isWrong;
          return (
            <button
              key={`${i}-${opt}`}
              type="button"
              onClick={() => reveal(k)}
              disabled={revealed}
              className={`group flex min-h-[68px] items-center gap-4 rounded-2xl px-4 py-3 text-left text-[17px] font-medium ring-1 ring-inset transition ${
                isRight
                  ? 'flash-right bg-cyan-400/15 text-white ring-cyan-400'
                  : isWrong
                    ? 'shake bg-rose-500/10 text-rose-100 ring-rose-400/70'
                    : dim
                      ? 'text-slate-500 ring-white/[0.06]'
                      : 'bg-white/[0.04] text-slate-100 ring-white/10 hover:-translate-y-0.5 hover:bg-white/[0.07] hover:ring-cyan-400/50'
              }`}
            >
              <span
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl font-display text-lg font-bold transition ${
                  isRight ? 'bg-cyan-400 text-ink-950' : isWrong ? 'bg-rose-400 text-ink-950' : 'bg-white/[0.07] text-slate-200 group-hover:bg-cyan-400/20 group-hover:text-cyan-200'
                }`}
              >
                {isRight ? <Check size={20} strokeWidth={3} /> : isWrong ? <X size={20} strokeWidth={3} /> : LETTERS[k]}
              </span>
              {opt}
            </button>
          );
        })}
      </div>

      {revealed ? (
        <div className="rise mt-6 flex flex-wrap items-center gap-4 rounded-2xl bg-ink-950/50 p-4 ring-1 ring-inset ring-white/[0.06]">
          {picked == null ? (
            <Eye size={22} className="shrink-0 text-slate-300" />
          ) : right ? (
            <CircleCheck size={24} className="shrink-0 text-cyan-300" />
          ) : (
            <CircleX size={24} className="shrink-0 text-rose-300" />
          )}
          <p className="min-w-[14rem] flex-1 text-[16px] leading-relaxed text-slate-300" aria-live="polite">
            <span className={`font-semibold ${picked == null ? 'text-white' : right ? 'text-cyan-300' : 'text-rose-300'}`}>
              {picked == null ? `Svaret er ${LETTERS[q.answer]}.` : right ? 'Riktig!' : `Feil – riktig svar er ${LETTERS[q.answer]}.`}
            </span>{' '}
            {q.why}
          </p>
          <button type="button" onClick={next} className="btn-primary h-12 px-5">
            {i < set.length - 1 ? 'Neste spørsmål' : 'Se resultatet'} <ChevronRight size={18} />
          </button>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-slate-500">Chatten svarer med A, B, C eller D. Du kan også trykke tastene A–D.</p>
          <button type="button" onClick={() => reveal(null)} className="btn-ghost">
            <Eye size={17} /> Avslør svaret
          </button>
        </div>
      )}
    </Panel>
  );
}

/* ---------- 2. Høyere eller lavere ---------- */
const BEST_KEY = 'thorphy.hoyereLavere.rekord';

function draw(list, excludeYear, recent) {
  const pool = list.filter((r) => r.year !== excludeYear && !recent.includes(r.id));
  const usable = pool.length ? pool : list.filter((r) => r.year !== excludeYear);
  const withCover = usable.filter((r) => r.cover);
  const from = withCover.length >= 2 && Math.random() < 0.75 ? withCover : usable;
  return from[Math.floor(Math.random() * from.length)];
}
function freshRound(list) {
  const a = draw(list, null, []);
  const b = draw(list, a.year, [a.id]);
  return { a, b, n: 0, streak: 0, phase: 'ask', recent: [a.id, b.id] };
}

/** Årstallet teller opp når det avsløres. Et år som allerede er kjent, står fast. */
function AnimatedYear({ year, show, tone, animate = true }) {
  const [shown, setShown] = useState(show ? year : null);
  useEffect(() => {
    if (!show) {
      setShown(null);
      return undefined;
    }
    if (!animate || reduceMotion()) {
      setShown(year);
      return undefined;
    }
    let raf = 0;
    const from = year - 24;
    setShown(from);
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / 850);
      setShown(Math.round(from + (year - from) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [year, show, animate]);
  return (
    <p
      className={`font-display text-5xl font-extrabold tabular-nums sm:text-6xl ${
        tone === 'right' ? 'text-cyan-300' : tone === 'wrong' ? 'text-rose-300' : shown != null ? 'text-white' : 'text-slate-600'
      }`}
    >
      {shown ?? '????'}
    </p>
  );
}

function VsCard({ entry, show, tone, fresh, known }) {
  return (
    <div className={`mx-auto w-full min-w-0 max-w-[260px] text-center ${fresh ? 'slide-in' : ''}`}>
      <div
        className={`overflow-hidden rounded-2xl shadow-[0_24px_60px_-28px_rgba(0,0,0,.95)] ring-2 transition ${
          tone === 'right' ? 'flash-right ring-cyan-400' : tone === 'wrong' ? 'shake ring-rose-400' : 'ring-white/10'
        }`}
      >
        <Cover cover={entry.cover} title={entry.title} eager />
      </div>
      <p className="mt-3 line-clamp-2 min-h-[2.6em] font-display text-lg font-bold leading-snug text-white sm:text-xl">{entry.title}</p>
      <AnimatedYear year={entry.year} show={show} tone={tone} animate={!known} />
    </div>
  );
}

function HigherLower({ entries }) {
  const [s, setS] = useState(() => freshRound(entries));
  const [best, setBest] = useState(() => readNum(BEST_KEY));
  const withCover = entries.filter((e) => e.cover).length;

  const guess = (later) => {
    if (s.phase !== 'ask') return;
    const ok = later ? s.b.year > s.a.year : s.b.year < s.a.year;
    const streak = ok ? s.streak + 1 : s.streak;
    if (ok && streak > best) {
      setBest(streak);
      writeNum(BEST_KEY, streak);
    }
    setS({ ...s, phase: ok ? 'right' : 'wrong', streak });
  };
  const advance = () =>
    setS((p) => {
      const a = p.b;
      const recent = p.recent.slice(-16);
      const b = draw(entries, a.year, recent);
      return { a, b, n: p.n + 1, streak: p.streak, phase: 'ask', recent: [...recent, b.id] };
    });

  useEffect(() => {
    if (s.phase !== 'right') return undefined;
    const t = setTimeout(advance, 1700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase]);

  useEffect(() => {
    const onKey = (e) => {
      if (isTyping(e.target)) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        guess(false);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        guess(true);
      } else if (e.key === 'Enter' && s.phase === 'wrong' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        setS(freshRound(entries));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const shareText = `Thorphy · Høyere eller lavere\nRekke på ${s.streak}${s.streak >= 5 ? ' 🔥' : ''} (rekord ${Math.max(best, s.streak)})`;

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
          <ArrowUpDown size={16} /> Utgivelsesår · {entries.length} spill i poolen
          <span className="hidden font-normal text-slate-500 sm:inline">({withCover} med bilde)</span>
        </span>
        <span className="flex flex-wrap gap-2">
          <Chip icon={Flame} label="Rekke" value={s.streak} accent />
          <Chip icon={Trophy} label="Rekord" value={best} />
        </span>
      </div>

      <h2 className="mt-5 font-display text-[clamp(1.35rem,3vw,2rem)] font-bold leading-tight text-white">
        Kom «{s.b.title}» ut tidligere eller senere enn «{s.a.title}»?
      </h2>

      <div className="relative mx-auto mt-7 grid max-w-[600px] grid-cols-2 gap-5 sm:gap-14">
        <VsCard key={`a-${s.a.id}-${s.n}`} entry={s.a} show known fresh={s.n > 0} />
        <VsCard key={`b-${s.b.id}-${s.n}`} entry={s.b} show={s.phase !== 'ask'} tone={s.phase === 'ask' ? null : s.phase} fresh />
        <span
          className="pointer-events-none absolute left-1/2 top-[min(32%,130px)] z-10 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ink-950 font-display text-lg font-extrabold text-cyan-300 shadow-[0_0_30px_rgba(34,211,238,.45)] ring-2 ring-cyan-400 sm:h-16 sm:w-16 sm:text-xl"
          aria-hidden="true"
        >
          VS
        </span>
      </div>

      <div className="mt-7" aria-live="polite">
        {s.phase === 'ask' && (
          <div className="mx-auto grid max-w-[520px] grid-cols-2 gap-3 sm:gap-5">
            <button type="button" onClick={() => guess(false)} className="btn-ghost h-14 text-lg hover:ring-cyan-400/50">
              <ArrowDown size={20} /> Tidligere
            </button>
            <button type="button" onClick={() => guess(true)} className="btn-primary h-14 text-lg">
              <ArrowUp size={20} /> Senere
            </button>
          </div>
        )}
        {s.phase === 'right' && <p className="rise text-center font-display text-2xl font-bold text-cyan-300">Riktig! Neste kommer …</p>}
        {s.phase === 'wrong' && (
          <div className="rise flex flex-col items-center gap-4 text-center">
            <p className="text-[17px] text-slate-200">
              <span className="font-semibold text-rose-300">Feil!</span> «{s.b.title}» kom ut i {s.b.year}. Rekka endte på{' '}
              <b className="font-display text-white">{s.streak}</b>.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <ShareButton text={shareText} />
              <button type="button" onClick={() => setS(freshRound(entries))} className="btn-ghost h-12 px-5">
                <RotateCcw size={18} /> Spill igjen
              </button>
            </div>
          </div>
        )}
      </div>
      <p className="mt-6 text-center text-[13px] text-slate-500">Chatten stemmer med «tidligere» eller «senere». Piltastene ← og → fungerer også.</p>
    </Panel>
  );
}

/* ---------- 3. Blind rangering ---------- */
function setItems(set, games, rnd) {
  if (set.fromReleases) return shuffle(RELEASES, rnd).slice(0, 5).map((r) => ({ label: r.t, title: r.t, cover: '' }));
  if (set.fromLog) {
    const real = games.filter((g) => !g.sample);
    return shuffle(real, rnd)
      .slice(0, 5)
      .map((g) => ({ label: g.title, title: g.title, cover: g.cover }));
  }
  return shuffle(set.items, rnd)
    .slice(0, 5)
    .map((t) => ({ label: t }));
}

function BlindRank({ games }) {
  const sets = useMemo(() => BLIND_SETS.filter((st) => !st.fromLog || games.filter((g) => !g.sample).length >= 5), [games]);
  const makeRound = (kind, setId) => {
    const seed = kind === 'daily' ? `blind-${todayKey()}` : `blind-${Date.now()}`;
    const rnd = rng(hashStr(seed));
    const set = setId ? sets.find((x) => x.id === setId) : kind === 'daily' ? sets[((dayIndex() % sets.length) + sets.length) % sets.length] : sets[Math.floor(rnd() * sets.length)];
    return { kind, set, items: setItems(set, games, rnd), slots: [null, null, null, null, null], i: 0, last: null };
  };
  const [r, setR] = useState(() => makeRound('daily'));
  const done = r.i >= 5;
  const cur = r.items[r.i];

  const place = (slot) => {
    if (done || r.slots[slot] != null) return;
    const slots = [...r.slots];
    slots[slot] = r.items[r.i];
    setR({ ...r, slots, i: r.i + 1, last: slot });
  };

  useEffect(() => {
    const onKey = (e) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 5) {
        e.preventDefault();
        place(n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const shareText = `Thorphy · Blind rangering: ${r.set.title}\n${r.slots.map((x, k) => `${k + 1}. ${x?.label ?? '–'}`).join('\n')}`;

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
          <ListOrdered size={16} /> {r.kind === 'daily' ? 'Dagens tema' : 'Tema'}: {r.set.title}
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <label htmlFor="blind-set" className="sr-only">
            Velg tema
          </label>
          <select
            id="blind-set"
            value={r.set.id}
            onChange={(e) => setR(makeRound('random', e.target.value))}
            className="field h-10 w-auto cursor-pointer py-0 pr-8 text-[15px]"
          >
            {sets.map((st) => (
              <option key={st.id} value={st.id}>
                {st.title}
              </option>
            ))}
          </select>
        </span>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
        <div>
          {!done ? (
            <>
              <p className="text-sm text-slate-400">
                Nr. {r.i + 1} av 5 · Plass 1 er best. Du vet ikke hva som kommer etterpå.
              </p>
              <div
                key={`${r.set.id}-${r.i}-${cur.label}`}
                className="rise relative mt-3 overflow-hidden rounded-3xl bg-gradient-to-br from-cyan-400/20 via-ink-800 to-ink-850 p-6 ring-1 ring-inset ring-cyan-400/40 sm:p-8"
              >
                {cur.title && (
                  <Cover cover={cur.cover} title={cur.title} className="mb-4 w-28 rounded-xl ring-1 ring-white/10 sm:w-32" />
                )}
                <p className="font-display text-[clamp(2rem,5vw,3.25rem)] font-extrabold leading-[1.05] text-white">{cur.label}</p>
                <p className="mt-3 text-[15px] text-slate-300">Hvor skal den? Chatten skriver 1–5, eller trykk tallet på tastaturet.</p>
              </div>
            </>
          ) : (
            <div className="rise relative text-center md:text-left">
              <Confetti />
              <p className="font-semibold text-cyan-300">Ferdig rangert!</p>
              <p className="mt-1 font-display text-4xl font-extrabold leading-tight text-white">{r.set.title}</p>
              <p className="mt-2 text-slate-300">Var chatten enig? Del lista og la dem rase.</p>
              <div className="mt-6 flex flex-col items-center gap-3 md:items-start">
                <ShareButton text={shareText} label="Del rangeringen" />
                <div className="flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={() => setR(makeRound('random'))} className="btn-ghost h-11">
                    <Shuffle size={17} /> Nytt tilfeldig tema
                  </button>
                  <button type="button" onClick={() => setR(makeRound('daily'))} className="btn-ghost h-11">
                    <RotateCcw size={17} /> Dagens tema igjen
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <ol className="space-y-2.5" aria-label="Plasser 1 til 5">
          {r.slots.map((item, k) => {
            const free = item == null && !done;
            return (
              <li key={k}>
                <button
                  type="button"
                  onClick={() => place(k)}
                  disabled={!free}
                  className={`flex min-h-[60px] w-full items-center gap-4 rounded-2xl px-3 py-2 text-left ring-1 ring-inset transition ${
                    item
                      ? `bg-white/[0.05] ring-white/10 ${r.last === k ? 'pop' : ''}`
                      : free
                        ? 'border border-dashed border-white/15 ring-transparent hover:border-cyan-400/60 hover:bg-cyan-400/[0.06]'
                        : 'ring-white/[0.06]'
                  }`}
                >
                  <span
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl font-display text-xl font-extrabold ${
                      k === 0 ? 'bg-cyan-400 text-ink-950' : 'bg-white/[0.07] text-slate-200'
                    }`}
                  >
                    {k + 1}
                  </span>
                  <span className={`min-w-0 flex-1 truncate text-[17px] ${item ? 'font-semibold text-white' : 'text-slate-500'}`}>
                    {item ? item.label : free ? 'Ledig – trykk for å plassere her' : '–'}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </Panel>
  );
}

/* ---------- Siden ---------- */
const GAMES = [
  { id: 'quiz', label: 'Dagens spillquiz', sub: '7 spørsmål, alltid med norsk spillhistorie', icon: Brain, badge: 'Daglig' },
  { id: 'hl', label: 'Høyere eller lavere', sub: 'Hvilket spill kom ut først?', icon: ArrowUpDown },
  { id: 'blind', label: 'Blind rangering', sub: 'Rangér fem ting uten å se resten', icon: ListOrdered, badge: 'Daglig' },
];
const PREF_KEY = 'thorphy.minispill';

export default function MiniGames({ games = [], pool = [], editMode, onManagePool }) {
  const [active, setActive] = useState(() => {
    try {
      const v = localStorage.getItem(PREF_KEY);
      return GAMES.some((g) => g.id === v) ? v : 'quiz';
    } catch {
      return 'quiz';
    }
  });
  const choose = (id) => {
    setActive(id);
    try {
      localStorage.setItem(PREF_KEY, id);
    } catch {
      /* ikke kritisk */
    }
  };
  const entries = useMemo(() => buildHLPool(games, pool), [games, pool]);
  const poolKey = useMemo(() => entries.map((e) => `${e.id}:${e.cover ? 1 : 0}`).join('|'), [entries]);

  return (
    <section aria-labelledby="mini-title">
      <div className="relative isolate overflow-hidden border-b border-white/[0.06]">
        <div
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(55%_90%_at_15%_0%,rgba(34,211,238,.16),transparent_65%),radial-gradient(45%_70%_at_95%_15%,rgba(56,189,248,.10),transparent_65%)]"
          aria-hidden="true"
        />
        <div className="wrap pb-8 pt-10 lg:pb-10 lg:pt-14">
          <div className="mx-auto max-w-5xl">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full bg-cyan-400/10 px-3 py-1 text-sm font-semibold text-cyan-300 ring-1 ring-inset ring-cyan-400/30">
                  <CalendarDays size={15} /> {todayLabel()}
                </p>
                <h1 id="mini-title" className="mt-4 font-display text-[clamp(2.2rem,5vw,3.5rem)] font-bold leading-[1.05] tracking-tight text-white">
                  Minispill
                </h1>
                <p className="mt-3 max-w-xl text-[17px] text-slate-300">
                  Korte spill å spille sammen med chatten. Dagens quiz og dagens blinde rangering er like for alle hele dagen.
                </p>
              </div>
              {editMode && (
                <button type="button" onClick={onManagePool} className="btn-ghost">
                  <Settings2 size={17} /> Administrer spillpool
                </button>
              )}
            </div>

            <div role="tablist" aria-label="Velg minispill" className="mt-8 grid gap-3 sm:grid-cols-3">
              {GAMES.map(({ id, label, sub, icon: Icon, badge }) => {
                const on = active === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => choose(id)}
                    className={`group relative flex items-center gap-3 rounded-2xl p-3.5 text-left ring-1 ring-inset transition sm:flex-col sm:items-start sm:p-4 ${
                      on
                        ? 'bg-cyan-400/10 shadow-[0_18px_50px_-24px_rgba(34,211,238,.6)] ring-cyan-400/60'
                        : 'bg-ink-850/80 ring-white/[0.08] hover:-translate-y-0.5 hover:ring-white/20'
                    }`}
                  >
                    <span
                      className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl transition ${
                        on ? 'bg-gradient-to-br from-cyan-300 to-cyan-500 text-ink-950' : 'bg-white/[0.06] text-slate-300 group-hover:text-cyan-200'
                      }`}
                    >
                      <Icon size={22} />
                    </span>
                    <span className="min-w-0">
                      <span className={`block font-display text-lg font-bold ${on ? 'text-cyan-100' : 'text-white'}`}>{label}</span>
                      <span className="block text-[13px] text-slate-400">{sub}</span>
                    </span>
                    {badge && (
                      <span className="absolute right-3 top-3 rounded-full bg-white/[0.06] px-2 py-0.5 text-[13px] text-slate-300 ring-1 ring-inset ring-white/10">
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="wrap py-8 lg:py-10">
        <div className="mx-auto max-w-5xl">
          {active === 'quiz' && <Quiz />}
          {active === 'hl' && <HigherLower key={poolKey} entries={entries} />}
          {active === 'blind' && <BlindRank games={games} />}
        </div>
      </div>
    </section>
  );
}
