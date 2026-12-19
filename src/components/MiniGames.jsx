import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Gauge,
  CalendarRange,
  ArrowRight,
  History,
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
  Smile,
  ZoomOut,
} from 'lucide-react';
import Cover from './Cover';
import { BLIND_SETS, NORSK, QUIZ, RELEASES } from '../lib/minigames';
import { buildHLPool, playableGames, poolKey, titleKey } from '../lib/pool';
import { hashStr } from '../lib/covers';
import { CoverGuess, EmojiRiddle } from './GuessGames';
import TimelineGame from './TimelineGame';
import { drawFor, levelFor, pickCover } from '../lib/timeDraw';
import {
  LETTERS,
  pad,
  todayKey,
  todayLabel,
  dayIndex,
  reduceMotion,
  isTyping,
  readNum,
  writeNum,
  rng,
  shuffle,
  take,
  Chip,
  ShareButton,
  Confetti,
  Panel,
  Toast,
  milestoneText,
} from './miniShared';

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

/* ---------- 2. Tidsmaskinen (kom spillet ut før eller etter?) ---------- */
const BEST_KEY = 'thorphy.hoyereLavere.rekord';

function freshRound(list) {
  const a = pickCover(list);
  const b = drawFor(list, a, [a.id], 0);
  return { a, b, n: 0, streak: 0, phase: 'ask', recent: [a.id, b.id], recordShown: false };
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
      className={`font-display text-4xl font-extrabold tabular-nums sm:text-5xl ${
        tone === 'right' ? 'text-cyan-300' : tone === 'wrong' ? 'text-rose-300' : shown != null ? 'text-white' : 'text-slate-600'
      }`}
    >
      {shown ?? '????'}
    </p>
  );
}

/* Coveret og teksten under ligger i hver sin rad, så VS-ringen kan sentreres på coverne. */
function VsCover({ entry, tone, fresh, side }) {
  return (
    <div className={`w-full max-w-[200px] ${side === 'a' ? 'justify-self-end' : 'justify-self-start'} ${fresh ? 'slide-in' : ''}`}>
      <div
        className={`overflow-hidden rounded-2xl shadow-[0_24px_60px_-28px_rgba(0,0,0,.95)] ring-2 transition ${
          tone === 'right' ? 'flash-right ring-cyan-400' : tone === 'wrong' ? 'shake ring-rose-400' : 'ring-white/10'
        }`}
      >
        <Cover cover={entry.cover} title={entry.title} eager />
      </div>
    </div>
  );
}

function VsInfo({ entry, show, tone, fresh, known, side }) {
  return (
    <div className={`w-full min-w-0 max-w-[220px] self-start text-center ${side === 'a' ? 'justify-self-end' : 'justify-self-start'} ${fresh ? 'slide-in' : ''}`}>
      <p className="line-clamp-2 min-h-[2.6em] font-display text-lg font-bold leading-snug text-white sm:text-xl">{entry.title}</p>
      <AnimatedYear year={entry.year} show={show} tone={tone} animate={!known} />
    </div>
  );
}

const TIME_BTN =
  'inline-flex h-16 items-center justify-center gap-2.5 rounded-2xl bg-white/[0.05] font-display text-xl font-bold text-white ring-1 ring-inset ring-white/15 transition hover:-translate-y-0.5 hover:bg-cyan-400/15 hover:ring-cyan-400/60 active:translate-y-0';

