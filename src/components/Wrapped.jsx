import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize, Minimize, Pause, Play, RotateCcw, X } from 'lucide-react';
import Cover, { coverVars, useCoverColor } from './Cover';
import { PlatinumIcon } from './Platinum';
import { Confetti, ShareButton } from './miniShared';
import { CYAN } from '../lib/coverColor';
import { MONTH_NAMES, fmtHours, fmtInt, fmtScore, scoreLabel } from '../lib/format';
import { computeWrapped, defaultWrappedYear, wrappedYears, yearIsOver, WRAPPED_FROM } from '../lib/wrapped';
import { CHANNEL } from '../lib/constants';

const AUTO_MS = 8000;
const reduce = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const monthLower = (i) => MONTH_NAMES[i].toLowerCase();
const monthOf = (g) => Number(g.completedDate.slice(5, 7)) - 1;
const comma = (n, d = 1) => n.toFixed(d).replace('.', ',');

function useCount(target, dur = 1400, delay = 250) {
  const [v, setV] = useState(() => (reduce() ? target : 0));
  useEffect(() => {
    if (reduce()) {
      setV(target);
      return undefined;
    }
    let raf = 0;
    const t0 = performance.now() + delay;
    const tick = (now) => {
      const k = Math.max(0, Math.min(1, (now - t0) / dur));
      setV(target * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, dur, delay]);
  return v;
}

/* ---------- Byggeklosser ---------- */
const d = (ms) => ({ animationDelay: `${ms}ms` });

function Kicker({ children, delay = 0 }) {
  return (
    <p className="rise text-[clamp(0.85rem,1.8vmin,1.1rem)] font-bold uppercase tracking-[0.28em] text-cyan-300" style={d(delay)}>
      {children}
    </p>
  );
}

function Big({ children, delay = 120, className = '' }) {
  return (
    <p
      className={`rise font-display font-extrabold leading-[0.9] tracking-tight ${className.includes('text-transparent') ? '' : 'text-white'} ${className}`}
      style={d(delay)}
    >
      {children}
    </p>
  );
}

function Line({ children, delay = 400, className = '' }) {
  return (
    <p className={`rise text-[clamp(1.05rem,2.6vmin,1.6rem)] leading-snug text-slate-200 ${className}`} style={d(delay)}>
      {children}
    </p>
  );
}

function GlowCover({ game, className = '', glow = 'cover-glow' }) {
  const { rgb, ready } = useCoverColor(game.cover, game.title);
  return (
    <div style={coverVars(rgb)} className={`relative ${className}`}>
      <span className={`${glow} ${ready ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true" />
      <Cover cover={game.cover} title={game.title} eager className="cover-ring relative rounded-2xl" />
    </div>
  );
}

/** Bakgrunn av cover som glir sakte. */
function Mosaic({ games, opacity = 0.14 }) {
  if (!games.length) return null;
  const tiles = Array.from({ length: 36 }, (_, i) => games[i % games.length]);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true" style={{ opacity }}>
      <div className="wrapped-drift absolute -inset-[30%] grid rotate-[-12deg] grid-cols-6 gap-4">
        {tiles.map((g, i) => (
          <Cover key={i} cover={g.cover} title={g.title} className="rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

/* ---------- Lysbildene ---------- */
function Intro({ w, years, year, setYear }) {
  return (
    <div className="relative grid flex-1 place-items-center text-center">
      <div>
        <Kicker>Thorsno Wrapped</Kicker>
        <Big className="wrapped-gradient mt-2 text-[clamp(6rem,24vmin,17rem)] text-transparent">{year}</Big>
        <Line delay={350} className="mt-4">
          {yearIsOver(year) ? 'Året i spill, oppsummert' : 'Året så langt, oppsummert'} for {CHANNEL.name}
        </Line>
        {years.length > 1 && (
          <div className="rise mt-8 flex flex-wrap justify-center gap-2" style={d(550)}>
            {years.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setYear(y)}
                aria-pressed={y === year}
                className={`rounded-full px-4 py-1.5 font-display text-base font-bold ring-1 ring-inset transition ${
                  y === year ? 'bg-cyan-400 text-ink-950 ring-cyan-300' : 'text-slate-300 ring-white/20 hover:bg-white/10'
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        )}
        <p className="rise mt-10 text-[15px] text-slate-400" style={d(800)}>
          {w.count ? 'Trykk, eller bruk piltastene for å bla' : ''}
        </p>
      </div>
    </div>
  );
}

function Empty({ year, onClose }) {
  return (
    <div className="grid flex-1 place-items-center text-center">
      <div>
        <Kicker>Ingen fullførte spill</Kicker>
        <Big className="mt-3 text-[clamp(2.4rem,7vmin,4.5rem)]">{year} er fortsatt blankt</Big>
        <Line className="mx-auto mt-4 max-w-xl text-slate-300">Når et spill markeres som fullført i {year}, dukker det opp her.</Line>
        <button type="button" onClick={onClose} className="btn-primary rise mx-auto mt-8 h-12 px-5" style={d(600)}>
          Lukk
        </button>
      </div>
    </div>
  );
}

function CountSlide({ w }) {
  const n = useCount(w.count, 1100);
  const covers = w.done.slice(-12);
  return (
    <div className="grid flex-1 place-items-center text-center">
      <div className="w-full">
        <Kicker>Rulleteksten rullet</Kicker>
        <Big className="mt-3 text-[clamp(7rem,26vmin,18rem)] tabular-nums">{Math.round(n)}</Big>
        <Line delay={300} className="font-display text-[clamp(1.4rem,3.6vmin,2.4rem)] font-bold text-white">
          spill fullført i {w.year}
        </Line>
        <div className="mx-auto mt-8 flex max-w-5xl flex-wrap justify-center gap-3">
          {covers.map((g, i) => (
            <Cover
              key={g.id}
              cover={g.cover}
              title={g.title}
              eager
              className="rise w-[clamp(3.5rem,9vmin,6rem)] rounded-xl ring-1 ring-white/15"
              style={d(500 + i * 70)}
            />
          ))}
        </div>
        <Line delay={900} className="mx-auto mt-8 max-w-3xl text-slate-300">
          {w.count === 1
            ? `Det var ${w.first.title}, i ${monthLower(monthOf(w.first))}.`
            : `Først ut var ${w.first.title} i ${monthLower(monthOf(w.first))}. Sist var ${w.last.title} i ${monthLower(monthOf(w.last))}.`}
        </Line>
      </div>
    </div>
  );
}

function HoursSlide({ w }) {
  const h = useCount(w.hours, 1500);
  const days = w.hours / 24;
  return (
    <div className="grid flex-1 place-items-center text-center">
      <div>
        <Kicker>Tid brukt</Kicker>
        <Big className="mt-3 text-[clamp(6rem,24vmin,16rem)] tabular-nums">{fmtInt(h)}</Big>
        <Line delay={300} className="font-display text-[clamp(1.4rem,3.6vmin,2.4rem)] font-bold text-white">
          timer i spillene som ble fullført
        </Line>
        <div className="mx-auto mt-10 grid max-w-3xl gap-4 sm:grid-cols-2">
          <div className="rise rounded-3xl bg-white/[0.05] p-6 ring-1 ring-inset ring-white/10" style={d(700)}>
            <p className="font-display text-[clamp(2.2rem,6vmin,3.5rem)] font-extrabold text-cyan-300">{comma(days)}</p>
            <p className="text-lg text-slate-300">døgn i strekk</p>
          </div>
          <div className="rise rounded-3xl bg-white/[0.05] p-6 ring-1 ring-inset ring-white/10" style={d(850)}>
            <p className="font-display text-[clamp(2.2rem,6vmin,3.5rem)] font-extrabold text-cyan-300">
              {comma(w.hours / Math.max(1, w.done.filter((g) => g.hours > 0).length))}
            </p>
            <p className="text-lg text-slate-300">timer i snitt per spill</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function PlatinumSlide({ w }) {
  const n = w.plats.length;
  return (
    <div className="relative grid flex-1 place-items-center text-center">
      {n > 0 && <Confetti />}
      <div className="w-full">
        <Kicker>Platinum</Kicker>
        <div className="mx-auto mt-6 flex max-w-5xl flex-wrap items-end justify-center gap-[clamp(0.5rem,2vmin,1.5rem)]">
          {w.plats.map((g, i) => (
            <div key={g.id} className="wrapped-pop flex flex-col items-center" style={d(300 + i * 180)}>
              <PlatinumIcon className="h-[clamp(6rem,20vmin,12rem)]" />
            </div>
          ))}
        </div>
        <Big delay={300 + n * 180} className="mt-6 text-[clamp(3rem,10vmin,6.5rem)]">
          {n} Platinum
        </Big>
        <Line delay={500 + n * 180} className="mx-auto mt-4 max-w-4xl text-slate-300">
          {w.plats.map((g) => g.title).join(' · ')}
        </Line>
        {w.trophies > 0 && (
          <Line delay={700 + n * 180} className="mt-4 text-cyan-200">
            Til sammen {fmtInt(w.trophies)} troféer låst opp i spillene fra i år.
          </Line>
        )}
      </div>
    </div>
  );
}

function TopSlide({ w }) {
  const g = w.top;
  return (
    <div className="grid flex-1 items-center gap-[clamp(1.5rem,5vmin,4rem)] md:grid-cols-[minmax(0,auto)_minmax(0,1fr)]">
      <GlowCover game={g} className="rise mx-auto w-[min(64vw,52vh,440px)]" />
      <div className="text-center md:text-left">
        <Kicker delay={200}>Årets spill</Kicker>
        <Big delay={350} className="mt-3 text-[clamp(2.4rem,7.5vmin,5.5rem)]">
          {g.title}
        </Big>
        <div className="rise mt-6 flex items-center justify-center gap-4 md:justify-start" style={d(650)}>
          <span className="font-display text-[clamp(3.5rem,11vmin,7rem)] font-extrabold leading-none text-[rgb(var(--cover))]">
            {fmtScore(g.score)}
          </span>
          <span className="text-left">
            <span className="block font-display text-[clamp(1.2rem,3vmin,1.8rem)] font-bold text-white">{scoreLabel(g.score)}</span>
            <span className="block text-[clamp(0.95rem,2vmin,1.15rem)] text-slate-400">totalscore av 10</span>
          </span>
        </div>
        <Line delay={850} className="mt-5 text-slate-300">
          Høyest score av {w.done.filter((x) => x.score != null).length} spill med karakter i {w.year}.
        </Line>
      </div>
    </div>
  );
}

function CategoriesSlide({ w }) {
  return (
    <div className="grid flex-1 place-items-center">
      <div className="w-full">
        <div className="text-center">
          <Kicker>Kategorivinnerne</Kicker>
          <Big delay={150} className="mt-3 text-[clamp(2.2rem,6.5vmin,4.5rem)]">
            Best i hver kategori
          </Big>
        </div>
        <div className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5">
          {w.categories.map((c, i) => {
            const Icon = c.icon;
            return (
              <div
                key={c.key}
                className={`rise rounded-3xl bg-white/[0.05] p-3 ring-1 ring-inset ring-white/10 sm:p-4 ${i === 4 ? 'sm:col-span-2 lg:col-span-1' : ''}`}
                style={d(350 + i * 140)}
              >
                <p className="flex items-center gap-2 text-[13px] font-semibold text-cyan-300 sm:text-sm">
                  <Icon size={16} className="shrink-0" /> <span className="truncate">{c.label}</span>
                </p>
                <div className="mt-3 flex items-center gap-3 lg:block">
                  <Cover cover={c.game.cover} title={c.game.title} eager className="w-16 shrink-0 rounded-xl ring-1 ring-white/10 lg:w-full" />
                  <div className="min-w-0 lg:mt-3">
                    <p className="line-clamp-2 font-semibold leading-snug text-white">{c.game.title}</p>
                    <p className="font-display text-2xl font-extrabold text-white">{fmtScore(c.value)}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MarathonSlide({ w }) {
  const items = [
    ['Maraton', 'Flest timer', w.longest],
    ['Sprint', 'Færrest timer', w.shortest],
  ].filter(([, , g]) => g);
  return (
    <div className="grid flex-1 place-items-center">
      <div className="w-full">
        <div className="text-center">
          <Kicker>Maraton og sprint</Kicker>
        </div>
        <div className={`mx-auto mt-8 grid max-w-5xl gap-8 ${items.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {items.map(([title, sub, g], i) => (
            <div key={title} className="rise text-center" style={d(200 + i * 300)}>
              <GlowCover game={g} glow="cover-glow cover-glow-sm" className="mx-auto w-[min(60vw,30vmin,300px)]" />
              <p className="mt-6 text-sm font-bold uppercase tracking-[0.2em] text-slate-400">
                {title} · {sub}
              </p>
              <p className="mt-1 font-display text-[clamp(1.4rem,3.6vmin,2.2rem)] font-bold text-white">{g.title}</p>
              <p className="font-display text-[clamp(2.6rem,8vmin,5rem)] font-extrabold leading-none text-cyan-300">{fmtHours(g.hours, true)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function GenresSlide({ w }) {
  const top = w.genres.slice(0, 5);
  const max = top[0]?.n || 1;
  const p = w.platforms[0];
  return (
    <div className="grid flex-1 place-items-center">
      <div className="w-full max-w-4xl">
        <div className="text-center">
          <Kicker>Sjangre</Kicker>
          <Big delay={150} className="mt-3 text-[clamp(2.2rem,6.5vmin,4.5rem)]">
            Favoritten var {top[0].name.toLowerCase()}
          </Big>
        </div>
        <ul className="mt-10 space-y-4">
          {top.map((g, i) => (
            <li key={g.name} className="rise" style={d(350 + i * 120)} title={`${g.name}: ${g.n} spill`}>
              <div className="flex items-baseline justify-between gap-4 text-[clamp(1rem,2.4vmin,1.35rem)]">
                <span className="font-semibold text-white">{g.name}</span>
                <span className="font-display font-bold tabular-nums text-slate-300">{g.n} spill</span>
              </div>
              <div className="mt-2 h-4 overflow-hidden rounded-full bg-white/[0.07]">
                <div
                  className={`wrapped-bar h-full rounded-full ${i === 0 ? 'bg-cyan-400 shadow-[0_0_18px_rgba(34,211,238,.6)]' : 'bg-cyan-400/45'}`}
                  style={{ width: `${(g.n / max) * 100}%`, ...d(450 + i * 120) }}
                />
              </div>
            </li>
          ))}
        </ul>
        {p && (
          <Line delay={1000} className="mt-8 text-center text-slate-300">
            Mest spilt på <b className="text-white">{p.name}</b>: {p.n} av {w.count} spill.
          </Line>
        )}
      </div>
    </div>
  );
}

function MonthsSlide({ w }) {
  const byHours = w.months.some((m) => m.hours > 0);
  const val = (m) => (byHours ? m.hours : m.n);
  const max = Math.max(1, ...w.months.map(val));
  const b = w.busiest;
  return (
    <div className="grid flex-1 place-items-center">
      <div className="w-full max-w-5xl">
        <div className="text-center">
          <Kicker>Måned for måned</Kicker>
          <Big delay={150} className="mt-3 text-[clamp(2.2rem,6.5vmin,4.5rem)]">
            Travleste måned: {MONTH_NAMES[b.month].toLowerCase()}
          </Big>
          <Line delay={300} className="mt-3 text-slate-300">
            {b.n} spill fullført i {monthLower(b.month)}
            {byHours ? `, med ${fmtHours(b.hours)} til sammen` : ''}.
          </Line>
        </div>
        <div className="mt-10 grid h-[clamp(11rem,34vmin,20rem)] grid-cols-12 items-end gap-[clamp(0.25rem,1.2vmin,0.9rem)]" role="img" aria-label={byHours ? 'Timer per måned' : 'Fullførte spill per måned'}>
          {w.months.map((m, i) => {
            const on = m.month === b.month;
            return (
              <div key={i} className="flex h-full flex-col items-center justify-end gap-2" title={`${MONTH_NAMES[i]}: ${m.n} spill, ${fmtHours(m.hours)}`}>
                {on && (
                  <span className="rise whitespace-nowrap font-display text-[clamp(0.8rem,2vmin,1.15rem)] font-bold text-cyan-200" style={d(900)}>
                    {byHours ? fmtHours(m.hours, true) : m.n}
                  </span>
                )}
                <div
                  className={`wrapped-grow w-full rounded-t-[4px] ${on ? 'bg-cyan-400 shadow-[0_0_20px_rgba(34,211,238,.55)]' : m.n ? 'bg-cyan-400/40' : 'bg-white/[0.06]'}`}
                  style={{ height: val(m) ? `${(val(m) / max) * 100}%` : '4px', ...d(400 + i * 60) }}
                />
                <span className={`text-[clamp(0.7rem,1.8vmin,0.95rem)] font-semibold ${on ? 'text-white' : 'text-slate-500'}`}>
                  {MONTH_NAMES[i].slice(0, 3)}
                </span>
              </div>
            );
          })}
        </div>
        <p className="rise mt-4 text-center text-[13px] text-slate-500" style={d(1100)}>
          {byHours ? 'Timer i spillene som ble fullført hver måned' : 'Antall spill fullført hver måned'}
        </p>
      </div>
    </div>
  );
}

function SummarySlide({ w, shareUrl, onRestart, onClose }) {
  const text = [
    `Thorsno Wrapped ${w.year}`,
    `🎮 ${w.count} spill fullført`,
    `⏱️ ${fmtInt(w.hours)} timer`,
    `🏆 ${w.plats.length} Platinum`,
    w.top ? `⭐ Årets spill: ${w.top.title} (${fmtScore(w.top.score)})` : null,
    shareUrl || null,
  ]
    .filter(Boolean)
    .join('\n');
  const stats = [
    ['Spill fullført', w.count],
    ['Timer', fmtInt(w.hours)],
    ['Platinum', w.plats.length],
    ['Snittscore', w.avg != null ? fmtScore(w.avg) : '–'],
  ];
  return (
    <div className="grid flex-1 place-items-center">
      <div className="rise w-full max-w-5xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-ink-800 via-ink-850 to-ink-950 p-5 shadow-[0_40px_120px_-40px_rgba(34,211,238,.35)] ring-1 ring-inset ring-white/10 sm:p-8">
        <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.28em] text-cyan-300">Thorsno Wrapped</p>
            <p className="wrapped-gradient font-display text-[clamp(4rem,12vmin,7rem)] font-extrabold leading-none text-transparent">{w.year}</p>
            <dl className="mt-6 grid grid-cols-2 gap-3">
              {stats.map(([label, value], i) => (
                <div key={label} className="rise rounded-2xl bg-white/[0.05] p-3 ring-1 ring-inset ring-white/10" style={d(200 + i * 100)}>
                  <dt className="text-[13px] text-slate-400">{label}</dt>
                  <dd className="font-display text-3xl font-extrabold tabular-nums text-white">{value}</dd>
                </div>
              ))}
            </dl>
            {w.top && (
              <p className="mt-4 text-[15px] text-slate-300">
                Årets spill: <b className="text-white">{w.top.title}</b> ({fmtScore(w.top.score)})
              </p>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {w.done.slice(0, 12).map((g, i) => (
              <Cover key={g.id} cover={g.cover} title={g.title} eager className="rise rounded-xl ring-1 ring-white/10" style={d(300 + i * 50)} />
            ))}
          </div>
        </div>
        <div className="mt-8 flex flex-wrap items-start justify-center gap-3 border-t border-white/10 pt-6">
          <ShareButton text={text} label="Del oppsummeringen" />
          <button type="button" onClick={onRestart} className="btn-ghost h-12 px-5">
            <RotateCcw size={18} /> Se igjen
          </button>
          <button type="button" onClick={onClose} className="btn-ghost h-12 px-5">
            Lukk
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Visningen ---------- */
function parseYear() {
  const m = window.location.hash.match(/^#wrapped-(\d{4})$/);
  return m ? Number(m[1]) : null;
}

export default function Wrapped({ games, shareUrl, onClose }) {
  const years = useMemo(() => wrappedYears(games), [games]);
  const [year, setYearState] = useState(() => parseYear() || defaultWrappedYear(games));
  const w = useMemo(() => computeWrapped(games, year), [games, year]);
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(false);
  const [full, setFull] = useState(false);
  const root = useRef(null);
  const topColor = useCoverColor(w.top?.cover ?? '', w.top?.title ?? '');

  const setYear = (y) => {
    setYearState(y);
    setI(0);
    try {
      window.history.replaceState(null, '', `#wrapped-${y}`);
    } catch {
      /* ikke kritisk */
    }
  };

  const slides = useMemo(() => {
    if (!w.count) return ['intro', 'empty'];
    const list = ['intro', 'count', 'hours'];
    if (w.plats.length || w.trophies) list.push('platinum');
    if (w.top) list.push('top');
    if (w.categories.length >= 3) list.push('categories');
    if (w.longest) list.push('marathon');
    if (w.genres.length) list.push('genres');
    if (w.busiest) list.push('months');
    list.push('summary');
    return list;
  }, [w]);
  const last = slides.length - 1;
  const cur = slides[Math.min(i, last)];

  const next = () => setI((x) => Math.min(last, x + 1));
  const prev = () => setI((x) => Math.max(0, x - 1));

  useEffect(() => {
    if (i >= last) setAuto(false);
  }, [i, last]);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    root.current?.focus();
    const onFs = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (['ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && e.target.tagName !== 'BUTTON')) {
        e.preventDefault();
        next();
      } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        prev();
      } else if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.current?.requestFullscreen();
    } catch {
      /* fullskjerm er ikke tillatt her */
    }
  };

  const onStageClick = (e) => {
    if (e.target.closest('button, a, input, select, textarea')) return;
    if (e.clientX < window.innerWidth * 0.3) prev();
    else next();
  };

  const accent = cur === 'top' && topColor.fromCover ? topColor.rgb : CYAN;

  const render = () => {
    switch (cur) {
      case 'intro':
        return <Intro w={w} years={years} year={year} setYear={setYear} />;
      case 'empty':
        return <Empty year={year} onClose={onClose} />;
      case 'count':
        return <CountSlide w={w} />;
      case 'hours':
        return <HoursSlide w={w} />;
      case 'platinum':
        return <PlatinumSlide w={w} />;
      case 'top':
        return <TopSlide w={w} />;
      case 'categories':
        return <CategoriesSlide w={w} />;
      case 'marathon':
        return <MarathonSlide w={w} />;
      case 'genres':
        return <GenresSlide w={w} />;
      case 'months':
        return <MonthsSlide w={w} />;
      default:
        return <SummarySlide w={w} shareUrl={shareUrl} onRestart={() => setI(0)} onClose={onClose} />;
    }
  };

  return (
    <div
      ref={root}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Thorsno Wrapped ${year}`}
      style={coverVars(accent)}
      className="fixed inset-0 z-[60] overflow-hidden bg-ink-950 text-white outline-none"
    >
      {/* Bakgrunn */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="wrapped-blob absolute -left-[15%] -top-[20%] h-[70vmax] w-[70vmax] rounded-full bg-[rgb(var(--cover)/0.16)] blur-[110px] transition-colors duration-1000" />
        <div className="wrapped-blob-2 absolute -bottom-[25%] -right-[15%] h-[60vmax] w-[60vmax] rounded-full bg-[rgba(56,189,248,.10)] blur-[120px]" />
      </div>
      {(cur === 'intro' || cur === 'summary') && <Mosaic games={w.done} opacity={cur === 'intro' ? 0.16 : 0.07} />}

      {/* Fremdrift og knapper */}
      <div className="absolute inset-x-0 top-0 z-10 px-3 pt-3 sm:px-5 sm:pt-4">
        <div className="flex gap-1.5" aria-hidden="true">
          {slides.map((s, k) => (
            <span key={s} className="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
              {k < i || (k === i && !auto) ? (
                <span className="block h-full w-full rounded-full bg-white/90" />
              ) : k === i ? (
                <span
                  key={`fill-${i}`}
                  className="wrapped-fill block h-full w-full origin-left rounded-full bg-white/90"
                  style={{ animationDuration: `${AUTO_MS}ms` }}
                  onAnimationEnd={next}
                />
              ) : null}
            </span>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="font-display text-sm font-bold text-slate-300">
            <span className="hidden sm:inline">Thorsno Wrapped </span>
            {year} · {Math.min(i, last) + 1}/{slides.length}
          </span>
          <span className="flex gap-1.5">
            {slides.length > 2 && (
              <button
                type="button"
                onClick={() => setAuto((a) => !a)}
                aria-pressed={auto}
                aria-label="Autospill"
                title="Blar automatisk videre hvert 8. sekund"
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-inset transition ${
                  auto ? 'bg-cyan-400 text-ink-950 ring-cyan-300' : 'bg-white/[0.06] text-slate-200 ring-white/10 hover:bg-white/10'
                }`}
              >
                {auto ? <Pause size={16} /> : <Play size={16} />} <span className="hidden sm:inline">Autospill</span>
              </button>
            )}
            {document.fullscreenEnabled && (
              <button
                type="button"
                onClick={toggleFull}
                aria-label={full ? 'Avslutt fullskjerm' : 'Fullskjerm'}
                className="grid h-10 w-10 place-items-center rounded-xl bg-white/[0.06] text-slate-200 ring-1 ring-inset ring-white/10 hover:bg-white/10"
              >
                {full ? <Minimize size={17} /> : <Maximize size={17} />}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Lukk Wrapped"
              className="grid h-10 w-10 place-items-center rounded-xl bg-white/[0.06] text-slate-200 ring-1 ring-inset ring-white/10 hover:bg-white/10"
            >
              <X size={18} />
            </button>
          </span>
        </div>
      </div>

      {/* Lysbildet */}
      <div className="absolute inset-0 top-[5.5rem] overflow-y-auto px-5 pb-8 sm:px-10" onClick={onStageClick}>
        <div key={`${year}-${cur}`} className="wrapped-in mx-auto flex min-h-full w-full max-w-6xl flex-col">
          {render()}
        </div>
      </div>
    </div>
  );
}

/** Banner på Forsiden. */
export function WrappedBanner({ games, onOpen }) {
  const year = defaultWrappedYear(games);
  const w = useMemo(() => computeWrapped(games, year), [games, year]);
  if (year < WRAPPED_FROM || !w.count) return null;
  const covers = w.done.slice(-3).reverse();
  return (
    <section className="wrap pt-10" aria-label={`Thorsno Wrapped ${year}`}>
      <button
        type="button"
        onClick={onOpen}
        className="group relative flex w-full flex-wrap items-center gap-5 overflow-hidden rounded-3xl bg-gradient-to-br from-ink-800 to-ink-850 p-5 text-left ring-1 ring-inset ring-cyan-400/30 transition hover:ring-cyan-400/60 sm:flex-nowrap sm:p-6"
      >
        <span className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl transition group-hover:bg-cyan-400/30" aria-hidden="true" />
        <span className="relative flex shrink-0 items-center">
          {covers.map((g, k) => (
            <Cover
              key={g.id}
              cover={g.cover}
              title={g.title}
              className={`w-16 rounded-xl ring-2 ring-ink-850 sm:w-20 ${k ? '-ml-8' : ''}`}
              style={{ transform: `rotate(${(k - 1) * 7}deg)`, zIndex: 3 - k }}
            />
          ))}
        </span>
        <span className="relative min-w-0 flex-1">
          <span className="block text-[13px] font-bold uppercase tracking-[0.22em] text-cyan-300">{yearIsOver(year) ? 'Årsoppsummering' : 'Året så langt'}</span>
          <span className="mt-1 block font-display text-2xl font-bold text-white sm:text-3xl">Thorsno Wrapped {year}</span>
          <span className="mt-1 block text-[15px] text-slate-300">
            {w.count} spill fullført, {fmtInt(w.hours)} timer og {w.plats.length} Platinum.
          </span>
        </span>
        <span className="btn-primary relative h-12 shrink-0 px-5">
          <Play size={18} /> Se Wrapped
        </span>
      </button>
    </section>
  );
}
