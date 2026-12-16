import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronsUp, Expand, Flag, Minimize, Minus, Plus, RotateCcw, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import Cover, { coverVars, useCoverColor, useCoverSrc } from './Cover';
import { PlatinumIcon } from './Platinum';
import PlatinumMoment from './PlatinumMoment';
import { setSoundOn, soundOn } from '../lib/chime';
import { clearNewTrophy, markNewTrophy } from '../lib/newTrophy';
import { BrandMark } from './Header';
import { MonthYear, PlatinumToggle, TrophyFields } from './GameForm';
import { CRITERIA, platformInfo } from '../lib/constants';
import { fmtMonth, fmtScore, scoreLabel, thisMonth, totalScore, trophyInfo, trophyLong } from '../lib/format';
import { normalizeGame } from '../lib/storage';
import { rankGames, rankOf } from '../lib/stats';

/*
 * «Fullført»-visningen: laget for å vises på stream (fang nettleservinduet i OBS).
 * Detaljer → fem kategorier én og én → totalscoren avsløres → spillet klatrer
 * opp rangeringen fra bunnen til riktig plass. Lik score gir delt plass.
 * Ingenting lagres før «Lagre i loggen».
 * Med Platinum spilles Platinum-øyeblikket når totalscoren er avslørt. Det ligger
 * bare oppå og endrer ingen data.
 */

const ROW = 76;
const STEPS = ['details', 'rate', 'reveal', 'board'];
const STEP_LABELS = ['Detaljer', 'Karakter', 'Totalscore', 'Topplista'];
const reduceMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

function Backdrop({ cover, title }) {
  const src = useCoverSrc(cover, title);
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {src && <img src={src} alt="" className="h-full w-full scale-125 object-cover opacity-30 blur-3xl saturate-150" />}
      <div className="absolute inset-0 bg-gradient-to-b from-ink-950/50 via-ink-950/85 to-ink-950" />
    </div>
  );
}

function BigRing({ value }) {
  const r = 45;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative aspect-square w-[min(19rem,68vw)]">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="6" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="#22d3ee"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${(value / 10) * c} ${c}`}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-[clamp(3.5rem,13vw,6rem)] font-extrabold tabular-nums text-white">
        {fmtScore(value)}
      </span>
    </div>
  );
}

function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => {
        const a = (i / 40) * Math.PI * 2 + Math.random() * 0.3;
        const d = 170 + Math.random() * 260;
        return {
          dx: Math.cos(a) * d,
          dy: Math.sin(a) * d - 50,
          r: Math.random() * 720 - 360,
          c: ['#22d3ee', '#a5f3fc', '#ffffff', '#67e8f9', '#e0f2fe'][i % 5],
          delay: Math.random() * 0.15,
        };
      }),
    [],
  );
  if (reduceMotion()) return null;
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {bits.map((b, i) => (
        <span
          key={i}
          className="confetti"
          style={{ '--dx': `${b.dx}px`, '--dy': `${b.dy}px`, '--r': `${b.r}deg`, background: b.c, animationDelay: `${b.delay}s` }}
        />
      ))}
    </div>
  );
}

