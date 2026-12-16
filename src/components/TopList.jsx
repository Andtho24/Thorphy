import { useMemo, useState } from 'react';
import { CalendarDays, ListOrdered, Monitor } from 'lucide-react';
import Cover from './Cover';
import { PlatinumIcon } from './Platinum';
import { HoloLayers, HoloThumb, metalFor, usePointerLight } from './Holo';
import { SelectBox } from './ui';
import { platformInfo } from '../lib/constants';
import { fmtHours, fmtMonth, fmtScore, scoreLabel } from '../lib/format';
import { rankGames, rankOf } from '../lib/stats';

const PEDESTAL = ['h-28', 'h-20', 'h-14'];
/* Gull, sølv og bronse etter plassering (delt plass gir samme metall). */
const METAL = {
  gold: { text: 'text-amber-200', ring: 'ring-amber-300/45', pedestal: 'from-amber-300/35 to-amber-300/[0.04] text-amber-100' },
  silver: { text: 'text-slate-100', ring: 'ring-slate-200/35', pedestal: 'from-slate-200/30 to-slate-200/[0.03] text-slate-100' },
  bronze: { text: 'text-orange-200', ring: 'ring-orange-300/35', pedestal: 'from-orange-400/30 to-orange-400/[0.04] text-orange-100' },
};
const ORDER = ['sm:order-2', 'sm:order-1', 'sm:order-3'];

const metaOf = (g) =>
  [platformInfo(g.platform).short, fmtMonth(g.completedDate, true), g.hours ? fmtHours(g.hours, true) : null]
    .filter(Boolean)
    .join(' · ');

const placeText = (e) => (e.tied ? `Delt ${e.rank}. plass` : `${e.rank}. plass`);

function PodiumCard({ e, place, onOpen }) {
  const metal = metalFor(e.rank) || 'bronze';
  const m = METAL[metal];
  const light = usePointerLight();
  return (
    <div className={`flex flex-col ${ORDER[place]}`}>
      <button
        type="button"
        onClick={() => onOpen(e.g.id)}
        {...light}
        className={`holo group relative flex w-full items-center gap-4 overflow-hidden rounded-2xl bg-ink-850 p-3 text-left ring-1 ring-inset transition sm:flex-col sm:items-stretch sm:rounded-b-none sm:p-4 ${m.ring}`}
      >
        <HoloLayers variant={metal} metal seed={`${e.g.id}-${metal}`} />
        <span className="relative block w-20 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/10 sm:w-full">
          <Cover cover={e.g.cover} title={e.g.title} />
          {e.g.platinum && <HoloLayers seed={e.g.id} />}
          {e.g.platinum && <PlatinumIcon className="absolute right-1.5 top-1.5 h-7 sm:right-2 sm:top-2 sm:h-11" alt="Platinum" />}
        </span>
        <span className="relative block min-w-0 flex-1">
          <span className={`block font-display text-sm font-semibold ${m.text}`}>{placeText(e)}</span>
          <span className="block truncate font-display text-lg font-bold text-white transition-colors group-hover:text-cyan-200 sm:text-xl">
            {e.g.title}
          </span>
          <span className="block truncate text-[13px] text-slate-400">{metaOf(e.g)}</span>
        </span>
        <span className="relative flex shrink-0 flex-col items-end sm:flex-row sm:items-baseline sm:justify-between">
          <span className="font-display text-3xl font-extrabold tabular-nums text-white sm:text-4xl">{fmtScore(e.s)}</span>
          <span className="text-[13px] text-slate-400 sm:text-sm">{scoreLabel(e.s)}</span>
        </span>
      </button>
      <div
        className={`hidden place-items-center rounded-b-2xl bg-gradient-to-b font-display text-5xl font-extrabold sm:grid ${m.pedestal} ${PEDESTAL[place]}`}
        aria-hidden="true"
      >
        {e.rank}
      </div>
    </div>
  );
}

