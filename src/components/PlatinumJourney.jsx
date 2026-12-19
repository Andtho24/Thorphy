import Cover from './Cover';
import Gem from './Gem';
import { MILESTONES, TIERS, tierFor } from '../lib/tiers';
import { fmtHours, fmtMonth } from '../lib/format';

/*
 * Platinum-reisen: en tidslinje over alle Platinum, nyeste øverst. Linja har
 * fargen til nivået du var på da troféet kom, så den går fra bronse via sølv og
 * gull mot krystall og videre – skapet som vokser, sett bakover. Milepæler
 * (første, 10., 25. …) og hvert nytt nivå får et større kort.
 * Øverst står neste nivå som et svakt, kommende punkt.
 */

function milestoneLabel(n, tierUp) {
  if (n === 1) return 'Første Platinum';
  if (tierUp) return `Nytt nivå: ${tierUp.name}`;
  return `${n}. Platinum`;
}

export default function PlatinumJourney({ list, onPick }) {
  // list: eldste først (rekkefølgen de ble tatt i).
  const items = list.map((g, i) => {
    const n = i + 1;
    const { tier } = tierFor(n);
    const tierUp = TIERS.find((t) => t.at === n && t.at > 0) ?? null;
    return { g, n, tier, tierUp, big: MILESTONES.has(n) || Boolean(tierUp) };
  });
  const now = tierFor(list.length);
  const rows = [...items].reverse();

  return (
    <section aria-labelledby="journey-title" className="mx-auto max-w-3xl">
      <h2 id="journey-title" className="font-display text-2xl font-bold text-white">
        Platinum-reisen
      </h2>
      <p className="mt-1 text-[15px] text-slate-400">Hver Platinum i rekkefølge. Linja skifter farge for hvert nytt samlernivå.</p>

      <ol className="journey mt-8">
        {now.next && (
          <li className="journey-row journey-future" style={{ '--tier': now.next.rgb }}>
            <span className="journey-dot">
              <Gem rgb={now.next.rgb} prism={now.next.prism} className="h-7 w-7" glow={false} />
            </span>
            <div className="journey-card">
              <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-slate-500">Neste nivå</p>
              <p className="mt-0.5 font-display text-lg font-bold text-slate-300">
                {now.next.name} <span className="text-[15px] font-semibold text-slate-500">om {now.left} Platinum</span>
              </p>
            </div>
          </li>
        )}
        {rows.map(({ g, n, tier, tierUp, big }) => {
          const date = g.completedDate ? fmtMonth(g.completedDate, true) : 'Uten dato';
          return (
            <li key={g.id} className={`journey-row ${big ? 'journey-big' : ''}`} style={{ '--tier': tier.rgb }}>
              <span className="journey-dot">
                {big ? <Gem rgb={tier.rgb} prism={tier.prism} className="h-8 w-8" /> : <i />}
              </span>
              <button type="button" onClick={() => onPick(g.id)} className="journey-card group text-left">
                {big && <p className="journey-tag">{milestoneLabel(n, tierUp)}</p>}
                <span className="flex items-center gap-3">
                  <Cover cover={g.cover} title={g.title} className={`shrink-0 rounded-lg ${big ? 'w-14' : 'w-10'}`} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-white group-hover:text-[rgb(var(--tier))]">
                      <span className="mr-1.5 font-display tabular-nums text-slate-500">#{n}</span>
                      {g.title}
                    </span>
                    <span className="block truncate text-[13px] text-slate-400">
                      {[date, g.hours > 0 ? fmtHours(g.hours, true) : null].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        <li className="journey-row journey-start" style={{ '--tier': TIERS[0].rgb }}>
          <span className="journey-dot">
            <i />
          </span>
          <p className="journey-card text-[14px] text-slate-500">Starten på samlingen</p>
        </li>
      </ol>
    </section>
  );
}
