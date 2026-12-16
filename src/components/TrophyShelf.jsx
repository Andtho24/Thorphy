import { useMemo } from 'react';
import { Clock, Percent, Timer, Trophy } from 'lucide-react';
import Cover, { coverVars, useCoverColor } from './Cover';
import { PlatinumIcon } from './Platinum';
import { fmtHours, fmtInt, fmtMonth, trophyInfo } from '../lib/format';

/*
 * Troféhylla: alle Platinum-troféene på glasshyller, gruppert etter år.
 * Hyllene tegnes som bakgrunn på rutenettet (én hylle per rad), så hver rad får
 * en hel hylle, også når raden ikke er full.
 */

const byDateDesc = (a, b) => (b.completedDate || '').localeCompare(a.completedDate || '') || a.title.localeCompare(b.title, 'nb');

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

/** Ett skap med hyller. Barna er rutene. */
function Cabinet({ children, label }) {
  return (
    <div
      role="list"
      aria-label={label}
      className="shelf-cabinet grid grid-cols-2 gap-x-2 overflow-hidden rounded-3xl px-2 pt-6 sm:grid-cols-3 sm:px-4 lg:grid-cols-5"
    >
      {children}
    </div>
  );
}

function Plaque({ title, line }) {
  return (
    <span className="flex h-[var(--board)] flex-col items-center justify-center px-2 text-center">
      <span className="line-clamp-1 w-full text-[14px] font-semibold leading-tight text-white">{title}</span>
      <span className="mt-0.5 line-clamp-1 w-full text-[12px] text-slate-400">{line}</span>
    </span>
  );
}

function PlatinumSlot({ game, index, onOpen }) {
  const { rgb, ready } = useCoverColor(game.cover, game.title);
  const date = game.completedDate ? fmtMonth(game.completedDate) : 'Uten dato';
  const line = [date, game.hours > 0 ? fmtHours(game.hours, true) : null].filter(Boolean).join(' · ');
  return (
    <div role="listitem" className="rise" style={{ animationDelay: `${Math.min(index, 10) * 60}ms` }}>
      <button
        type="button"
        onClick={() => onOpen(game.id)}
        style={coverVars(rgb)}
        aria-label={`${game.title}, Platinum ${date}. Vis detaljer`}
        className="group flex h-[var(--row)] w-full flex-col rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <span className="relative flex flex-1 items-end justify-center">
          <span
            className={`pointer-events-none absolute bottom-4 left-1/2 h-28 w-28 -translate-x-1/2 rounded-full bg-[rgb(var(--cover)/0.45)] blur-2xl transition duration-500 group-hover:scale-125 ${
              ready ? 'opacity-100' : 'opacity-0'
            }`}
            aria-hidden="true"
          />
          <Cover
            cover={game.cover}
            title={game.title}
            className="absolute bottom-1 left-[calc(50%-4.6rem)] w-[4.25rem] -rotate-[9deg] rounded-lg shadow-[0_10px_24px_-8px_rgba(0,0,0,.9)] ring-1 ring-white/15 transition duration-300 group-hover:-rotate-[13deg] sm:left-[calc(50%-5.2rem)] sm:w-[5rem]"
          />
          <PlatinumIcon className="relative ml-8 h-[118px] transition duration-300 group-hover:-translate-y-2 sm:h-[140px]" />
        </span>
        <Plaque title={game.title} line={line} />
      </button>
    </div>
  );
}

/** Trofé som fylles nedenfra etter hvor langt du har kommet. */
function ProgressSlot({ game, info, index, onOpen }) {
  const line = info.total ? `${info.pct} % · ${info.earned} av ${info.total}` : `${info.pct} %`;
  return (
    <div role="listitem" className="rise" style={{ animationDelay: `${Math.min(index, 10) * 60}ms` }}>
      <button
        type="button"
        onClick={() => onOpen(game.id)}
        aria-label={`${game.title}, ${info.pct} prosent av troféene. Vis detaljer`}
        className="group flex h-[var(--row)] w-full flex-col rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <span className="relative flex flex-1 items-end justify-center">
          <span className="relative transition duration-300 group-hover:-translate-y-2">
            <PlatinumIcon className="h-[118px] opacity-25 grayscale sm:h-[140px]" glow={false} />
            <span className="absolute inset-0" style={{ clipPath: `inset(${100 - info.pct}% 0 0 0)` }}>
              <PlatinumIcon className="h-[118px] sm:h-[140px]" />
            </span>
          </span>
          <span className="absolute right-3 top-3 rounded-full bg-ink-950/80 px-2 py-0.5 font-display text-sm font-bold tabular-nums text-cyan-200 ring-1 ring-inset ring-cyan-400/30">
            {info.pct} %
          </span>
        </span>
        <Plaque title={game.title} line={line} />
      </button>
    </div>
  );
}

