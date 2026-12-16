import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Brain, CalendarDays, Check, ChevronRight, Eye, Flame, RotateCcw, Shuffle, X } from 'lucide-react';
import Cover from './Cover';
import { QUIZ, RELEASES } from '../lib/minigames';
import { hashStr } from '../lib/covers';

const LETTERS = ['A', 'B', 'C', 'D'];
const pad = (n) => String(n).padStart(2, '0');
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const todayLabel = () => new Date().toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });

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

/** Samme frø gir samme spørsmål og samme svarrekkefølge, så dagens quiz er lik for alle. */
function buildRound(seed, n = 7) {
  const rnd = rng(hashStr(seed));
  return shuffle(QUIZ, rnd)
    .slice(0, n)
    .map((q) => {
      const order = shuffle([0, 1, 2, 3], rnd);
      return { q: q.q, why: q.why, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
    });
}

const resultLabel = (score, total) => {
  if (score === total) return 'Perfekt runde!';
  if (score >= total - 2) return 'Sterkt levert!';
  if (score >= Math.ceil(total / 2)) return 'Godkjent!';
  return 'Bedre lykke i morgen!';
};

const isTyping = (el) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(el?.tagName);

/* ---------- Dagens spillquiz ---------- */
function Quiz() {
  const [round, setRound] = useState(() => ({ kind: 'daily', seed: todayKey() }));
  const set = useMemo(() => buildRound(round.kind === 'daily' ? `quiz-${round.seed}` : `tilfeldig-${round.seed}`), [round]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const q = set[i];

  const reset = (r) => {
    setRound(r);
    setI(0);
    setPicked(null);
    setRevealed(false);
    setScore(0);
    setDone(false);
  };
  const choose = (k) => {
    if (revealed || done) return;
    setPicked(k);
    setRevealed(true);
    if (k === q.answer) setScore((s) => s + 1);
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
        choose(k);
      } else if (e.key === 'Enter' && revealed && !done && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (done) {
    return (
      <div className="rounded-3xl bg-ink-850 px-5 py-10 text-center ring-1 ring-inset ring-white/[0.07] sm:px-8">
        <p className="font-semibold text-cyan-300">{round.kind === 'daily' ? 'Dagens resultat' : 'Resultat'}</p>
        <p className="mt-2 font-display text-7xl font-extrabold tabular-nums text-white">
          {score}
          <span className="text-3xl text-slate-500"> / {set.length}</span>
        </p>
        <p className="mt-2 text-xl text-slate-200">{resultLabel(score, set.length)}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => reset({ kind: 'random', seed: String(Date.now()) })} className="btn-primary h-12 px-5">
            <Shuffle size={18} /> Ny tilfeldig runde
          </button>
          <button type="button" onClick={() => reset({ kind: 'daily', seed: todayKey() })} className="btn-ghost h-12 px-5">
            <RotateCcw size={18} /> Ta dagens quiz igjen
          </button>
        </div>
      </div>
    );
  }

  const verdict =
    picked == null ? `Svaret er ${LETTERS[q.answer]}.` : picked === q.answer ? 'Riktig!' : `Feil – riktig svar er ${LETTERS[q.answer]}.`;

  return (
    <div className="rounded-3xl bg-ink-850 p-5 ring-1 ring-inset ring-white/[0.07] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <span className="flex items-center gap-2 font-semibold text-cyan-300">
          {round.kind === 'daily' ? <CalendarDays size={16} /> : <Shuffle size={16} />}
          {round.kind === 'daily' ? `Dagens quiz · ${todayLabel()}` : 'Tilfeldig runde'}
        </span>
        <span className="tabular-nums text-slate-400">
          Spørsmål {i + 1} av {set.length} · {score} riktige
        </span>
      </div>
      <div className="mt-3 flex gap-1.5" aria-hidden="true">
        {set.map((_, k) => (
          <span key={k} className={`h-1.5 flex-1 rounded-full ${k < i ? 'bg-cyan-400' : k === i ? 'bg-cyan-400/50' : 'bg-white/10'}`} />
        ))}
      </div>

      <h2 key={`${round.seed}-${i}`} className="rise mt-6 font-display text-[clamp(1.6rem,3.6vw,2.4rem)] font-bold leading-tight text-white">
        {q.q}
      </h2>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {q.options.map((opt, k) => {
          const right = revealed && k === q.answer;
          const wrong = revealed && picked === k && k !== q.answer;
          const dim = revealed && !right && !wrong;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => choose(k)}
              disabled={revealed}
              className={`flex min-h-[64px] items-center gap-4 rounded-2xl px-4 py-3 text-left text-[17px] font-medium ring-1 ring-inset transition ${
                right
                  ? 'bg-cyan-400/15 text-white ring-cyan-400'
                  : wrong
                    ? 'bg-rose-500/10 text-rose-100 ring-rose-400/70'
                    : dim
                      ? 'text-slate-500 ring-white/[0.06]'
                      : 'bg-white/[0.04] text-slate-100 ring-white/10 hover:bg-white/[0.07] hover:ring-cyan-400/50'
              }`}
            >
              <span
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl font-display text-lg font-bold ${
                  right ? 'bg-cyan-400 text-ink-950' : wrong ? 'bg-rose-400 text-ink-950' : 'bg-white/[0.07] text-slate-200'
                }`}
              >
                {right ? <Check size={20} strokeWidth={3} /> : wrong ? <X size={20} strokeWidth={3} /> : LETTERS[k]}
              </span>
              {opt}
            </button>
          );
        })}
      </div>

      {revealed ? (
        <div className="rise mt-6 flex flex-wrap items-center gap-4">
          <p className="min-w-[16rem] flex-1 text-[16px] leading-relaxed text-slate-300" aria-live="polite">
            <span className={`font-semibold ${picked == null ? 'text-white' : picked === q.answer ? 'text-cyan-300' : 'text-rose-300'}`}>
              {verdict}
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
          <button type="button" onClick={() => setRevealed(true)} className="btn-ghost">
            <Eye size={17} /> Avslør svaret
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- Høyere eller lavere: utgivelsesår ---------- */
const BEST_KEY = 'thorphy.hoyereLavere.rekord';
const pick = (excludeYear, recent) => {
  const pool = RELEASES.filter((r) => r.y !== excludeYear && !recent.includes(r.t));
  return pool[Math.floor(Math.random() * pool.length)];
};
const fresh = () => {
  const a = RELEASES[Math.floor(Math.random() * RELEASES.length)];
  const b = pick(a.y, [a.t]);
  return { a, b, streak: 0, phase: 'ask', recent: [a.t, b.t] };
};

function GameCardMini({ item, showYear, tone }) {
  return (
    <div className="mx-auto w-full min-w-0 max-w-[220px]">
      <Cover cover="" title={item.t} className="rounded-2xl ring-1 ring-white/10" />
      <p className="mt-3 line-clamp-2 min-h-[3.1em] font-display text-lg font-bold leading-snug text-white sm:text-xl">{item.t}</p>
      <p
        className={`mt-1 font-display text-4xl font-extrabold tabular-nums sm:text-5xl ${
          tone === 'right' ? 'text-cyan-300' : tone === 'wrong' ? 'text-rose-300' : showYear ? 'text-white' : 'text-slate-600'
        }`}
      >
        {showYear ? item.y : '????'}
      </p>
    </div>
  );
}

function HigherLower() {
  const [s, setS] = useState(fresh);
  const [best, setBest] = useState(() => {
    try {
      return Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch {
      return 0;
    }
  });

  const guess = (later) => {
    if (s.phase !== 'ask') return;
    const ok = later ? s.b.y > s.a.y : s.b.y < s.a.y;
    const streak = ok ? s.streak + 1 : s.streak;
    if (ok && streak > best) {
      setBest(streak);
      try {
        localStorage.setItem(BEST_KEY, String(streak));
      } catch {
        /* ikke kritisk */
      }
    }
    setS({ ...s, phase: ok ? 'right' : 'wrong', streak });
  };

  const advance = () =>
    setS((p) => {
      const a = p.b;
      const recent = [...p.recent].slice(-14);
      const b = pick(a.y, recent);
      return { a, b, streak: p.streak, phase: 'ask', recent: [...recent, b.t] };
    });

  useEffect(() => {
    if (s.phase !== 'right') return undefined;
    const t = setTimeout(advance, 1600);
    return () => clearTimeout(t);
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
        setS(fresh());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="rounded-3xl bg-ink-850 p-5 ring-1 ring-inset ring-white/[0.07] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <span className="flex items-center gap-2 font-semibold text-cyan-300">
          <ArrowUpDown size={16} /> Utgivelsesår
        </span>
        <span className="flex items-center gap-4 text-slate-300">
          <span className="flex items-center gap-1.5">
            <Flame size={16} className="text-cyan-300" /> Rekke <b className="font-display text-base tabular-nums text-white">{s.streak}</b>
          </span>
          <span>
            Rekord <b className="font-display text-base tabular-nums text-white">{best}</b>
          </span>
        </span>
      </div>

      <h2 className="mt-5 font-display text-[clamp(1.4rem,3.2vw,2.1rem)] font-bold leading-tight text-white">
        Kom «{s.b.t}» ut tidligere eller senere enn «{s.a.t}»?
      </h2>

      <div className="mx-auto mt-6 grid max-w-[520px] grid-cols-2 gap-4 sm:gap-10">
        <GameCardMini item={s.a} showYear />
        <GameCardMini item={s.b} showYear={s.phase !== 'ask'} tone={s.phase === 'ask' ? null : s.phase} />
      </div>

      <div className="mt-6" aria-live="polite">
        {s.phase === 'ask' && (
          <div className="mx-auto grid max-w-[480px] grid-cols-2 gap-3 sm:gap-5">
            <button type="button" onClick={() => guess(false)} className="btn-ghost h-14 text-lg">
              <ArrowDown size={20} /> Tidligere
            </button>
            <button type="button" onClick={() => guess(true)} className="btn-primary h-14 text-lg">
              <ArrowUp size={20} /> Senere
            </button>
          </div>
        )}
        {s.phase === 'right' && <p className="rise text-center font-display text-2xl font-bold text-cyan-300">Riktig! Neste kommer …</p>}
        {s.phase === 'wrong' && (
          <div className="rise flex flex-wrap items-center justify-between gap-4">
            <p className="text-[17px] text-slate-200">
              <span className="font-semibold text-rose-300">Feil!</span> «{s.b.t}» kom ut i {s.b.y}. Rekka endte på {s.streak}.
            </p>
            <button type="button" onClick={() => setS(fresh())} className="btn-primary h-12 px-5">
              <RotateCcw size={18} /> Spill igjen
            </button>
          </div>
        )}
      </div>
      <p className="mt-5 text-[13px] text-slate-500">Chatten stemmer med «tidligere» eller «senere». Piltastene ← og → fungerer også.</p>
    </div>
  );
}

/* ---------- Siden ---------- */
const GAMES = [
  { id: 'quiz', label: 'Dagens spillquiz', sub: '7 spørsmål, lik for alle i dag', icon: Brain },
  { id: 'hl', label: 'Høyere eller lavere', sub: 'Gjett utgivelsesåret', icon: ArrowUpDown },
];
const PREF_KEY = 'thorphy.minispill';

export default function MiniGames() {
  const [active, setActive] = useState(() => {
    try {
      return localStorage.getItem(PREF_KEY) === 'hl' ? 'hl' : 'quiz';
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

  return (
    <section className="wrap pb-16 pt-10 lg:pb-20 lg:pt-14" aria-labelledby="mini-title">
      <div className="mx-auto max-w-4xl">
        <h1 id="mini-title" className="font-display text-[clamp(2rem,4.6vw,3.25rem)] font-bold leading-[1.05] tracking-tight text-white">
          Minispill
        </h1>
        <p className="mt-3 max-w-xl text-[17px] text-slate-400">
          Korte minispill å spille sammen med chatten. Dagens quiz er lik for alle hele dagen, så dere kan sammenligne resultatene.
        </p>

        <div role="tablist" aria-label="Velg minispill" className="mt-7 grid gap-2 sm:grid-cols-2">
          {GAMES.map(({ id, label, sub, icon: Icon }) => {
            const on = active === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => choose(id)}
                className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-left ring-1 ring-inset transition ${
                  on ? 'bg-cyan-400/10 ring-cyan-400/60' : 'bg-ink-850 ring-white/[0.07] hover:ring-white/20'
                }`}
              >
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${on ? 'bg-cyan-400 text-ink-950' : 'bg-white/[0.06] text-slate-300'}`}>
                  <Icon size={20} />
                </span>
                <span>
                  <span className={`block font-semibold ${on ? 'text-cyan-200' : 'text-white'}`}>{label}</span>
                  <span className="block text-[13px] text-slate-400">{sub}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-6">{active === 'quiz' ? <Quiz /> : <HigherLower />}</div>
      </div>
    </section>
  );
}
