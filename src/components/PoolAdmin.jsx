import { useMemo, useState } from 'react';
import { ImageOff, ImageUp, Plus, Search, Trash2, Undo2 } from 'lucide-react';
import Cover from './Cover';
import { Modal } from './ui';
import { baseKeys, buildHLPool, cleanTitle, poolKey } from '../lib/pool';
import { processImageFile } from '../lib/storage';
import { uid } from '../lib/format';

const SOURCE_LABEL = { builtin: 'Standard', pool: 'Lagt til av deg', games: 'Fra loggen' };

/** «Administrer spillpool»: bilder, nye spill og fjerning av spill i Tidsmaskinen, Gjett coveret og Spillklassikere. */
export default function PoolAdmin({ games, pool, shared, onClose, onSave }) {
  const [items, setItems] = useState(pool);
  const [pending, setPending] = useState({});
  const [tab, setTab] = useState('missing');
  const [query, setQuery] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newYear, setNewYear] = useState('');
  const [newImg, setNewImg] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [stashed, setStashed] = useState({}); // fjernet i denne økta: markør-id → det som lå der før

  const entries = useMemo(() => {
    const list = buildHLPool(games, items).map((e) => ({ ...e, shown: pending[e.id]?.dataUrl || e.cover }));
    return list.sort((a, b) => a.title.localeCompare(b.title, 'nb'));
  }, [games, items, pending]);

  const base = useMemo(() => baseKeys(games), [games]);
  const removed = useMemo(
    () => items.filter((x) => x.hidden).sort((a, b) => cleanTitle(a.title).localeCompare(cleanTitle(b.title), 'nb')),
    [items],
  );
  const missing = entries.filter((e) => !e.shown);
  const fromGames = entries.filter((e) => e.source === 'games').length;
  const needle = query.trim().toLocaleLowerCase('nb');
  const match = (t) => !needle || cleanTitle(t).toLocaleLowerCase('nb').includes(needle);
  const shownList = (tab === 'missing' ? missing : entries).filter((e) => match(e.title));
  const removedList = removed;
  const changes = Object.keys(pending).length + (JSON.stringify(items) !== JSON.stringify(pool) ? 1 : 0);

  const readImage = async (file) => {
    setError('');
    try {
      const r = await processImageFile(file, 800);
      return { blob: r.blob, dataUrl: r.dataUrl };
    } catch (e) {
      setError(e.message || 'Kunne ikke lese bildet.');
      return null;
    }
  };

  const setImageFor = async (entry, file) => {
    const img = await readImage(file);
    if (!img) return;
    if (entry.source === 'pool') {
      setPending((p) => ({ ...p, [entry.id]: img }));
    } else if (entry.source === 'builtin') {
      const id = uid();
      setItems((list) => [...list, { id, title: entry.title, year: entry.year, cover: '' }]);
      setPending((p) => ({ ...p, [id]: img }));
    }
  };

  /**
   * Fjerner et spill fra poolen. Spill du har lagt til selv, slettes. Spill fra standardlista
   * eller loggen får en markør, så de holder seg borte (spillet i loggen blir der det er).
   */
  const remove = (entry) => {
    const k = poolKey(entry.title, entry.year);
    setPending((p) => {
      const { [entry.id]: _drop, ...rest } = p;
      return rest;
    });
    const before = items.filter((x) => poolKey(x.title, x.year) === k);
    const rest = items.filter((x) => poolKey(x.title, x.year) !== k);
    if (entry.source === 'pool' && !base.has(k)) {
      setItems(rest);
      return;
    }
    const id = entry.source === 'pool' ? entry.id : uid();
    setStashed((m) => ({ ...m, [id]: before }));
    setItems([...rest, { id, title: entry.title, year: entry.year, cover: '', hidden: true }]);
  };
  /** Legger spillet tilbake. Ble det fjernet i denne økta, kommer det tilbake akkurat som det var, med bilde. */
  const restore = (item) => {
    setItems((list) => [...list.filter((x) => x.id !== item.id), ...(stashed[item.id] || [])]);
    setStashed(({ [item.id]: _drop, ...m }) => m);
  };

  const add = () => {
    setError('');
    const title = newTitle.trim();
    const year = Number(newYear);
    if (!title) return setError('Skriv inn en tittel.');
    if (!Number.isInteger(year) || year < 1950 || year > 2100) return setError('Skriv inn et utgivelsesår mellom 1950 og 2100.');
    // Samme tittel er lov med et annet år (f.eks. en remake), men ikke samme tittel og år to ganger.
    const k = poolKey(title, year);
    if (entries.some((e) => poolKey(e.title, e.year) === k)) return setError(`«${title}» fra ${year} finnes allerede i poolen.`);
    const id = uid();
    // Var spillet fjernet tidligere, tas markøren bort, så det kommer tilbake med de nye opplysningene.
    setItems((list) => [...list.filter((x) => !(x.hidden && poolKey(x.title, x.year) === k)), { id, title, year, cover: '' }]);
    if (newImg) setPending((p) => ({ ...p, [id]: newImg }));
    setNewTitle('');
    setNewYear('');
    setNewImg(null);
    setTab('all');
    setQuery(title);
  };

  const save = async () => {
    setError('');
    setBusy(true);
    try {
      await onSave(items, pending);
    } catch (e) {
      setError(e.message || 'Kunne ikke lagre spillpoolen.');
      setBusy(false);
    }
  };

  const tabs = [
    ['missing', `Mangler bilde (${missing.length})`],
    ['all', `Alle (${entries.length})`],
    ['removed', `Fjernet (${removed.length})`],
    ['add', 'Legg til spill'],
  ];

  return (
    <Modal onClose={onClose} labelledBy="pool-title" maxWidth="max-w-3xl">
      <div className="border-b border-white/[0.06] px-5 py-5 pr-16 sm:px-7">
        <h2 id="pool-title" className="font-display text-2xl font-bold text-white">
          Administrer spillpool
        </h2>
        <p className="mt-1 text-[15px] text-slate-400">
          Spillene i Tidsmaskinen, Gjett coveret og Spillklassikere. Spill fra loggen din med bilde og utgivelsesår blir med automatisk.
        </p>
        <p className="mt-3 text-sm text-slate-300">
          <b className="font-display tabular-nums text-white">{entries.length}</b> spill ·{' '}
          <b className="font-display tabular-nums text-white">{entries.length - missing.length}</b> med bilde ·{' '}
          <b className="font-display tabular-nums text-cyan-300">{missing.length}</b> mangler bilde ·{' '}
          <b className="font-display tabular-nums text-white">{fromGames}</b> fra loggen
        </p>
      </div>

      <div className="px-5 pt-4 sm:px-7">
        <div role="tablist" aria-label="Visning" className="flex flex-wrap gap-1.5">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`h-10 rounded-xl px-3.5 text-sm font-semibold transition ${
                tab === id ? 'bg-cyan-400/10 text-cyan-300 ring-1 ring-inset ring-cyan-400/50' : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'add' ? (
        <div className="grid gap-5 px-5 py-5 sm:grid-cols-[minmax(0,160px)_minmax(0,1fr)] sm:px-7">
          <label htmlFor="pool-new-img" className="block cursor-pointer">
            <Cover cover={newImg?.dataUrl || ''} title={newTitle || 'Nytt spill'} className="rounded-2xl ring-1 ring-white/10" />
            <span className="mt-2 flex items-center justify-center gap-1.5 text-sm text-cyan-300">
              <ImageUp size={15} /> {newImg ? 'Bytt bilde' : 'Velg bilde'}
            </span>
            <input
              id="pool-new-img"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) setNewImg(await readImage(f));
              }}
            />
          </label>
          <div className="space-y-4">
            <div>
              <label htmlFor="pool-new-title" className="label">
                Tittel
              </label>
              <input id="pool-new-title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className="field" placeholder="F.eks. Owlboy" />
            </div>
            <div>
              <label htmlFor="pool-new-year" className="label">
                Utgivelsesår
              </label>
              <input
                id="pool-new-year"
                type="number"
                inputMode="numeric"
                min="1950"
                max="2100"
                value={newYear}
                onChange={(e) => setNewYear(e.target.value)}
                className="field w-40"
                placeholder="2016"
              />
            </div>
            <button type="button" onClick={add} className="btn-primary">
              <Plus size={17} /> Legg til i poolen
            </button>
          </div>
        </div>
      ) : tab === 'removed' ? (
        <div className="px-5 py-4 sm:px-7">
          {removedList.length === 0 ? (
            <p className="py-10 text-center text-slate-400">{removed.length === 0 ? 'Du har ikke fjernet noen spill.' : 'Ingen treff.'}</p>
          ) : (
            <ul className="max-h-[46vh] space-y-1.5 overflow-y-auto pr-1">
              {removedList.map((x) => (
                <li key={x.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-2 ring-1 ring-inset ring-white/[0.05]">
                  <span className="min-w-0 flex-1 pl-1">
                    <span className="block truncate font-semibold text-slate-300">{cleanTitle(x.title)}</span>
                    <span className="block text-[13px] text-slate-500">{x.year} · Fjernet fra poolen</span>
                  </span>
                  <button type="button" onClick={() => restore(x)} className="btn-ghost h-10 px-3 text-sm">
                    <Undo2 size={15} /> Legg tilbake
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="px-5 py-4 sm:px-7">
          <div className="relative">
            <label htmlFor="pool-search" className="sr-only">
              Søk i spillpoolen
            </label>
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input id="pool-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Søk etter tittel" className="field pl-10" />
          </div>
          {shownList.length === 0 ? (
            <p className="py-10 text-center text-slate-400">
              {tab === 'missing' && !needle ? 'Alle spillene i poolen har bilde.' : 'Ingen treff.'}
            </p>
          ) : (
            <ul className="mt-3 max-h-[46vh] space-y-1.5 overflow-y-auto pr-1">
              {shownList.map((e) => (
                <li key={e.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-2 ring-1 ring-inset ring-white/[0.05]">
                  {e.shown ? (
                    <Cover cover={e.shown} title={e.title} className="w-12 shrink-0 rounded-lg ring-1 ring-white/10" />
                  ) : (
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg border border-dashed border-white/15 text-slate-500">
                      <ImageOff size={18} />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-white">{e.title}</span>
                    <span className="block text-[13px] text-slate-400">
                      {e.year} · {SOURCE_LABEL[e.source]}
                      {pending[e.id] ? ' · nytt bilde' : ''}
                    </span>
                  </span>
                  {e.source !== 'games' ? (
                    <label className="btn-ghost h-10 cursor-pointer px-3 text-sm">
                      <ImageUp size={15} /> {e.shown ? 'Bytt bilde' : 'Last opp bilde'}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        aria-label={`Bilde til ${e.title} (${e.year})`}
                        onChange={(ev) => {
                          const f = ev.target.files?.[0];
                          ev.target.value = '';
                          if (f) setImageFor(e, f);
                        }}
                      />
                    </label>
                  ) : (
                    <span className="px-2 text-[13px] text-slate-500">Endres i loggen</span>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(e)}
                    aria-label={`Fjern ${e.title} (${e.year}) fra poolen`}
                    title={e.source === 'games' ? 'Fjern fra poolen. Spillet blir i loggen.' : 'Fjern fra poolen'}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-rose-200"
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 border-t border-white/[0.06] bg-ink-850/95 px-5 py-4 backdrop-blur sm:px-7">
        {error ? (
          <p className="mr-auto text-sm text-rose-300" role="alert">
            {error}
          </p>
        ) : (
          shared && changes > 0 && <p className="mr-auto text-[13px] text-slate-500">Lagring publiserer siden på nytt.</p>
        )}
        <button type="button" onClick={onClose} className="btn-ghost">
          Avbryt
        </button>
        <button type="button" onClick={save} disabled={busy || changes === 0} className="btn-primary">
          {busy ? 'Lagrer …' : 'Lagre spillpoolen'}
        </button>
      </div>
    </Modal>
  );
}
