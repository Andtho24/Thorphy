import { useEffect, useMemo, useState } from 'react';
import { Clock, Percent, Play, Timer, Trophy, X } from 'lucide-react';
import Gem from './Gem';
import TrophyHall from './TrophyHall';
import PlatinumJourney from './PlatinumJourney';
import { TIERS, tierFor } from '../lib/tiers';
import TrophyInspect from './TrophyInspect';
import { fmtHours, fmtInt, fmtMonth, trophyInfo } from '../lib/format';

/*
 * Troféhylla 2.0:
 *  - Samlernivå: skapet «vokser» med antall Platinum (Bronse → Diamant, samme
 *    farger som sub-badgene) og farger hele siden. Nytt nivå feires én gang.
 *  - Krystallhallen (TrophyHall): troféene på krystallsokler i et 3D-galleri.
 *  - Platinum-reisen (PlatinumJourney): tidslinje der linja skifter farge per nivå.
 * Trykk på et trofé for visningsmodus (TrophyInspect).
 */

const byDateDesc = (a, b) => (b.completedDate || '').localeCompare(a.completedDate || '') || a.title.localeCompare(b.title, 'nb');
const TIER_KEY = 'thorphy.samlerniva';

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="rounded-2xl bg-ink-850/80 p-4 ring-1 ring-inset ring-white/[0.07]">
      <p className="flex items-center gap-1.5 text-[13px] text-slate-400">
        <Icon size={14} className="text-[rgb(var(--tier))]" /> {label}
      </p>
      <p className="mt-1 truncate font-display text-2xl font-bold text-white">{value}</p>
      {sub && <p className="truncate text-[13px] text-slate-400">{sub}</p>}
    </div>
  );
}

/** Samlernivået: edelsten, navn og fremdrift mot neste nivå. */
function TierBadge({ count, info }) {
  const { tier, next, progress, left } = info;
  return (
    <div className="tier-badge">
      <Gem rgb={tier.rgb} prism={tier.prism} className="h-16 w-16 shrink-0 sm:h-20 sm:w-20" />
      <div className="min-w-0">
        <p className="text-[12px] font-bold uppercase tracking-[0.22em] text-slate-400">Samlernivå</p>
        <p className="font-display text-3xl font-extrabold leading-tight text-white">
          {tier.name}
          <span className="ml-2 align-middle font-display text-lg font-bold tabular-nums text-slate-400">{count} Platinum</span>
        </p>
        {next ? (
          <>
            <div className="tier-bar mt-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={`Fremdrift mot ${next.name}`}>
              <span style={{ width: `${Math.max(4, progress * 100)}%` }} />
            </div>
            <p className="mt-1.5 text-[13px] text-slate-400">
              {left} til <span className="font-semibold" style={{ color: `rgb(${next.rgb})` }}>{next.name}</span>
            </p>
          </>
        ) : (
          <p className="mt-1.5 text-[13px] text-slate-300">Høyeste nivå – hele hallen glitrer.</p>
        )}
      </div>
    </div>
  );
}

/** Feiring når samlernivået har gått opp siden sist hylla ble besøkt. */
function useTierUp(index, hasData) {
  const [up, setUp] = useState(null);
  useEffect(() => {
    if (!hasData) return;
    try {
      const prev = localStorage.getItem(TIER_KEY);
      if (prev !== null && index > Number(prev)) setUp(TIERS[index]);
      localStorage.setItem(TIER_KEY, String(index));
    } catch {
      /* ikke kritisk */
    }
  }, [index, hasData]);
  return [up, () => setUp(null)];
}

function TierUpToast({ tier, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 7000);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div className="tier-up" style={{ '--tier': tier.rgb }} role="status">
      <span className="tier-up-burst" aria-hidden="true">
        {Array.from({ length: 10 }, (_, k) => (
          <i key={k} style={{ '--a': `${k * 36}deg` }} />
        ))}
      </span>
      <Gem rgb={tier.rgb} prism={tier.prism} className="h-12 w-12 shrink-0" />
      <div>
        <p className="text-[12px] font-bold uppercase tracking-[0.22em] text-slate-300">Nytt samlernivå</p>
        <p className="font-display text-2xl font-extrabold text-white">{tier.name}</p>
      </div>
      <button type="button" onClick={onClose} className="ml-auto rounded-full p-1.5 text-slate-400 hover:text-white" aria-label="Lukk">
        <X size={18} />
      </button>
    </div>
  );
}

