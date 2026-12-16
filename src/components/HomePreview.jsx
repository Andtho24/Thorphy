import { ArrowRight, CalendarClock, CircleCheck } from 'lucide-react';
import { PlatinumIcon } from './Platinum';
import Cover from './Cover';
import { ScorePill } from './ui';
import { platformInfo } from '../lib/constants';
import { fmtHours, fmtMonth, scoreOf } from '../lib/format';

function Row({ game, onOpen }) {
  const score = scoreOf(game);
  const meta =
    game.status === 'completed'
      ? [platformInfo(game.platform).short, fmtMonth(game.completedDate, true), game.hours ? fmtHours(game.hours, true) : null]
      : [platformInfo(game.platform).short, game.plannedFor ? fmtMonth(game.plannedFor, true) : 'Dato ikke satt', game.genre];
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(game.id)}
        className="group flex w-full items-center gap-4 rounded-xl p-2 text-left transition hover:bg-white/[0.04]"
      >
        <Cover cover={game.cover} title={game.title} className="w-16 shrink-0 rounded-lg ring-1 ring-white/10 sm:w-[72px]" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-semibold leading-snug text-white transition-colors group-hover:text-cyan-300">{game.title}</span>
          <span className="mt-1 block text-[13px] leading-5 text-slate-400">
            {game.platinum && (
              <span className="whitespace-nowrap font-semibold text-cyan-300">
                <PlatinumIcon className="-mt-1 mr-1 inline h-4" glow={false} />
                Platinum
              </span>
            )}
            {game.platinum && ' · '}
            {meta.filter(Boolean).join(' · ')}
          </span>
        </span>
        {score != null && (
          <span className="shrink-0">
            <ScorePill value={score} />
          </span>
        )}
      </button>
    </li>
  );
}

function Panel({ icon: Icon, title, games, empty, linkLabel, onLink, onOpen }) {
  return (
    <div className="flex flex-col rounded-2xl bg-ink-850 p-3 ring-1 ring-inset ring-white/[0.07] sm:p-4">
      <div className="flex items-center justify-between gap-3 px-2 pb-2 pt-1">
        <h3 className="flex min-w-0 items-center gap-2 font-display text-lg font-semibold text-white">
          <Icon size={18} className="shrink-0 text-cyan-300" />
          <span className="truncate">{title}</span>
        </h3>
        <button
          type="button"
          onClick={onLink}
          aria-label={linkLabel}
          className="inline-flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-sm font-medium text-cyan-300 hover:bg-white/5"
        >
          Se alle <ArrowRight size={15} />
        </button>
      </div>
      {games.length ? (
        <ul className="space-y-1">
          {games.map((g) => (
            <Row key={g.id} game={g} onOpen={onOpen} />
          ))}
        </ul>
      ) : (
        <p className="px-2 py-6 text-slate-400">{empty}</p>
      )}
    </div>
  );
}

export default function HomePreview({ games, onOpen, onGo }) {
  const recent = games
    .filter((g) => g.status === 'completed')
    .sort((a, b) => (b.completedDate || '').localeCompare(a.completedDate || '') || b.updatedAt - a.updatedAt)
    .slice(0, 3);
  const upcoming = games
    .filter((g) => g.status === 'planned')
    .sort((a, b) => (a.plannedFor || '9999').localeCompare(b.plannedFor || '9999') || a.title.localeCompare(b.title, 'nb'))
    .slice(0, 3);

  return (
    <section className="wrap pb-16 lg:pb-20" aria-label="Utvalg fra loggen">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          icon={CircleCheck}
          title="Sist fullført"
          games={recent}
          empty="Ingen fullførte spill ennå."
          linkLabel="Alle fullførte"
          onLink={() => onGo({ tab: 'completed', sort: 'recent' })}
          onOpen={onOpen}
        />
        <Panel
          icon={CalendarClock}
          title="Kommende på stream"
          games={upcoming}
          empty="Ingen spill er planlagt ennå."
          linkLabel="Alle kommende"
          onLink={() => onGo({ tab: 'planned', sort: 'recent' })}
          onOpen={onOpen}
        />
      </div>
      <div className="mt-8 flex justify-center">
        <button type="button" onClick={() => onGo({ tab: 'all' })} className="btn-primary h-12 px-6 text-base">
          Se alle spill <ArrowRight size={18} />
        </button>
      </div>
    </section>
  );
}
