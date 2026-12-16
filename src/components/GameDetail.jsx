import { CalendarCheck, CalendarClock, Clock, Flag, Gamepad2, ListPlus, Monitor, Pencil, Play, Quote, Tag, Trash2, Trophy } from 'lucide-react';
import { PlatinumIcon } from './Platinum';
import Cover, { coverVars, useCoverColor } from './Cover';
import { LiveDot, Modal } from './ui';
import { CRITERIA, STATUS } from '../lib/constants';
import { fmtHours, fmtMonth, fmtScore, scoreLabel, totalScore, trophyInfo, trophyLong } from '../lib/format';

function ScoreRing({ value, color = '#22d3ee' }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-[84px] w-[84px] shrink-0">
      <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="42" cy="42" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="7" />
        <circle
          cx="42"
          cy="42"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${(value / 10) * c} ${c}`}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-2xl font-bold tabular-nums text-white">
        {fmtScore(value)}
      </span>
    </div>
  );
}

function Fact({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-[13px] text-slate-400">
        <Icon size={14} className="text-slate-500" />
        {label}
      </dt>
      <dd className="mt-0.5 font-medium text-white">{value}</dd>
    </div>
  );
}

export default function GameDetail({ game, editMode, isUpNext, onClose, onEdit, onDelete, onFinish, onPlayNow, onQueue }) {
  const total = game.status === 'completed' ? totalScore(game.ratings) : null;
  const trophy = trophyInfo(game);
  const { rgb, ready } = useCoverColor(game.cover, game.title);

  return (
    <Modal onClose={onClose} labelledBy="detail-title" maxWidth="max-w-4xl">
      <div style={coverVars(rgb)} className="relative isolate grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <span
          className={`pointer-events-none absolute -left-24 -top-24 -z-10 h-[26rem] w-[26rem] rounded-full bg-[rgb(var(--cover)/0.22)] blur-[90px] transition-opacity duration-700 ${
            ready ? 'opacity-100' : 'opacity-0'
          }`}
          aria-hidden="true"
        />
        <div className="p-4 pb-0 sm:p-6 sm:pb-0 md:pb-6 md:pr-0">
          <div className="relative mx-auto max-w-[420px] md:max-w-none">
            <span className={`cover-glow ${ready ? 'opacity-60' : 'opacity-0'}`} aria-hidden="true" />
            <Cover cover={game.cover} title={game.title} alt={`Cover for ${game.title}`} eager className="cover-ring relative rounded-2xl" />
          </div>
          {game.platinum && (
            <div className="mx-auto mt-4 flex max-w-[420px] items-center gap-3 rounded-2xl bg-cyan-400/10 p-3 ring-1 ring-inset ring-cyan-400/30 md:max-w-none">
              <PlatinumIcon className="h-14" />
              <div>
                <p className="font-semibold text-cyan-200">Platinum / 100 %</p>
                <p className="text-sm text-slate-400">
                  {trophy?.total ? `Alle ${trophy.total} troféer låst opp` : 'Alle troféer låst opp'}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="p-5 sm:p-6 md:pl-8">
          <p className="flex items-center gap-2 pr-12 text-sm font-semibold text-cyan-300">
            {game.status === 'playing' && <LiveDot small />}
            {STATUS[game.status].label}
            {game.status === 'playing' && game.statusNote ? ` · ${game.statusNote}` : ''}
          </p>
          <h2 id="detail-title" className="mt-2 pr-12 font-display text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
            {game.title}
          </h2>

          <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
            <Fact icon={Monitor} label="Plattform" value={game.platform} />
            <Fact icon={Tag} label="Sjanger" value={game.genre} />
            <Fact icon={Gamepad2} label="Utgitt" value={game.releaseYear} />
            {game.status === 'completed' && (
              <Fact icon={CalendarCheck} label="Fullført" value={fmtMonth(game.completedDate)} />
            )}
            {game.status === 'planned' && (
              <Fact icon={CalendarClock} label="Planlagt start" value={fmtMonth(game.plannedFor) || 'Ikke satt'} />
            )}
            {(game.status === 'completed' || game.status === 'playing') && game.hours > 0 && (
              <Fact icon={Clock} label="Timer spilt" value={fmtHours(game.hours)} />
            )}
            {trophy?.total && !game.platinum ? <Fact icon={Trophy} label="Troféer" value={trophyLong(trophy)} /> : null}
          </dl>

          {trophy && !game.platinum && (
            <div className="mt-6">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-slate-400">Trofé-progresjon</span>
                <span className="font-display font-semibold tabular-nums text-white">{trophy.pct} %</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="cover-bar h-full rounded-full" style={{ width: `${trophy.pct}%` }} />
              </div>
            </div>
          )}

          {total != null && (
            <div className="mt-6 rounded-2xl bg-ink-950/60 p-4 ring-1 ring-inset ring-white/[0.07] sm:p-5">
              <div className="flex items-center gap-4">
                <ScoreRing value={total} color={`rgb(${rgb})`} />
                <div>
                  <p className="text-sm text-slate-400">Totalscore</p>
                  <p className="font-display text-xl font-semibold text-white">{scoreLabel(total)}</p>
                  <p className="text-[13px] text-slate-500">Snitt av fem kategorier</p>
                </div>
              </div>
              <ul className="mt-5 space-y-3.5">
                {CRITERIA.map(({ key, label, icon: Icon }) => {
                  const v = game.ratings[key];
                  return (
                    <li key={key}>
                      <div className="flex items-center justify-between gap-3 text-[15px]">
                        <span className="flex items-center gap-2 text-slate-300">
                          <Icon size={15} className="shrink-0 text-slate-500" />
                          {label}
                        </span>
                        <span className="font-display font-semibold tabular-nums text-white">{fmtScore(v)}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                        <div className="h-full rounded-full bg-cyan-400" style={{ width: `${v * 10}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {game.notes && (
            <figure className="mt-6 flex gap-3">
              <Quote size={20} className="mt-0.5 shrink-0 text-cyan-300/70" />
              <blockquote className="text-[16px] leading-relaxed text-slate-300">{game.notes}</blockquote>
            </figure>
          )}

          {editMode && game.status !== 'completed' && (
            <div className="mt-8 rounded-2xl bg-ink-950/60 p-3.5 ring-1 ring-inset ring-white/[0.07]">
              <p className="text-sm text-slate-400">Forsiden</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {game.status === 'playing' ? (
                  <span className="inline-flex h-10 items-center gap-2 px-1 text-[15px] text-cyan-200">
                    <LiveDot small /> Vises som Spiller nå
                  </span>
                ) : (
                  <>
                    <button type="button" onClick={onPlayNow} className="btn-ghost h-10 px-3.5 text-sm">
                      <Play size={15} /> Sett som Spiller nå
                    </button>
                    {isUpNext ? (
                      <span className="inline-flex h-10 items-center gap-2 px-1 text-sm text-cyan-200">
                        <ListPlus size={16} /> Neste i køen
                      </span>
                    ) : (
                      <button type="button" onClick={onQueue} className="btn-ghost h-10 px-3.5 text-sm">
                        <ListPlus size={16} /> Sett som neste i køen
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {editMode && (
          <div className="mt-6 flex flex-wrap gap-3">
            {game.status !== 'completed' && (
              <button type="button" onClick={onFinish} className="btn-primary">
                <Flag size={16} /> Marker som fullført
              </button>
            )}
            <button type="button" onClick={onEdit} className={game.status !== 'completed' ? 'btn-ghost' : 'btn-primary'}>
              <Pencil size={16} /> Rediger
            </button>
            <button type="button" onClick={onDelete} className="btn-ghost text-rose-200 hover:text-rose-100">
              <Trash2 size={16} /> Slett
            </button>
          </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
