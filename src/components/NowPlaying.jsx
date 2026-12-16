import { CalendarClock, ChevronRight, Clock, Flag, Gamepad2, Info, ListPlus, Pencil, Play, Plus, Radio, Trophy } from 'lucide-react';
import Cover, { coverVars, useCoverColor, useCoverSrc } from './Cover';
import { usePointerLight } from './Holo';
import { Chip, LiveDot, PlatformBadge } from './ui';
import { CHANNEL, platformInfo } from '../lib/constants';
import { fmtHours, fmtMonth, trophyInfo, trophyLong } from '../lib/format';

/** Bakgrunnen: coveret uskarpt som tekstur, og nordlys i spillets farger (fra GameTheme). */
function Backdrop({ game }) {
  const src = useCoverSrc(game.cover, game.title);
  return (
    <>
      <div className="pointer-events-none absolute inset-0 -z-20" aria-hidden="true">
        {src && <img src={src} alt="" className="h-full w-full scale-125 object-cover opacity-20 blur-3xl saturate-150" />}
      </div>
      <div className="aurora" aria-hidden="true">
        <span className="aurora-1" />
        <span className="aurora-2" />
        <span className="aurora-3" />
        <span className="aurora-band" />
        <span className="aurora-fade" />
      </div>
    </>
  );
}

/** Coveret i «Spiller nå»: glød i spillets farger, og det vipper mot musa. */
function HeroCover({ game, onOpen }) {
  const light = usePointerLight();
  return (
    <button
      type="button"
      onClick={() => onOpen(game.id)}
      {...light}
      className="tilt group relative mx-auto block w-full max-w-[240px] rounded-3xl sm:max-w-none"
      aria-label={`Vis detaljer for ${game.title}`}
    >
      <span className="game-glow" aria-hidden="true" />
      <span className="tilt-inner relative block rounded-3xl">
        <Cover cover={game.cover} title={game.title} eager className="game-ring relative rounded-3xl" />
        <span className="tilt-sheen" aria-hidden="true" />
      </span>
    </button>
  );
}

/** Kompakt kort under «Spiller nå»: mindre bilde gir tydelig hierarki. */
function UpNextCard({ game, editMode, onOpen, onStart, onShowAll }) {
  if (!game) {
    if (!editMode) return null;
    return (
      <div className="mt-8 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-white/15 px-4 py-4 text-[15px] text-slate-400">
        <ListPlus size={20} className="shrink-0 text-slate-500" />
        <span className="flex-1">Ingen spill i køen. Velg «Sett som neste i køen» på et spill.</span>
        <button type="button" onClick={onShowAll} className="btn-ghost h-10 px-3.5 text-sm">
          Velg fra Alle spill
        </button>
      </div>
    );
  }
  return <UpNextInner game={game} editMode={editMode} onOpen={onOpen} onStart={onStart} />;
}