export default function TrophyShelf({ games, editMode, onOpen }) {
  const [inspect, setInspect] = useState(null);

  const data = useMemo(() => {
    const plats = games.filter((g) => g.platinum).sort(byDateDesc);
    const chrono = [...plats].reverse();
    const years = new Map();
    for (const g of chrono) {
      const y = g.completedDate ? g.completedDate.slice(0, 4) : 'Uten dato';
      if (!years.has(y)) years.set(y, []);
      years.get(y).push(g);
    }
    const groups = [...years.entries()].sort(([a], [b]) => (a === 'Uten dato' ? -1 : b === 'Uten dato' ? 1 : a.localeCompare(b)));
    const ghosts = games
      .filter((g) => g.status === 'playing' && !g.platinum)
      .map((g) => ({ game: g, info: trophyInfo(g) }))
      .filter(({ info }) => info && info.pct < 100);
    const hallOrder = groups.flatMap(([, list]) => list);
    const completed = games.filter((g) => g.status === 'completed').length;
    const hours = plats.reduce((s, g) => s + (Number(g.hours) || 0), 0);
    const fastest = plats.filter((g) => g.hours > 0).sort((a, b) => a.hours - b.hours)[0];
    const newest = plats.find((g) => g.completedDate);
    return { plats, groups, ghosts, hallOrder, completed, hours, fastest, newest };
  }, [games]);

  const { plats, groups, ghosts, hallOrder, completed, hours, fastest, newest } = data;
  const info = tierFor(plats.length);
  const [tierUp, closeTierUp] = useTierUp(info.index, games.length > 0);
  // Visningsmodus blar fra nyeste og bakover.
  const order = useMemo(() => [...hallOrder].reverse(), [hallOrder]);
  const activeId = inspect ? order[inspect.index]?.id : null;

  const openInspect = (id, el) => {
    const index = order.findIndex((g) => g.id === id);
    if (index < 0) return;
    const target = el ?? document.querySelector(`[data-trophy-id="${CSS.escape(id)}"]`);
    setInspect({ index, origin: target?.getBoundingClientRect() ?? null });
  };
  const showcase = () => openInspect(order[0].id);
  const closeInspect = (id) => {
    setInspect(null);
    const el = document.querySelector(`[data-trophy-id="${CSS.escape(id)}"]`);
    el?.closest('button')?.focus({ preventScroll: true });
  };

  return (
    <section aria-labelledby="shelf-title" className="shelf-page" style={{ '--tier': info.tier.rgb }}>
      <div className="relative isolate overflow-hidden border-b border-white/[0.06]">
        <div className="shelf-hero-glow pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
        <div className="wrap pb-8 pt-10 lg:pb-10 lg:pt-14">
          <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6">
            <div>
              <h1 id="shelf-title" className="font-display text-[clamp(2.2rem,5vw,3.5rem)] font-bold leading-[1.05] tracking-tight text-white">
                Troféhylla
              </h1>
              <p className="mt-3 max-w-xl text-[17px] text-slate-300">Krystallhallen med alle Platinum-troféene. Hallen skifter farge for hvert nytt samlernivå.</p>
              {plats.length > 0 && (
                <button type="button" onClick={showcase} className="btn-ghost mt-5">
                  <Play size={17} /> Vis frem samlingen
                </button>
              )}
            </div>
            <TierBadge count={plats.length} info={info} />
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

      <div className="py-8 lg:py-10">
        {tierUp && (
          <div className="wrap mb-6">
            <TierUpToast tier={tierUp} onClose={closeTierUp} />
          </div>
        )}
        <TrophyHall
          groups={groups}
          ghosts={ghosts}
          tier={info.tier}
          total={plats.length}
          activeId={activeId}
          onInspect={openInspect}
          onOpen={onOpen}
        />
      </div>

      {plats.length > 0 && (
        <div className="wrap pb-14 pt-4">
          <PlatinumJourney list={hallOrder} onPick={(id) => openInspect(id)} />
        </div>
      )}

      {inspect && order[inspect.index] && (
        <TrophyInspect
          list={order}
          index={inspect.index}
          origin={inspect.origin}
          editMode={editMode}
          onIndex={(index) => setInspect((st) => ({ ...st, index }))}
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