function EmptySlot({ text }) {
  return (
    <div role="listitem" className="flex h-[var(--row)] flex-col">
      <span className="flex flex-1 items-end justify-center pb-1">
        <span className="grid h-[118px] w-[74px] place-items-center rounded-2xl border-2 border-dashed border-white/10 sm:h-[140px] sm:w-[86px]">
          <Trophy size={26} className="text-slate-600" />
        </span>
      </span>
      <Plaque title="Ledig plass" line={text} />
    </div>
  );
}

export default function TrophyShelf({ games, onOpen }) {
  const data = useMemo(() => {
    const plats = games.filter((g) => g.platinum).sort(byDateDesc);
    const years = new Map();
    for (const g of plats) {
      const y = g.completedDate ? g.completedDate.slice(0, 4) : 'Uten dato';
      if (!years.has(y)) years.set(y, []);
      years.get(y).push(g);
    }
    const groups = [...years.entries()].sort(([a], [b]) => (a === 'Uten dato' ? 1 : b === 'Uten dato' ? -1 : b.localeCompare(a)));
    const onTheWay = games
      .filter((g) => !g.platinum && (g.status === 'playing' || g.status === 'completed'))
      .map((g) => ({ game: g, info: trophyInfo(g) }))
      .filter(({ info }) => info && info.pct > 0 && info.pct < 100)
      .sort((a, b) => b.info.pct - a.info.pct);
    const completed = games.filter((g) => g.status === 'completed').length;
    const hours = plats.reduce((s, g) => s + (Number(g.hours) || 0), 0);
    const fastest = plats.filter((g) => g.hours > 0).sort((a, b) => a.hours - b.hours)[0];
    const newest = plats.find((g) => g.completedDate);
    return { plats, groups, onTheWay, completed, hours, fastest, newest };
  }, [games]);

  const { plats, groups, onTheWay, completed, hours, fastest, newest } = data;
  let n = 0;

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
              <p className="mt-3 max-w-xl text-[17px] text-slate-300">Alle Platinum-troféene, samlet på ett sted. Trykk på et trofé for å se spillet.</p>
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
              <Stat icon={Trophy} label="Nyeste" value={newest ? fmtMonth(newest.completedDate, true) : "–"} sub={newest?.title} />
            </div>
          )}
        </div>
      </div>

      <div className="wrap py-10 lg:py-12">
        <div className="mx-auto max-w-6xl space-y-12">
          {groups.length === 0 ? (
            <div>
              <h2 className="mb-4 font-display text-2xl font-bold text-white">Ingen Platinum ennå</h2>
              <Cabinet label="Tom hylle">
                <EmptySlot text="Den første får æresplassen" />
                <EmptySlot text="Venter på deg" />
                <div className="hidden sm:block">
                  <EmptySlot text="Venter på deg" />
                </div>
              </Cabinet>
            </div>
          ) : (
            groups.map(([year, list]) => (
              <div key={year}>
                <h2 className="mb-4 flex items-baseline gap-3 font-display text-2xl font-bold text-white">
                  {year}
                  <span className="text-base font-semibold text-slate-400">
                    {list.length} Platinum
                  </span>
                </h2>
                <Cabinet label={`Platinum ${year}`}>
                  {list.map((g) => (
                    <PlatinumSlot key={g.id} game={g} index={n++} onOpen={onOpen} />
                  ))}
                </Cabinet>
              </div>
            ))
          )}

          {onTheWay.length > 0 && (
            <div>
              <h2 className="mb-1 font-display text-2xl font-bold text-white">På vei mot Platinum</h2>
              <p className="mb-4 text-[15px] text-slate-400">Troféet fylles opp etter hvor mange troféer som er låst opp.</p>
              <Cabinet label="På vei mot Platinum">
                {onTheWay.map(({ game, info }) => (
                  <ProgressSlot key={game.id} game={game} info={info} index={n++} onOpen={onOpen} />
                ))}
              </Cabinet>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
