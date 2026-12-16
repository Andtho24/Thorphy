import { Bookmark, CalendarCheck, CalendarClock, Clock, ListPlus, Trophy } from 'lucide-react';
import Cover from './Cover';
import { HoloLayers, usePointerLight } from './Holo';
import { LiveDot, PlatformBadge, PlatinumMark, ScorePill } from './ui';
import { fmtHours, fmtMonth, scoreOf, trophyInfo, trophyShort } from '../lib/format';

function StatusChip({ status, upNext }) {
  const base =
    'inline-flex items-center gap-1.5 rounded-md bg-ink-950/80 px-2 py-1 text-[13px] font-semibold leading-none ring-1 ring-inset backdrop-blur-md';
  if (status === 'playing')
    return (
      <span className={`${base} text-cyan-300 ring-cyan-400/40`}>
        <LiveDot small /> Spiller nå
      </span>
    );
  if (upNext)
    return (
      <span className={`${base} text-cyan-200 ring-cyan-400/40`}>
        <ListPlus size={13} /> Neste i køen
      </span>
    );
  if (status === 'planned')
    return (
      <span className={`${base} text-slate-100 ring-white/15`}>
        <CalendarClock size={13} /> Kommende
      </span>
    );
  if (status === 'backlog')
    return (
      <span className={`${base} text-slate-100 ring-white/15`}>
        <Bookmark size={13} /> Ønskeliste
      </span>
    );
  return <span />;
}

function Meta({ game }) {
  const items = [];
  const t = trophyInfo(game);
  if (game.status === 'completed') {
    if (game.hours) items.push([Clock, fmtHours(game.hours, true)]);
    if (game.completedDate) items.push([CalendarCheck, fmtMonth(game.completedDate, true)]);
    if (t?.total && !game.platinum) items.push([Trophy, trophyShort(t)]);
  } else if (game.status === 'playing') {
    if (game.hours) items.push([Clock, fmtHours(game.hours, true)]);
    if (t) items.push([Trophy, t.total ? `${trophyShort(t)} · ${t.pct} %` : trophyShort(t)]);
  } else if (game.status === 'planned') {
    items.push([CalendarClock, game.plannedFor ? fmtMonth(game.plannedFor, true) : 'Dato ikke satt']);
  } else {
    items.push([Bookmark, 'Vurderes']);
  }
  return (
    <span className="mt-1.5 flex min-h-[20px] flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-400">
      {items.map(([Icon, text]) => (
        <span key={text} className="inline-flex items-center gap-1">
          <Icon size={13} className="text-slate-500" />
          {text}
        </span>
      ))}
    </span>
  );
}

export default function GameCard({ game, upNextId, onOpen }) {
  const score = scoreOf(game);
  const light = usePointerLight();
  const plat = game.platinum;
  return (
    <button
      type="button"
      onClick={() => onOpen(game.id)}
      className="group block w-full rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-4 focus-visible:ring-offset-ink-900"
    >
      <span
        {...(plat ? light : {})}
        className={`relative block overflow-hidden rounded-2xl ring-1 transition duration-300 ${
          plat
            ? 'holo ring-sky-200/30 group-hover:shadow-[0_18px_50px_-16px_rgba(147,197,253,.6)] group-hover:ring-sky-200/70'
            : 'ring-white/10 group-hover:shadow-[0_18px_50px_-18px_rgba(34,211,238,.45)] group-hover:ring-cyan-400/60'
        }`}
      >
        <Cover
          cover={game.cover}
          title={game.title}
          imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        {plat && <HoloLayers seed={game.id} />}
        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
        <span className="absolute left-2.5 top-2.5">
          <PlatformBadge platform={game.platform} />
        </span>
        {game.platinum && <PlatinumMark className="absolute right-2 top-2" />}
        <span className="absolute inset-x-2.5 bottom-2.5 flex items-end justify-between gap-2">
          <StatusChip status={game.status} upNext={upNextId === game.id} />
          {score != null && <ScorePill value={score} />}
        </span>
      </span>
      <span className="mt-3 block px-0.5">
        <span className="block truncate font-semibold text-white transition-colors group-hover:text-cyan-300">
          {game.title}
        </span>
        <span className="block truncate text-sm text-slate-400">
          {[game.genre, game.releaseYear].filter(Boolean).join(' · ')}
        </span>
        <Meta game={game} />
      </span>
    </button>
  );
}