/** Coveret med glød i coverets egen farge. */
function GlowCover({ game }) {
  const { rgb, ready } = useCoverColor(game.cover, game.title);
  return (
    <div style={coverVars(rgb)} className="relative mx-auto w-full max-w-[340px] lg:max-w-none">
      <span className={`cover-glow ${ready ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true" />
      <Cover cover={game.cover} title={game.title} eager className="cover-ring relative rounded-3xl" />
    </div>
  );
}

/* ---------- Steg 1: detaljer ---------- */
function Details({ game, d, setD, onNext }) {
  const nowYear = new Date().getFullYear();
  const info = platformInfo(game.platform);
  const setPlatinum = (on) =>
    setD((p) => ({ ...p, platinum: on, trophiesEarned: on && Number(p.trophiesTotal) > 0 ? p.trophiesTotal : p.trophiesEarned }));
  return (
    <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-14 lg:py-12">
      <GlowCover game={game} />
      <div>
        <p className="flex items-center gap-2 text-lg font-semibold text-cyan-300">
          <Flag size={20} /> Rulleteksten har rullet
        </p>
        <h1 className="mt-3 font-display text-[clamp(2.4rem,6vw,4.5rem)] font-bold leading-[1.02] tracking-tight text-white">
          {game.title}
        </h1>
        <p className="mt-3 text-lg text-slate-300">{[info.id, game.genre, game.releaseYear].filter(Boolean).join(' · ')}</p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="cs-hours" className="label">
              Timer spilt
            </label>
            <input
              id="cs-hours"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              value={d.hours}
              onChange={(e) => setD((p) => ({ ...p, hours: e.target.value }))}
              className="field h-14 text-xl"
              placeholder="0"
            />
          </div>
          <div>
            <label htmlFor="cs-date" className="label">
              Fullført
            </label>
            <MonthYear
              id="cs-date"
              value={d.completedDate}
              onChange={(v) => setD((p) => ({ ...p, completedDate: v }))}
              fromYear={2005}
              toYear={nowYear}
            />
          </div>
          <div className="sm:col-span-2">
            <TrophyFields
              idPrefix="cs"
              large
              earned={d.trophiesEarned}
              total={d.trophiesTotal}
              onChange={(patch) => setD((p) => ({ ...p, ...patch }))}
            />
          </div>
          <div className="sm:col-span-2">
            <PlatinumToggle id="cs-platinum" large checked={d.platinum} onChange={setPlatinum} />
          </div>
        </div>

        <button type="button" onClick={onNext} className="btn-primary mt-10 h-14 px-7 text-lg">
          Start rangeringen <ArrowRight size={20} />
        </button>
      </div>
    </div>
  );
}

/* ---------- Steg 2: én kategori om gangen ---------- */
function Rate({ ci, ratings, setRating, onBack, onNext }) {
  const c = CRITERIA[ci];
  const v = ratings[c.key];
  const Icon = c.icon;
  const bump = (delta) => setRating(c.key, Math.min(10, Math.max(1, v + delta)));

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        if (tag === 'INPUT') return;
        e.preventDefault();
        bump(0.5);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        if (tag === 'INPUT') return;
        e.preventDefault();
        bump(-0.5);
      } else if (e.key === 'Enter') {
        if (tag === 'BUTTON' || tag === 'TEXTAREA') return;
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="mx-auto flex max-w-4xl flex-col items-center px-5 py-8 text-center sm:px-8 lg:py-12">
      <p className="text-lg text-slate-400">
        Kategori {ci + 1} av {CRITERIA.length}
      </p>
      <h2 key={c.key} className="rise mt-3 flex items-center justify-center gap-4 font-display text-[clamp(1.9rem,5vw,3.5rem)] font-bold leading-tight text-white">
        <Icon className="h-[0.9em] w-[0.9em] shrink-0 text-cyan-300" />
        {c.label}
      </h2>

      <div className="mt-6 flex items-center gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => bump(-0.5)}
          aria-label="Senk med 0,5"
          className="grid h-16 w-16 place-items-center rounded-2xl bg-white/[0.06] text-white ring-1 ring-inset ring-white/10 hover:bg-white/10"
        >
          <Minus size={28} />
        </button>
        <output
          htmlFor="cs-range"
          aria-live="polite"
          className="min-w-[3ch] font-display text-[clamp(6rem,18vw,11rem)] font-extrabold leading-none tabular-nums text-cyan-300 [text-shadow:0_0_60px_rgba(34,211,238,.35)]"
        >
          {fmtScore(v)}
        </output>
        <button
          type="button"
          onClick={() => bump(0.5)}
          aria-label="Øk med 0,5"
          className="grid h-16 w-16 place-items-center rounded-2xl bg-white/[0.06] text-white ring-1 ring-inset ring-white/10 hover:bg-white/10"
        >
          <Plus size={28} />
        </button>
      </div>

      <div className="mt-6 w-full max-w-2xl">
        <label htmlFor="cs-range" className="sr-only">
          {c.label}
        </label>
        <input
          id="cs-range"
          type="range"
          min="1"
          max="10"
          step="0.5"
          value={v}
          onChange={(e) => setRating(c.key, Number(e.target.value))}
          className="range range-lg"
          style={{ '--p': `${((v - 1) / 9) * 100}%` }}
          aria-valuetext={fmtScore(v)}
        />
        <div className="mt-1 flex justify-between px-1 text-[13px] tabular-nums text-slate-500" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
      </div>

      <ol className="mt-10 flex flex-wrap justify-center gap-2">
        {CRITERIA.map((x, i) => {
          const XIcon = x.icon;
          return (
            <li
              key={x.key}
              className={`flex items-center gap-2 rounded-full px-3.5 py-2 text-sm ring-1 ring-inset ${
                i === ci
                  ? 'bg-cyan-400/15 text-cyan-200 ring-cyan-400/50'
                  : i < ci
                    ? 'bg-white/[0.05] text-slate-200 ring-white/10'
                    : 'text-slate-500 ring-white/[0.06]'
              }`}
            >
              <XIcon size={15} />
              {i < ci ? <span className="font-display font-semibold tabular-nums">{fmtScore(ratings[x.key])}</span> : <span>{i + 1}</span>}
            </li>
          );
        })}
      </ol>

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onBack} className="btn-ghost h-14 px-6 text-lg">
          <ArrowLeft size={20} /> Tilbake
        </button>
        <button type="button" onClick={onNext} className="btn-primary h-14 px-7 text-lg">
          {ci < CRITERIA.length - 1 ? 'Neste kategori' : 'Avslør totalscoren'} <ArrowRight size={20} />
        </button>
      </div>
      <p className="mt-4 text-[13px] text-slate-500">Piltastene justerer med 0,5 · Enter går videre</p>
    </div>
  );
}

/* ---------- Steg 3: avsløring ---------- */
function Reveal({ game, total, ratings, platinum, trophy, onBack, onNext, onRevealed, iconRef, hideIcon, onReplay }) {
  const instant = reduceMotion();
  const [shown, setShown] = useState(instant ? total : 0);
  const [done, setDone] = useState(instant);

  useEffect(() => {
    if (done) onRevealed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  useEffect(() => {
    if (instant) return undefined;
    let raf = 0;
    const startAt = performance.now() + 400;
    const dur = 1900;
    const tick = (now) => {
      const k = Math.min(1, Math.max(0, (now - startAt) / dur));
      const eased = 1 - (1 - k) ** 3;
      setShown(Math.round(total * eased * 10) / 10);
      if (k < 1) raf = requestAnimationFrame(tick);
      else setDone(true);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [total, instant]);

  return (
    <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-8 sm:px-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-16 lg:py-12">
      <div className="relative mx-auto">
        <BigRing value={shown} />
        {done && <Confetti />}
      </div>
      <div>
        <p className="text-lg font-semibold text-cyan-300">Totalscore · {game.title}</p>
        <h2
          className={`mt-2 font-display text-[clamp(2.6rem,6.5vw,5rem)] font-bold leading-[1.02] tracking-tight text-white transition-opacity duration-500 ${
            done ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {scoreLabel(total)}
        </h2>
        <ul className="mt-8 max-w-xl space-y-4">
          {CRITERIA.map(({ key, label, icon: Icon }, i) => (
            <li key={key} className="rise" style={{ animationDelay: `${0.2 + i * 0.15}s` }}>
              <div className="flex items-center justify-between gap-3 text-[17px]">
                <span className="flex items-center gap-2 text-slate-200">
                  <Icon size={17} className="shrink-0 text-cyan-300/80" />
                  {label}
                </span>
                <span className="font-display text-xl font-semibold tabular-nums text-white">{fmtScore(ratings[key])}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.07]">
                <div className="h-full rounded-full bg-cyan-400" style={{ width: `${ratings[key] * 10}%` }} />
              </div>
            </li>
          ))}
        </ul>
        {platinum && done && (
          <div className="rise mt-8 flex flex-wrap items-center gap-5">
            <span ref={iconRef} className={`block transition-opacity duration-200 ${hideIcon ? 'opacity-0' : 'opacity-100'}`}>
              <PlatinumIcon className="h-24" />
            </span>
            <div>
              <p className="font-display text-3xl font-bold text-white">Platinum låst opp</p>
              <p className="mt-1 text-lg text-slate-300">{trophy?.total ? `Alle ${trophy.total} troféer` : 'Alle troféer'}</p>
              <p className="mt-1 text-sm font-semibold text-cyan-200">+1 i troféhylla</p>
            </div>
            <button type="button" onClick={onReplay} disabled={hideIcon} className="btn-ghost h-11 px-4 disabled:opacity-40">
              <Sparkles size={16} /> Spill av Platinum-øyeblikket
            </button>
          </div>
        )}
        {!platinum && trophy && done && (
          <p className="rise mt-8 text-lg text-slate-300">Troféer: {trophyLong(trophy)}</p>
        )}
        <div className="mt-10 flex flex-wrap gap-3">
          <button type="button" onClick={onBack} className="btn-ghost h-14 px-6 text-lg">
            <ArrowLeft size={20} /> Endre karakter
          </button>
          <button type="button" onClick={onNext} className="btn-primary h-14 px-7 text-lg">
            Se plasseringen <ChevronsUp size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Steg 4: topplista ---------- */
function RowBody({ game, score, rank, highlight, platinum }) {
  const info = platformInfo(game.platform);
  return (
    <>
      <span
        className={`w-9 shrink-0 text-center font-display text-2xl font-bold tabular-nums sm:w-11 ${
          highlight ? 'text-cyan-300' : rank <= 3 ? 'text-white' : 'text-slate-400'
        }`}
      >
        {rank}
      </span>
      <Cover cover={game.cover} title={game.title} className="w-12 shrink-0 rounded-lg ring-1 ring-white/10" />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[17px] font-semibold ${highlight ? 'text-cyan-100' : 'text-white'}`}>{game.title}</span>
        <span className="block truncate text-[13px] text-slate-400">
          {[info.short, fmtMonth(game.completedDate, true)].filter(Boolean).join(' · ')}
        </span>
      </span>
      {platinum && <PlatinumIcon className="h-9" />}
      <span className={`w-14 shrink-0 text-right font-display text-2xl font-bold tabular-nums ${highlight ? 'text-cyan-300' : 'text-white'}`}>
        {fmtScore(score)}
      </span>
    </>
  );
}

const easeInOutSine = (k) => -(Math.cos(Math.PI * k) - 1) / 2;

/**
 * Spillet glir inn nederst på lista, og dras så jevnt oppover gjennom den:
 * radene det passerer skyves ned, og kameraet følger med. Sakte start,
 * fart i midten og sakte inn mot riktig plass, så en liten landing.
 */
function Board({ game, score, others }) {
  const target = others.filter((o) => o.s >= score).length;
  const start = others.length;
  const steps = start - target;
  const instant = reduceMotion();
  const [y, setY] = useState((instant ? target : start) * ROW);
  const [phase, setPhase] = useState(instant ? 'done' : 'enter');
  const boxRef = useRef(null);

  const follow = (yy) => {
    const box = boxRef.current;
    if (box) box.scrollTop = Math.max(0, yy - box.clientHeight / 2 + ROW / 2);
  };

  useEffect(() => {
    follow((instant ? target : start) * ROW);
    if (instant) return undefined;
    let raf = 0;
    const duration = Math.min(9000, Math.max(2400, 1300 + steps * 380));
    const startY = start * ROW;
    const endY = target * ROW;
    const t = setTimeout(() => {
      if (steps === 0) {
        setPhase('done');
        return;
      }
      setPhase('climb');
      const t0 = performance.now();
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / duration);
        const yy = startY + (endY - startY) * easeInOutSine(k);
        setY(yy);
        follow(yy);
        if (k < 1) raf = requestAnimationFrame(tick);
        else setPhase('done');
      };
      raf = requestAnimationFrame(tick);
    }, 1300);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cur = Math.min(start, Math.max(target, Math.round(y / ROW)));
  const done = phase === 'done';
  const scores = [...others.map((o) => o.s), score];
  const finalRank = rankOf(score, scores);
  const tied = others.some((o) => o.s === score);
  const result = finalRank === 1 && !tied ? 'Ny førsteplass!' : tied ? `Delt ${finalRank}. plass` : `${finalRank}. plass`;
  const visible = Math.min(others.length + 1, 8);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-lg font-semibold text-cyan-300">Topplista · {game.title}</p>
          <h2 className="mt-1 font-display text-[clamp(2.2rem,5.5vw,4rem)] font-bold leading-[1.05] tracking-tight text-white" aria-live="polite">
            {done ? result : `Plass ${cur + 1}`}
          </h2>
        </div>
        <p className="text-slate-400">{others.length + 1} fullførte spill</p>
      </div>
      <div
        ref={boxRef}
        className="no-scrollbar relative -mx-5 mt-5 overflow-y-auto px-5 py-3"
        style={{ height: `min(60vh, ${visible * ROW + 16}px)` }}
      >
        <div className="relative" style={{ height: (others.length + 1) * ROW - 8 }}>
          {others.map((o, i) => {
            const idx = i < cur ? i : i + 1;
            return (
              <div
                key={o.g.id}
                className="absolute inset-x-0 top-0 flex h-[68px] items-center gap-3 rounded-2xl bg-white/[0.035] px-3 ring-1 ring-inset ring-white/[0.06] transition-transform duration-[380ms] ease-out sm:gap-4 sm:px-4"
                style={{ transform: `translateY(${idx * ROW}px)` }}
              >
                <RowBody game={o.g} score={o.s} rank={done ? rankOf(o.s, scores) : idx + 1} platinum={o.g.platinum} />
              </div>
            );
          })}
          <div className="absolute inset-x-0 top-0 z-10" style={{ transform: `translateY(${y}px)` }}>
            <div
              className={`flex h-[68px] items-center gap-3 rounded-2xl bg-ink-750 px-3 sm:gap-4 sm:px-4 ${
                phase === 'enter' ? 'drop-in glow-pulse' : phase === 'climb' ? 'lifted' : 'land glow-pulse'
              }`}
            >
              <RowBody game={game} score={score} rank={done ? finalRank : cur + 1} highlight platinum={game.platinum} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------- Hovedkomponent ---------- */
export default function CompletionShow({ game, games, onClose, onSave }) {
  const rootRef = useRef(null);
  const [step, setStep] = useState('details');
  const [ci, setCi] = useState(0);
  const [replay, setReplay] = useState(0);
  const [confirmClose, setConfirmClose] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [moment, setMoment] = useState(false);
  const [sound, setSound] = useState(soundOn);
  const momentShown = useRef(false);
  const platIconRef = useRef(null);
  const [d, setD] = useState(() => ({
    hours: game.hours || '',
    completedDate: thisMonth(),
    trophiesEarned: game.trophiesEarned ?? '',
    trophiesTotal: game.trophiesTotal ?? '',
    platinum: game.platinum,
  }));
  const [ratings, setRatings] = useState(() => ({ ...game.ratings }));
  const setRating = (k, v) => setRatings((r) => ({ ...r, [k]: v }));

  const total = totalScore(ratings);
  const finalGame = useMemo(
    () =>
      normalizeGame({
        ...game,
        status: 'completed',
        completedDate: d.completedDate,
        hours: d.hours === '' ? 0 : d.hours,
        trophiesEarned: d.trophiesEarned === '' ? null : d.trophiesEarned,
        trophiesTotal: d.trophiesTotal === '' ? null : d.trophiesTotal,
        platinum: d.platinum,
        ratings,
        sample: false,
        updatedAt: Date.now(),
      }),
    [game, d, ratings],
  );
  const trophy = trophyInfo(finalGame);
  const others = useMemo(() => rankGames(games, game.id), [games, game.id]);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    rootRef.current?.focus();
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, []);

  const toggleFullscreen = () => {
    try {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      else rootRef.current?.requestFullscreen?.().catch(() => {});
    } catch {
      /* fullskjerm er ikke tillatt her */
    }
  };

  const go = (s) => {
    setStep(s);
    rootRef.current?.querySelector('[data-scroll]')?.scrollTo({ top: 0 });
  };

  const save = async () => {
    setSaving(true);
    setError('');
    const scores = [...others.map((o) => o.s), total];
    const rank = rankOf(total, scores);
    const tied = others.some((o) => o.s === total);
    // «+1» på Troféhylla i menyen for nye Platinum. Settes før lagringen, fordi siden kan lastes på nytt etterpå.
    const newPlat = finalGame.platinum && !game.platinum;
    if (newPlat) markNewTrophy();
    try {
      await onSave(finalGame, { rankText: tied ? `delt ${rank}. plass` : `${rank}. plass` });
    } catch (e) {
      if (newPlat) clearNewTrophy();
      setError(e.message || 'Kunne ikke lagre. Prøv igjen.');
      setSaving(false);
    }
  };

  const close = () => {
    if (step === 'details' || confirmClose) onClose();
    else setConfirmClose(true);
  };

  const stepIdx = STEPS.indexOf(step);

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Fullført: ${game.title}`}
      className="fixed inset-0 z-[70] flex flex-col bg-ink-950 text-white outline-none"
    >
      <Backdrop cover={game.cover} title={game.title} />

      <div className="relative z-10 flex items-center gap-3 border-b border-white/[0.06] px-4 py-3 sm:px-8">
        <BrandMark />
        <ol className="ml-4 hidden items-center gap-1.5 md:flex" aria-label="Steg">
          {STEP_LABELS.map((l, i) => (
            <li
              key={l}
              aria-current={i === stepIdx ? 'step' : undefined}
              className={`rounded-full px-3 py-1 text-sm ${
                i === stepIdx ? 'bg-cyan-400/15 text-cyan-200 ring-1 ring-inset ring-cyan-400/40' : i < stepIdx ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              {l}
            </li>
          ))}
        </ol>
        <div className="ml-auto flex items-center gap-2">
          {confirmClose && (
            <span className="hidden text-sm text-slate-300 sm:inline">Lukke uten å lagre? Trykk igjen.</span>
          )}
          <button
            type="button"
            onClick={() => {
              setSound(!sound);
              setSoundOn(!sound);
            }}
            aria-pressed={sound}
            aria-label={sound ? 'Lyd på' : 'Lyd av'}
            title={sound ? 'Lyd på (Platinum-øyeblikket)' : 'Lyd av (Platinum-øyeblikket)'}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.06] text-slate-200 hover:bg-white/10 hover:text-white"
          >
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={fullscreen ? 'Avslutt fullskjerm' : 'Fullskjerm'}
            title={fullscreen ? 'Avslutt fullskjerm' : 'Fullskjerm (fint på stream)'}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.06] text-slate-200 hover:bg-white/10 hover:text-white"
          >
            {fullscreen ? <Minimize size={18} /> : <Expand size={18} />}
          </button>
          <button
            type="button"
            onClick={close}
            aria-label={confirmClose ? 'Bekreft: lukk uten å lagre' : 'Lukk uten å lagre'}
            className={`grid h-11 w-11 place-items-center rounded-full ${
              confirmClose ? 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/50' : 'bg-white/[0.06] text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <div data-scroll className="relative flex-1 overflow-y-auto">
        {step === 'details' && <Details game={game} d={d} setD={setD} onNext={() => go('rate')} />}
        {step === 'rate' && (
          <Rate
            ci={ci}
            ratings={ratings}
            setRating={setRating}
            onBack={() => (ci > 0 ? setCi(ci - 1) : go('details'))}
            onNext={() => (ci < CRITERIA.length - 1 ? setCi(ci + 1) : go('reveal'))}
          />
        )}
        {step === 'reveal' && (
          <Reveal
            game={game}
            total={total}
            ratings={ratings}
            platinum={d.platinum}
            trophy={trophy}
            onBack={() => {
              setCi(CRITERIA.length - 1);
              go('rate');
            }}
            onNext={() => go('board')}
            onRevealed={() => {
              if (d.platinum && !momentShown.current) {
                momentShown.current = true;
                setMoment(true);
              }
            }}
            iconRef={platIconRef}
            hideIcon={moment}
            onReplay={() => setMoment(true)}
          />
        )}
        {step === 'board' && (
          <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8 lg:py-12">
            <Board key={replay} game={finalGame} score={total} others={others} />
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => setReplay((n) => n + 1)} className="btn-ghost h-14 px-6 text-lg">
                <RotateCcw size={18} /> Spill av igjen
              </button>
              <button type="button" onClick={() => go('reveal')} className="btn-ghost h-14 px-6 text-lg">
                <ArrowLeft size={20} /> Tilbake
              </button>
              <button type="button" onClick={save} disabled={saving} className="btn-primary h-14 px-7 text-lg sm:ml-auto">
                {saving ? 'Lagrer …' : 'Lagre i loggen'}
              </button>
            </div>
            {error && (
              <p className="mt-4 text-rose-300" role="alert">
                {error}
              </p>
            )}
          </div>
        )}
      </div>

      {moment && (
        <PlatinumMoment
          title={game.title}
          trophies={trophy?.total}
          getTarget={() => platIconRef.current}
          onDone={() => setMoment(false)}
        />
      )}
    </div>
  );
}
