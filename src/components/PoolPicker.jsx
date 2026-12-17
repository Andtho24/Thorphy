import { useMemo, useState } from 'react';
import { ImageOff, Search } from 'lucide-react';
import Cover from './Cover';
import { Modal } from './ui';
import { buildHLPool, poolKey, titleKey } from '../lib/pool';

/**
 * «Hent fra spillpoolen»: velg et spill fra spillpoolen, så åpnes skjemaet
 * med tittel, utgivelsesår og bilde fylt ut. Resten fyller du inn selv.
 * Spill som allerede ligger i loggen, vises ikke.
 */
export default function PoolPicker({ games, pool, onPick, onClose }) {
  const [query, setQuery] = useState('');
  const [onlyCover, setOnlyCover] = useState(false);

  const entries = useMemo(() => {
    const inLog = new Set(games.filter((g) => !g.sample).map((g) => poolKey(g.title, g.releaseYear)));
    const inLogNoYear = new Set(games.filter((g) => !g.sample && !g.releaseYear).map((g) => titleKey(g.title)));
    return buildHLPool(games, pool)
      .filter((e) => e.source !== 'games' && !inLog.has(poolKey(e.title, e.year)) && !inLogNoYear.has(titleKey(e.title)))
      .sort((a, b) => a.title.localeCompare(b.title, 'nb') || a.year - b.year);
  }, [games, pool]);

  const q = titleKey(query);
  const shown = entries.filter((e) => (!onlyCover || e.cover) && (!q || titleKey(e.title).includes(q) || String(e.year).includes(query.trim())));

  return (
    <Modal onClose={onClose} labelledBy="pick-title" maxWidth="max-w-4xl">
      <div className="border-b border-white/[0.06] px-5 py-5 pr-16 sm:px-7">
        <h2 id="pick-title" className="font-display text-2xl font-bold text-white">
          Hent fra spillpoolen
        </h2>
        <p className="mt-1 text-[15px] text-slate-400">
          Velg et spill, så fylles tittel, utgivelsesår og bilde ut. Resten (status, timer, trofeer, vurdering …) legger du inn selv før du lagrer.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="relative min-w-[14rem] flex-1">
            <span className="sr-only">Søk i spillpoolen</span>
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Søk etter tittel eller år"
              autoFocus
              className="h-11 w-full rounded-xl bg-black/30 pl-10 pr-3 text-[15px] text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={onlyCover} onChange={(e) => setOnlyCover(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
            Bare med bilde
          </label>
          <span className="text-sm text-slate-500">
            {shown.length} av {entries.length}
          </span>
        </div>
      </div>

      <div className="px-5 py-5 sm:px-7">
        {shown.length ? (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
            {shown.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => onPick(e)}
                  className="group block w-full rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  aria-label={`Legg til ${e.title} (${e.year})`}
                >
                  <span className="relative block overflow-hidden rounded-xl ring-1 ring-white/10 transition group-hover:-translate-y-0.5 group-hover:ring-cyan-400/60">
                    <Cover cover={e.cover} title={e.title} />
                    {!e.cover && (
                      <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-slate-300" title="Uten bilde">
                        <ImageOff size={13} />
                      </span>
                    )}
                  </span>
                  <span className="mt-1.5 line-clamp-2 block text-[13px] font-semibold leading-snug text-slate-200 group-hover:text-cyan-200">{e.title}</span>
                  <span className="block text-[12px] tabular-nums text-slate-500">{e.year}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-10 text-center text-slate-400">
            {entries.length ? 'Ingen spill i poolen passer søket.' : 'Alle spillene i poolen ligger allerede i loggen din.'}
          </p>
        )}
      </div>
    </Modal>
  );
}