function UpNextInner({ game, editMode, onOpen, onStart }) {
  const info = platformInfo(game.platform);
  const meta = [info.short, game.genre, game.releaseYear].filter(Boolean).join(' · ');
  const { rgb, ready } = useCoverColor(game.cover, game.title);
  return (
    <div
      style={coverVars(rgb)}
      className="mt-8 flex items-center gap-4 rounded-2xl bg-ink-850/80 p-3 ring-1 ring-inset ring-white/[0.08] backdrop-blur sm:gap-5 sm:p-4"
    >
      <button
        type="button"
        onClick={() => onOpen(game.id)}
        className="group flex min-w-0 flex-1 items-center gap-4 text-left sm:gap-5"
        aria-label={`Neste i køen: ${game.title}. Vis detaljer`}
      >
        <span className="relative w-20 shrink-0 sm:w-24">
          <span className={`cover-glow cover-glow-sm ${ready ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true" />
          <Cover cover={game.cover} title={game.title} className="relative rounded-xl ring-1 ring-white/10" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
            <ListPlus size={16} /> Neste i køen
          </span>
          <span className="mt-1 block truncate font-display text-xl font-bold text-white transition-colors group-hover:text-cyan-200 sm:text-2xl">
            {game.title}
          </span>
          <span className="mt-0.5 block truncate text-[13px] text-slate-400">
            {meta}
            {game.plannedFor ? ` · planlagt ${fmtMonth(game.plannedFor).toLowerCase()}` : ''}
          </span>
        </span>
        {!editMode && <ChevronRight size={20} className="shrink-0 text-slate-500 transition group-hover:text-cyan-300" />}
      </button>
      {editMode && (
        <button type="button" onClick={() => onStart(game.id)} className="btn-ghost hidden shrink-0 px-3.5 sm:inline-flex">
          <Play size={16} /> Start som Spiller nå
        </button>
      )}
    </div>
  );
}

export default function NowPlaying({
  game,
  upNext,
  editMode,
  onFinish,
  onStart,
  hasSamples,
  onlySamples,
  onOpen,
  onEdit,
  onAdd,
  onShowPlanned,
  onShowAll,
  onRemoveSamples,
}) {
  const trophy = game ? trophyInfo(game) : null;
  return (
    <section
      id="spiller-na"
      className="relative isolate overflow-hidden border-b border-white/[0.06]"
      aria-labelledby="np-title"
    >
      {game && <Backdrop game={game} />}
      <div className="wrap pb-10 pt-8 sm:pt-10 lg:pb-12 lg:pt-12">
        {game ? (
          <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] md:grid-cols-[minmax(0,260px)_minmax(0,1fr)] lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:gap-10">
            <HeroCover game={game} onOpen={onOpen} />

            <div>
              <p className="game-text flex items-center gap-2.5 text-[15px] font-semibold">
                <LiveDot game /> Spiller nå
              </p>
              <h1
                id="np-title"
                className="mt-2 font-display text-[clamp(2rem,4.2vw,3rem)] font-bold leading-[1.05] tracking-tight text-white"
              >
                {game.title}
              </h1>
              <div className="mt-3 flex flex-wrap gap-2">
                <PlatformBadge platform={game.platform} full />
                {game.genre && <Chip>{game.genre}</Chip>}
                {game.releaseYear && <Chip>{game.releaseYear}</Chip>}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] text-slate-200">
                {game.statusNote && (
                  <span className="flex items-center gap-2 font-medium">
                    <Trophy size={18} className="game-text shrink-0" />
                    {game.statusNote}
                  </span>
                )}
                {game.hours > 0 && (
                  <span className="flex items-center gap-2 text-slate-300">
                    <Clock size={16} className="text-slate-500" />
                    {fmtHours(game.hours)} spilt så langt
                  </span>
                )}
              </div>

              {trophy && (
                <div className="mt-4 max-w-md">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-slate-400">Troféer</span>
                    <span className="font-display text-base font-semibold tabular-nums text-white">{trophyLong(trophy)}</span>
                  </div>
                  <div
                    className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"
                    role="progressbar"
                    aria-valuenow={trophy.pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Trofé-progresjon"
                  >
                    <div className="game-bar h-full rounded-full transition-[width] duration-700" style={{ width: `${trophy.pct}%` }} />
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                <a href={CHANNEL.twitch} target="_blank" rel="noopener noreferrer" className="btn-primary">
                  <Radio size={18} /> Se på Twitch
                </a>
                {editMode && (
                  <button type="button" onClick={() => onFinish(game.id)} className="btn-ghost text-cyan-200 ring-cyan-400/50 hover:bg-cyan-400/10">
                    <Flag size={17} /> Marker som fullført
                  </button>
                )}
                <button type="button" onClick={() => onOpen(game.id)} className="btn-ghost">
                  <Info size={18} /> Detaljer
                </button>
                {editMode && (
                  <button type="button" onClick={() => onEdit(game)} className="btn-ghost">
                    <Pencil size={16} /> Rediger
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] md:grid-cols-[minmax(0,260px)_minmax(0,1fr)] lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:gap-10">
            <div className="mx-auto grid aspect-square w-full max-w-[240px] place-items-center rounded-3xl border border-dashed border-white/15 bg-white/[0.02] sm:max-w-none">
              <Gamepad2 size={56} className="text-slate-600" />
            </div>
            <div>
              <p className="text-[15px] font-semibold text-slate-400">Spiller nå</p>
              <h1 id="np-title" className="mt-2 font-display text-[clamp(2rem,4.2vw,3rem)] font-bold leading-[1.05] tracking-tight text-white">
                Ingen spill på gang akkurat nå
              </h1>
              <p className="mt-3 max-w-md text-slate-400">
                {editMode
                  ? 'Sett et spill som «Spiller nå», så vises det her med cover og trofé-progresjon.'
                  : 'Neste gjennomspilling er ikke valgt ennå. Se hva som står på planen.'}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {editMode && (
                  <button type="button" onClick={onAdd} className="btn-primary">
                    <Plus size={18} /> Legg til spill
                  </button>
                )}
                <button type="button" onClick={onShowPlanned} className="btn-ghost">
                  <CalendarClock size={18} /> Se kommende spill
                </button>
              </div>
            </div>
          </div>
        )}

        <UpNextCard game={upNext} editMode={editMode} onOpen={onOpen} onStart={onStart} onShowAll={onShowAll} />

        {hasSamples && (
          <p className="mt-8 text-[13px] text-slate-400">
            {onlySamples ? 'Spillene som vises nå er eksempeldata.' : 'Loggen inneholder fortsatt noen eksempelspill.'}{' '}
            {editMode && (
              <button type="button" onClick={onRemoveSamples} className="font-medium text-cyan-300 underline-offset-2 hover:underline">
                Fjern eksempelspillene
              </button>
            )}
          </p>
        )}
      </div>
    </section>
  );
}