export default function TopList({ games, editMode, onOpen }) {
  const [platform, setPlatform] = useState('all');
  const [year, setYear] = useState('all');
  const [platOnly, setPlatOnly] = useState(false);

  const all = useMemo(() => rankGames(games), [games]);
  const platforms = useMemo(() => [...new Set(all.map((x) => x.g.platform))].sort((a, b) => a.localeCompare(b, 'nb')), [all]);
  const years = useMemo(
    () => [...new Set(all.map((x) => x.g.completedDate.slice(0, 4)).filter(Boolean))].sort().reverse(),
    [all],
  );

  const ranked = useMemo(() => {
    const list = all.filter(
      (x) =>
        (platform === 'all' || x.g.platform === platform) &&
        (year === 'all' || x.g.completedDate.startsWith(year)) &&
        (!platOnly || x.g.platinum),
    );
    const scores = list.map((x) => x.s);
    return list.map((x) => ({ ...x, rank: rankOf(x.s, scores), tied: scores.filter((s) => s === x.s).length > 1 }));
  }, [all, platform, year, platOnly]);

  const podium = ranked.slice(0, 3);
  const rest = ranked.slice(3);
  const filtered = platform !== 'all' || year !== 'all' || platOnly;

  return (
    <section className="wrap pb-16 pt-10 lg:pb-20 lg:pt-14" aria-labelledby="top-title">
      <div className="mx-auto max-w-4xl">
      <h1 id="top-title" className="font-display text-[clamp(2rem,4.6vw,3.25rem)] font-bold leading-[1.05] tracking-tight text-white">
        Topplista
      </h1>
      <p className="mt-3 max-w-xl text-[17px] text-slate-400">
        Alle fullførte spill rangert etter totalscore. Lik score gir delt plass.
      </p>

      <div className="mt-7 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
        <SelectBox id="top-platform" label="Plattform" icon={Monitor} value={platform} onChange={setPlatform} className="sm:w-52">
          <option value="all">Plattform</option>
          {platforms.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </SelectBox>
        <SelectBox id="top-year" label="År fullført" icon={CalendarDays} value={year} onChange={setYear} className="sm:w-44">
          <option value="all">År</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </SelectBox>
        <button
          type="button"
          aria-pressed={platOnly}
          onClick={() => setPlatOnly((v) => !v)}
          className={`col-span-2 flex h-11 items-center justify-center gap-2 rounded-xl px-3.5 text-[15px] font-semibold ring-1 ring-inset transition sm:col-span-1 ${
            platOnly ? 'bg-cyan-400 text-ink-950 ring-cyan-400' : 'bg-ink-950/70 text-slate-300 ring-white/10 hover:text-white hover:ring-white/20'
          }`}
        >
          <PlatinumIcon className="h-6" glow={false} /> Kun Platinum
        </button>
      </div>

      {ranked.length === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-3xl border border-dashed border-white/10 px-6 py-16 text-center">
          <ListOrdered size={40} className="text-slate-600" />
          <p className="mt-4 font-display text-xl font-semibold text-white">
            {filtered ? 'Ingen spill matcher filtrene' : 'Topplista er tom ennå'}
          </p>
          <p className="mt-1 max-w-sm text-slate-400">
            {filtered
              ? 'Prøv en annen plattform eller et annet år.'
              : editMode
                ? 'Marker spillet du spiller som fullført, så havner det her med karakteren sin.'
                : 'Spill havner her når de er fullført og har fått karakter.'}
          </p>
        </div>
      ) : (
        <>
          <div className="mt-10 grid gap-3 sm:grid-cols-3 sm:items-end sm:gap-5">
            {podium.map((e, i) => (
              <PodiumCard key={e.g.id} e={e} place={i} onOpen={onOpen} />
            ))}
          </div>

          {rest.length > 0 && (
            <ol className="mt-8 space-y-2" aria-label="Resten av lista">
              {rest.map((e) => (
                <li key={e.g.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(e.g.id)}
                    className="group flex w-full items-center gap-3 rounded-2xl bg-white/[0.03] px-3 py-2.5 text-left ring-1 ring-inset ring-white/[0.06] transition hover:bg-white/[0.05] hover:ring-cyan-400/40 sm:gap-4"
                  >
                    <span className="flex w-10 shrink-0 flex-col items-center sm:w-12">
                      <span className="font-display text-2xl font-bold tabular-nums text-slate-300">{e.rank}</span>
                      {e.tied && <span className="text-[13px] leading-none text-slate-500">delt</span>}
                    </span>
                    <HoloThumb game={e.g} className="w-14 rounded-lg ring-1 ring-white/10" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px] font-semibold text-white transition-colors group-hover:text-cyan-300">
                        {e.g.title}
                      </span>
                      <span className="block truncate text-[13px] text-slate-400">{metaOf(e.g)}</span>
                    </span>
                    {e.g.platinum && <PlatinumIcon className="h-9" alt="Platinum" />}
                    <span className="w-14 shrink-0 text-right font-display text-2xl font-bold tabular-nums text-white">{fmtScore(e.s)}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      </div>
    </section>
  );
}
