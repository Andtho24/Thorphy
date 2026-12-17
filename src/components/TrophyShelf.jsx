import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Percent, Play, Timer, Trophy } from 'lucide-react';
import Cover, { SharpCover, coverVars, useCoverColor } from './Cover';
import { PLATINUM_URL, PlatinumIcon } from './Platinum';
import { usePointerLight } from './Holo';
import TrophyInspect from './TrophyInspect';
import { fmtHours, fmtInt, fmtMonth, trophyInfo } from '../lib/format';

/*
 * Troféhylla som vitrineskap: ett glasskap per år. Lysstripene tennes rad for
 * rad når skapet kommer til syne, hvert trofé har en lyskjegle i coverets farge
 * og et speilbilde i glasshylla, og troféene vipper i 3D mot musa.
 * Lys er en belønning: skapene lyser sterkere jo flere Platinum du har.
 * Spill du spiller nå, står som glassilhuetter som fylles med lys nedenfra.
 * Trykk på et trofé for visningsmodus (TrophyInspect).
 */

const byDateDesc = (a, b) => (b.completedDate || '').localeCompare(a.completedDate || '') || a.title.localeCompare(b.title, 'nb');
const MASK = { '--trophy-mask': `url(${PLATINUM_URL})` };
const TROPHY_H = 'h-[118px] sm:h-[140px]';

function useColumns() {
  const get = () => (window.matchMedia('(min-width: 1024px)').matches ? 5 : window.matchMedia('(min-width: 640px)').matches ? 3 : 2);
  const [cols, setCols] = useState(get);
  useEffect(() => {
    const mqs = ['(min-width: 1024px)', '(min-width: 640px)'].map((q) => window.matchMedia(q));
    const on = () => setCols(get());
    mqs.forEach((m) => m.addEventListener('change', on));
    return () => mqs.forEach((m) => m.removeEventListener('change', on));
  }, []);
  return cols;
}

const rowDelay = (index, cols) => ({ '--row-delay': `${Math.floor(index / cols) * 260}ms` });

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="rounded-2xl bg-ink-850/80 p-4 ring-1 ring-inset ring-white/[0.07]">
      <p className="flex items-center gap-1.5 text-[13px] text-slate-400">
        <Icon size={14} className="text-cyan-300" /> {label}
      </p>
      <p className="mt-1 truncate font-display text-2xl font-bold text-white">{value}</p>
      {sub && <p className="truncate text-[13px] text-slate-400">{sub}</p>}
    </div>
  );
}

