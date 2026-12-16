import { CircleCheck, Clock, Monitor, Star, Tag } from 'lucide-react';
import { fmtInt, fmtScore } from '../lib/format';
import { PlatinumIcon } from './Platinum';

function Tile({ icon: Icon, iconNode, label, value, unit, accent, children }) {
  return (
    <div className="flex flex-col rounded-2xl bg-ink-850 p-4 ring-1 ring-inset ring-white/[0.07] sm:p-5">
      <p className="flex items-center gap-2 text-sm text-slate-400">
        {iconNode ?? <Icon size={16} className={accent ? 'text-cyan-300' : 'text-slate-500'} />}
        {label}
      </p>
      <p className={`mt-2 font-display text-3xl font-bold tabular-nums leading-none sm:text-4xl ${accent ? 'text-cyan-300' : 'text-white'}`}>
        {value}
        {unit && <span className="ml-1 text-lg font-semibold text-slate-500">{unit}</span>}
      </p>
      <div className="mt-auto pt-4">{children}</div>
    </div>
  );
}

function Meter({ value, label }) {
  return (
    <div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]" role="img" aria-label={label}>
        <div className="h-full rounded-full bg-cyan-400" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
      <p className="mt-2 text-[13px] text-slate-400">{label}</p>
    </div>
  );
}

/** Liggende søyler: én farge (cyan), lederen sterkest, verdien skrevet ut i tekstfarge. */
function BarPanel({ icon: Icon, title, lead, leadSub, rows, empty }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="rounded-2xl bg-ink-850 p-5 ring-1 ring-inset ring-white/[0.07] sm:p-6">
      <p className="flex items-center gap-2 text-sm text-slate-400">
        <Icon size={16} className="text-cyan-300" />
        {title}
      </p>
      {rows.length ? (
        <>
          <p className="mt-2 font-display text-3xl font-bold leading-tight text-white">{lead}</p>
          <p className="mt-1 text-[13px] text-slate-400">{leadSub}</p>
          <ul className="mt-5 space-y-3">
            {rows.slice(0, 5).map((r, i) => (
              <li key={r.name} title={r.tip}>
                <div className="flex items-baseline justify-between gap-3 text-[15px]">
                  <span className={`truncate ${i === 0 ? 'font-semibold text-white' : 'text-slate-300'}`}>{r.name}</span>
                  <span className="shrink-0 tabular-nums text-slate-400">{r.display}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.05]">
                  <div
                    className={`h-full rounded-full ${i === 0 ? 'bg-cyan-400' : 'bg-cyan-400/45'}`}
                    style={{ width: `${Math.max(3, (r.value / max) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-3 text-slate-400">{empty}</p>
      )}
    </div>
  );
}

export default function StatsDashboard({ stats }) {
  const platRate = stats.completed ? Math.round((stats.platinum / stats.completed) * 100) : 0;
  const topPlat = stats.platforms[0];
  const topGenre = stats.genres[0];

  return (
    <section className="wrap py-12 lg:py-16" aria-labelledby="stats-title">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="stats-title" className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Statistikk
        </h2>
        <p className="text-sm text-slate-400">Regnes ut automatisk fra spillene i loggen</p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Tile icon={CircleCheck} label="Fullførte spill" value={fmtInt(stats.completed)}>
          <p className="text-[13px] text-slate-400">av {fmtInt(stats.total)} spill i loggen</p>
        </Tile>
        <Tile iconNode={<PlatinumIcon className="h-5" glow={false} />} label="Platinum" value={fmtInt(stats.platinum)} accent>
          <Meter value={platRate} label={stats.completed ? `${platRate} % av fullførte spill` : 'Ingen fullførte spill ennå'} />
        </Tile>
        <Tile icon={Clock} label="Timer spilt" value={fmtInt(stats.hours)} unit="t">
          <p className="text-[13px] text-slate-400">
            {stats.hoursPerGame != null ? `Omtrent ${fmtInt(stats.hoursPerGame)} t per spill` : 'Inkluderer spillet som spilles nå'}
          </p>
        </Tile>
        <Tile icon={Star} label="Snittscore" value={fmtScore(stats.avg)} unit="/10">
          <Meter
            value={(stats.avg ?? 0) * 10}
            label={stats.best ? `Høyest: ${stats.best.title} (${fmtScore(stats.best.score)})` : 'Ingen karakterer ennå'}
          />
        </Tile>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <BarPanel
          icon={Monitor}
          title="Mest spilte plattform"
          lead={topPlat?.name}
          leadSub={topPlat ? `${fmtInt(topPlat.hours)} timer fordelt på ${topPlat.count} spill` : ''}
          rows={stats.platforms.map((p) => ({
            name: p.name,
            value: p.hours,
            display: `${fmtInt(p.hours)} t`,
            tip: `${p.name}: ${fmtInt(p.hours)} timer, ${p.count} spill`,
          }))}
          empty="Ingen timer registrert ennå."
        />
        <BarPanel
          icon={Tag}
          title="Favorittsjanger"
          lead={topGenre?.name}
          leadSub={topGenre ? `${topGenre.count} fullført · snittscore ${fmtScore(topGenre.avg)}` : ''}
          rows={stats.genres.map((g) => ({
            name: g.name,
            value: g.count,
            display: `${g.count} · ${fmtScore(g.avg)}`,
            tip: `${g.name}: ${g.count} fullførte spill, snittscore ${fmtScore(g.avg)}`,
          }))}
          empty="Ingen fullførte spill med sjanger ennå."
        />
      </div>
    </section>
  );
}