function HigherLower({ entries }) {
  const [s, setS] = useState(() => freshRound(entries));
  const [best, setBest] = useState(() => readNum(BEST_KEY));
  const [toast, setToast] = useState(null);
  const [party, setParty] = useState(0);
  const startBest = useRef(best);
  const level = levelFor(s.streak);

  const restart = () => {
    startBest.current = best;
    setToast(null);
    setS(freshRound(entries));
  };

  const guess = (later) => {
    if (s.phase !== 'ask') return;
    const ok = later ? s.b.year > s.a.year : s.b.year < s.a.year;
    const streak = ok ? s.streak + 1 : s.streak;
    let recordShown = s.recordShown;
    if (ok) {
      if (streak > best) {
        setBest(streak);
        writeNum(BEST_KEY, streak);
      }
      // Lys er en belønning: milepæler, nytt nivå og ny rekord feires.
      const ms = milestoneText(streak);
      const up = levelFor(streak).name !== levelFor(streak - 1).name ? `Nivå: ${levelFor(streak).name}` : null;
      const record = !recordShown && startBest.current > 0 && streak > startBest.current;
      if (record) recordShown = true;
      if (ms || up || record) {
        setToast({ id: Date.now(), text: record ? 'Ny rekord!' : ms || up, sub: record ? ms || up : ms ? up : null });
        if (record || streak >= 10) setParty(Date.now());
      } else setToast(null);
    } else setToast(null);
    setS({ ...s, phase: ok ? 'right' : 'wrong', streak, recordShown });
  };
  const advance = () =>
    setS((p) => {
      const a = p.b;
      const recent = p.recent.slice(-16);
      const b = drawFor(entries, a, recent, p.streak);
      return { ...p, a, b, n: p.n + 1, phase: 'ask', recent: [...recent, b.id] };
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
        restart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const shareText = `Thorphy · Tidsmaskinen\nRekke på ${s.streak}${s.streak >= 5 ? ' 🔥' : ''} (rekord ${Math.max(best, s.streak)}, nivå ${level.name})`;
  // Lys er en belønning: gløden vokser med rekka og er full ved 15.
  const glow = Math.min(1, s.streak / 15);

  return (
    <Panel>
      {party > 0 && <Confetti key={party} />}
      <div className="flex flex-wrap justify-end gap-2">
        <Chip icon={Gauge} label="Nivå" value={level.name} />
        <Chip icon={Flame} label="Rekke" value={s.streak} accent />
        <Chip icon={Trophy} label="Rekord" value={best} />
      </div>

      <div
        className="relative isolate mx-auto mt-6 grid max-w-[520px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:mt-10 items-center gap-x-3 gap-y-3 sm:gap-x-6"
        style={{ '--sg': glow }}
      >
        <span className="vs-aura" aria-hidden="true" />
        <VsCover key={`ca-${s.a.id}-${s.n}`} entry={s.a} fresh={s.n > 0} side="a" />
        <span className="relative grid place-items-center">
          <Toast toast={toast} />
          <span
            key={toast?.id ?? 'vs'}
            className={`vs-ring grid h-12 w-12 place-items-center rounded-full bg-ink-950 font-display text-base font-extrabold text-cyan-300 ring-2 ring-cyan-400 sm:h-16 sm:w-16 sm:text-xl ${
              toast ? 'vs-burst' : ''
            }`}
            aria-hidden="true"
          >
            VS
          </span>
        </span>
        <VsCover key={`cb-${s.b.id}-${s.n}`} entry={s.b} tone={s.phase === 'ask' ? null : s.phase} fresh side="b" />
        <VsInfo key={`ia-${s.a.id}-${s.n}`} entry={s.a} show known fresh={s.n > 0} side="a" />
        <span aria-hidden="true" />
        <VsInfo key={`ib-${s.b.id}-${s.n}`} entry={s.b} show={s.phase !== 'ask'} tone={s.phase === 'ask' ? null : s.phase} fresh side="b" />
      </div>

      <div className="mt-7" aria-live="polite">
        {s.phase === 'ask' && (
          <div className="mx-auto grid max-w-[520px] grid-cols-2 gap-3 sm:gap-5">
            <button type="button" onClick={() => guess(false)} className={TIME_BTN}>
              <ArrowLeft size={22} /> Tidligere
            </button>
            <button type="button" onClick={() => guess(true)} className={TIME_BTN}>
              Senere <ArrowRight size={22} />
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
              <button type="button" onClick={restart} className="btn-ghost h-12 px-5">
                <RotateCcw size={18} /> Spill igjen
              </button>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}

/* ---------- 3. Blind rangering ---------- */
/** Elementene i en runde. Cover slås opp når de vises, så nye bilder i spillpoolen dukker opp med en gang. */
function setItems(set, games, entries, rnd) {
  if (set.fromReleases) return shuffle(entries, rnd).slice(0, 5).map((e) => ({ label: e.title, title: e.title, ckey: poolKey(e.title, e.year) }));
  if (set.fromLog) {
    const real = games.filter((g) => !g.sample);
    return shuffle(real, rnd)
      .slice(0, 5)
      .map((g) => ({ label: g.title, title: g.title, ckey: `game:${g.id}` }));
  }
  return shuffle(set.items, rnd)
    .slice(0, 5)
    .map((t) => ({ label: t }));
}

function BlindRank({ games, entries }) {
  const sets = useMemo(() => BLIND_SETS.filter((st) => !st.fromLog || games.filter((g) => !g.sample).length >= 5), [games]);
  // Tittel → cover: spillene i loggen først, så spillpoolen og loggens ekte cover (de vinner).
  const coverMap = useMemo(() => {
    const m = new Map();
    for (const g of games) {
      if (g.sample || !g.cover) continue;
      m.set(`game:${g.id}`, g.cover);
      m.set(titleKey(g.title), g.cover);
    }
    for (const e of entries) {
      if (!e.cover) continue;
      m.set(poolKey(e.title, e.year), e.cover);
      m.set(titleKey(e.title), e.cover);
    }
    return m;
  }, [games, entries]);
  // Coveret til akkurat dette spillet (tittel og år), ellers et cover med samme tittel.
  const coverOf = (item) => (item.ckey && coverMap.get(item.ckey)) || coverMap.get(titleKey(item.title)) || '';
  const makeRound = (kind, setId) => {
    const seed = kind === 'daily' ? `blind-${todayKey()}` : `blind-${Date.now()}`;
    const rnd = rng(hashStr(seed));
    const set = setId ? sets.find((x) => x.id === setId) : kind === 'daily' ? sets[((dayIndex() % sets.length) + sets.length) % sets.length] : sets[Math.floor(rnd() * sets.length)];
    return { kind, set, items: setItems(set, games, entries, rnd), slots: [null, null, null, null, null], i: 0, last: null };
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
                  <Cover cover={coverOf(cur)} title={cur.title} eager className="mb-4 w-28 rounded-xl ring-1 ring-white/10 sm:w-32" />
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
                  {item?.title && <Cover cover={coverOf(item)} title={item.title} className="h-11 w-11 shrink-0 rounded-lg ring-1 ring-white/10" />}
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
  { id: 'cover', label: 'Gjett coveret', sub: 'Coveret zoomer ut steg for steg', icon: ZoomOut },
  { id: 'emoji', label: 'Emoji-gåten', sub: 'Hvilket spill skjuler seg i emojiene?', icon: Smile },
  { id: 'hl', label: 'Tidsmaskinen', sub: 'Kom spillet ut før eller etter?', icon: History },
  { id: 'timeline', label: 'Tidslinja', sub: 'Plasser spillet på riktig sted i tiden', icon: CalendarRange, badge: 'Nytt' },
  { id: 'blind', label: 'Blind rangering', sub: 'Rangér fem ting uten å se resten', icon: ListOrdered, badge: 'Daglig' },
];
const PREF_KEY = 'thorphy.minispill';

export default function MiniGames({ games: allGames = [], pool = [], editMode, onManagePool }) {
  // Ønskelista (ofte ikke utgitt ennå) holdes utenfor alle minispillene.
  const games = useMemo(() => playableGames(allGames), [allGames]);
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
  // Tvetydige titler (nyinnspillinger og omstarter) er bare med i Tidsmaskinen når de har bilde.
  const timeEntries = useMemo(() => entries.filter((e) => e.cover || !e.needsCover), [entries]);
  const hlKey = useMemo(() => entries.map((e) => `${e.id}:${e.cover ? 1 : 0}`).join("|"), [entries]);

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
                  Korte spill å spille sammen med chatten. Dagens runder er like for alle hele dagen, så alle kan sammenligne resultatene.
                </p>
              </div>
              {editMode && (
                <button type="button" onClick={onManagePool} className="btn-ghost">
                  <Settings2 size={17} /> Administrer spillpool
                </button>
              )}
            </div>

            <div role="tablist" aria-label="Velg minispill" className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {GAMES.map(({ id, label, sub, icon: Icon, badge }) => {
                const on = active === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => choose(id)}
                    className={`group relative flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left ring-1 ring-inset transition sm:p-4 ${
                      on
                        ? 'bg-cyan-400/10 shadow-[0_18px_50px_-24px_rgba(34,211,238,.6)] ring-cyan-400/60'
                        : 'bg-ink-850/80 ring-white/[0.08] hover:-translate-y-0.5 hover:ring-white/20'
                    }`}
                  >
                    <span
                      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition ${
                        on ? 'bg-gradient-to-br from-cyan-300 to-cyan-500 text-ink-950' : 'bg-white/[0.06] text-slate-300 group-hover:text-cyan-200'
                      }`}
                    >
                      <Icon size={21} />
                    </span>
                    <span className="min-w-0">
                      <span className={`block font-display text-[17px] font-bold leading-snug ${on ? 'text-cyan-100' : 'text-white'}`}>{label}</span>
                      <span className="mt-0.5 hidden text-[13px] leading-snug text-slate-400 sm:block">{sub}</span>
                    </span>
                    {badge && (
                      <span
                        className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-[12px] font-semibold ring-1 ring-inset ${
                          badge === 'Nytt' ? 'bg-cyan-400/15 text-cyan-200 ring-cyan-400/40' : 'bg-white/[0.06] text-slate-300 ring-white/10'
                        }`}
                      >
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
          {active === 'cover' && <CoverGuess games={games} pool={pool} editMode={editMode} onManagePool={onManagePool} />}
          {active === 'emoji' && <EmojiRiddle />}
          {active === 'hl' && <HigherLower key={hlKey} entries={timeEntries} />}
          {active === 'timeline' && <TimelineGame key={hlKey} entries={timeEntries} />}
          {active === 'blind' && <BlindRank games={games} entries={entries} />}
        </div>
      </div>
    </section>
  );
}