/** Ett skap: metallramme, glassfront som speiler musa, og lys som tennes når skapet synes. */
function Cabinet({ label, lit, children }) {
  const light = usePointerLight();
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = light.ref.current;
    if (!el || !('IntersectionObserver' in window)) {
      setOn(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="shelf-frame" style={{ '--lit': lit }}>
      <div
        {...light}
        data-lit={on ? '' : undefined}
        role="list"
        aria-label={label}
        className="shelf-cabinet relative grid grid-cols-2 gap-x-2 overflow-hidden rounded-[22px] px-2 pt-6 sm:grid-cols-3 sm:px-4 lg:grid-cols-5"
      >
        {children}
        <span className="shelf-glass" aria-hidden="true" />
      </div>
    </div>
  );
}

function Plaque({ title, line, muted = false }) {
  return (
    <span className="relative flex h-[var(--board)] flex-col items-center justify-center px-2 text-center">
      <span className={`line-clamp-1 w-full text-[14px] font-semibold leading-tight ${muted ? 'text-slate-500' : 'text-white'}`}>{title}</span>
      <span className={`mt-0.5 line-clamp-1 w-full text-[12px] ${muted ? 'text-slate-600' : 'text-slate-400'}`}>{line}</span>
    </span>
  );
}

function Dust() {
  return (
    <span className="shelf-dust" aria-hidden="true">
      <i style={{ '--x': '34%', '--d': '0s' }} />
      <i style={{ '--x': '58%', '--d': '-3.2s' }} />
      <i style={{ '--x': '66%', '--d': '-6.1s' }} />
    </span>
  );
}

function PlatinumSlot({ game, index, cols, hidden, onInspect }) {
  const { rgb } = useCoverColor(game.cover, game.title);
  const light = usePointerLight();
  const trophyRef = useRef(null);
  const date = game.completedDate ? fmtMonth(game.completedDate) : 'Uten dato';
  const line = [date, game.hours > 0 ? fmtHours(game.hours, true) : null].filter(Boolean).join(' · ');
  return (
    <div role="listitem" className="shelf-slot relative" style={{ ...rowDelay(index, cols), ...coverVars(rgb), ...MASK }}>
      <span className="shelf-led" aria-hidden="true" />
      <button
        type="button"
        {...light}
        onClick={() => onInspect(game.id, trophyRef.current)}
        aria-label={`${game.title}, Platinum ${date}. Vis frem`}
        className="tilt group relative flex h-[var(--row)] w-full flex-col rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <span className="relative flex flex-1 items-end justify-center">
          <span className="shelf-cone" aria-hidden="true" />
          <Dust />
          <SharpCover
            cover={game.cover}
            title={game.title}
            className="absolute bottom-1 left-[calc(50%-4.6rem)] w-[4.25rem] -rotate-[9deg] rounded-lg shadow-[0_10px_24px_-8px_rgba(0,0,0,.9)] ring-1 ring-white/15 transition duration-300 group-hover:-rotate-[13deg] sm:left-[calc(50%-5.2rem)] sm:w-[5rem]"
          />
          <span
            ref={trophyRef}
            data-trophy-id={game.id}
            className={`trophy-tilt relative ml-8 block transition-opacity duration-200 ${hidden ? 'opacity-0' : ''}`}
          >
            <PlatinumIcon className={`block ${TROPHY_H}`} />
            <span className="trophy-sheen" aria-hidden="true" />
          </span>
        </span>
        <span className="relative block">
          <span className="shelf-reflection" aria-hidden="true">
            <PlatinumIcon className={`block ${TROPHY_H}`} glow={false} />
          </span>
          <Plaque title={game.title} line={line} />
        </span>
      </button>
    </div>
  );
}

/** Spill du spiller nå: en glassilhuett som fylles med lys nedenfra. */
function GhostSlot({ game, info, index, cols, onOpen }) {
  const { rgb } = useCoverColor(game.cover, game.title);
  const light = usePointerLight();
  const line = info.total ? `${info.pct} % · ${info.earned} av ${info.total}` : `${info.pct} %`;
  return (
    <div
      role="listitem"
      className="shelf-slot relative"
      style={{ ...rowDelay(index, cols), ...coverVars(rgb), ...MASK, '--fill-top': `${100 - info.pct}%` }}
    >
      <span className="shelf-led shelf-led-dim" aria-hidden="true" />
      <button
        type="button"
        {...light}
        onClick={() => onOpen(game.id)}
        aria-label={`Neste: ${game.title}, ${info.pct} prosent av troféene. Vis detaljer`}
        className="tilt group relative flex h-[var(--row)] w-full flex-col rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <span className="relative flex flex-1 items-end justify-center">
          <span className="trophy-tilt relative block">
            <PlatinumIcon className={`trophy-ghost block ${TROPHY_H}`} glow={false} />
            <span className="absolute inset-0" style={{ clipPath: `inset(${100 - info.pct}% 0 0 0)` }}>
              <PlatinumIcon className={`block ${TROPHY_H}`} />
            </span>
            <span className="fill-line" aria-hidden="true" />
          </span>
          <span className="absolute right-3 top-3 rounded-full bg-ink-950/80 px-2 py-0.5 font-display text-sm font-bold tabular-nums text-cyan-200 ring-1 ring-inset ring-cyan-400/30">
            {info.pct} %
          </span>
        </span>
        <Plaque title={`Neste: ${game.title}`} line={line} />
      </button>
    </div>
  );
}

function EmptySlot({ index, cols, first }) {
  return (
    <div role="listitem" className="shelf-slot relative" style={rowDelay(index, cols)}>
      <span className="shelf-led shelf-led-dim" aria-hidden="true" />
      <div className="flex h-[var(--row)] flex-col">
        <span className="flex flex-1 items-end justify-center">
          <PlatinumIcon className={`trophy-empty block ${TROPHY_H}`} glow={false} />
        </span>
        <Plaque title="Ledig plass" line={first ? 'Den første får æresplassen' : 'Venter på neste Platinum'} muted />
      </div>
    </div>
  );
}

export default function TrophyShelf({ games, editMode, onOpen }) {
  const cols = useColumns();
  const [inspect, setInspect] = useState(null);

  const data = useMemo(() => {
    const plats = games.filter((g) => g.platinum).sort(byDateDesc);
    const thisYear = String(new Date().getFullYear());
    const years = new Map();
    for (const g of plats) {
      const y = g.completedDate ? g.completedDate.slice(0, 4) : 'Uten dato';
      if (!years.has(y)) years.set(y, []);
      years.get(y).push(g);
    }
    const ghosts = games
      .filter((g) => g.status === 'playing' && !g.platinum)
      .map((g) => ({ game: g, info: trophyInfo(g) }))
      .filter(({ info }) => info && info.pct < 100);
    if (!years.has(thisYear) && (ghosts.length || !plats.length)) years.set(thisYear, []);
    const groups = [...years.entries()].sort(([a], [b]) => (a === 'Uten dato' ? 1 : b === 'Uten dato' ? -1 : b.localeCompare(a)));
    const order = groups.flatMap(([, list]) => list);
    const completed = games.filter((g) => g.status === 'completed').length;
    const hours = plats.reduce((s, g) => s + (Number(g.hours) || 0), 0);
    const fastest = plats.filter((g) => g.hours > 0).sort((a, b) => a.hours - b.hours)[0];
    const newest = plats.find((g) => g.completedDate);
    return { plats, groups, ghosts, order, thisYear, completed, hours, fastest, newest };
  }, [games]);

  const { plats, groups, ghosts, order, thisYear, completed, hours, fastest, newest } = data;
  // Lys er en belønning: svakt med få Platinum, fullt fra 20.
  const lit = (0.35 + 0.65 * Math.min(1, plats.length / 20)).toFixed(3);
  const activeId = inspect ? order[inspect.index]?.id : null;

  const openInspect = (id, el) => {
    const index = order.findIndex((g) => g.id === id);
    if (index >= 0) setInspect({ index, origin: el?.getBoundingClientRect() ?? null });
  };
  const showcase = () => {
    const el = document.querySelector(`[data-trophy-id="${CSS.escape(order[0].id)}"]`);
    openInspect(order[0].id, el);
  };
  const closeInspect = (id) => {
    setInspect(null);
    const el = document.querySelector(`[data-trophy-id="${CSS.escape(id)}"]`);
    el?.closest('button')?.focus({ preventScroll: true });
  };

  return (
    <section aria-labelledby="shelf-title">
      <div className="relative isolate overflow-hidden border-b border-white/[0.06]">
        <div
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(50%_90%_at_80%_0%,rgba(34,211,238,.14),transparent_65%),radial-gradient(40%_70%_at_5%_10%,rgba(125,211,252,.08),transparent_65%)]"
          aria-hidden="true"
        />
        <div className="wrap pb-8 pt-10 lg:pb-10 lg:pt-14">
          <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6">
            <div>
              <h1 id="shelf-title" className="font-display text-[clamp(2.2rem,5vw,3.5rem)] font-bold leading-[1.05] tracking-tight text-white">
                Troféhylla
              </h1>
              <p className="mt-3 max-w-xl text-[17px] text-slate-300">Alle Platinum-troféene, samlet i ett skap. Trykk på et trofé for å vise det frem.</p>
              {plats.length > 0 && (
                <button type="button" onClick={showcase} className="btn-ghost mt-5">
                  <Play size={17} /> Vis frem samlingen
                </button>
              )}
            </div>
            <div className="flex items-center gap-4">
              <PlatinumIcon className="h-20" />
              <p className="font-display text-6xl font-extrabold tabular-nums text-white">
                {plats.length}
                <span className="block text-base font-semibold text-slate-400">Platinum</span>
              </p>
            </div>
          </div>
          {plats.length > 0 && (
            <div className="mx-auto mt-8 grid max-w-6xl grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat icon={Clock} label="Timer til sammen" value={fmtInt(hours)} sub="i spill med Platinum" />
              <Stat
                icon={Percent}
                label="Av fullførte spill"
                value={`${completed ? Math.round((plats.length / completed) * 100) : 0} %`}
                sub={`${plats.length} av ${completed} fullførte`}
              />
              <Stat icon={Timer} label="Raskeste Platinum" value={fastest ? fmtHours(fastest.hours, true) : '–'} sub={fastest?.title} />
              <Stat icon={Trophy} label="Nyeste" value={newest ? fmtMonth(newest.completedDate, true) : '–'} sub={newest?.title} />
            </div>
          )}
        </div>
      </div>

      <div className="wrap py-10 lg:py-12">
        <div className="mx-auto max-w-6xl space-y-12">
          {groups.map(([year, list]) => {
            const isNow = year === thisYear;
            const extra = isNow ? ghosts : [];
            const count = list.length + extra.length;
            const empties = isNow ? (count === 0 ? cols : (cols - (count % cols)) % cols) : 0;
            let i = 0;
            return (
              <div key={year}>
                <h2 className="mb-4 flex flex-wrap items-baseline gap-x-3 font-display text-2xl font-bold text-white">
                  {year}
                  <span className="text-base font-semibold text-slate-400">{list.length} Platinum</span>
                  {extra.length > 0 && <span className="text-base font-semibold text-cyan-300/80">{extra.length} på vei</span>}
                </h2>
                <Cabinet label={`Platinum ${year}`} lit={lit}>
                  {list.map((g) => (
                    <PlatinumSlot key={g.id} game={g} index={i++} cols={cols} hidden={g.id === activeId} onInspect={openInspect} />
                  ))}
                  {extra.map(({ game, info }) => (
                    <GhostSlot key={game.id} game={game} info={info} index={i++} cols={cols} onOpen={onOpen} />
                  ))}
                  {Array.from({ length: empties }, (_, k) => (
                    <EmptySlot key={`tom-${k}`} index={i++} cols={cols} first={!plats.length && k === 0} />
                  ))}
                </Cabinet>
              </div>
            );
          })}
        </div>
      </div>

      {inspect && order[inspect.index] && (
        <TrophyInspect
          list={order}
          index={inspect.index}
          origin={inspect.origin}
          editMode={editMode}
          onIndex={(index) => setInspect((s) => ({ ...s, index }))}
          onClose={closeInspect}
          onDetail={(id) => {
            setInspect(null);
            onOpen(id);
          }}
        />
      )}
    </section>
  );
}
