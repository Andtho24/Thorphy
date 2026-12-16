import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CloudUpload, HardDriveUpload } from 'lucide-react';
import Header from './components/Header';
import NowPlaying from './components/NowPlaying';
import GameLibrary from './components/GameLibrary';
import GameDetail from './components/GameDetail';
import GameForm from './components/GameForm';
import BackupModal from './components/BackupModal';
import Footer from './components/Footer';
import StatsDashboard from './components/StatsDashboard';
import HomePreview from './components/HomePreview';
import CompletionShow from './components/CompletionShow';
import TopList from './components/TopList';
import MiniGames from './components/MiniGames';
import { VIEW_HASH } from './components/Header';
import { computeStats } from './lib/stats';
import { pickUpNext } from './lib/format';
import { Toast } from './components/ui';
import { SORTS } from './lib/constants';
import { SAMPLE_GAMES } from './lib/sampleGames';
import {
  cleanupCovers,
  clearLocalGames,
  dataUrlToBlob,
  deleteCover,
  exportBackup,
  getCover,
  loadGames,
  loadUi,
  normalizeGame,
  putCover,
  saveGames,
  saveUi,
} from './lib/storage';
import {
  buildPage,
  clearStash,
  connectClaude,
  fetchGamesJson,
  isAdminBrowser,
  isPublishedPage,
  isReadOnlyError,
  publishErrorMessage,
  readEmbeddedGames,
  setAdminBrowser,
  setStash,
  takeStash,
  uploadErrorMessage,
  waitForClaude,
} from './lib/backend';

const DEFAULT_UI = { tab: 'all', sort: 'recent', platform: 'all', genre: 'all', platinumOnly: false };
const TAB_IDS = ['all', 'playing', 'completed', 'planned', 'backlog'];
const readView = () => {
  const h = window.location.hash;
  if (h === '#alle-spill') return 'games';
  if (h === '#topplista') return 'top';
  if (h === '#minispill') return 'mini';
  return 'home';
};

/* Egen hosting: #admin slår på redigering i denne nettleseren. */
if (window.location.hash === '#admin') {
  setAdminBrowser(true);
  window.location.hash = '#forside';
}

const sampleList = () => SAMPLE_GAMES.map(normalizeGame);
const PUBLISHED = isPublishedPage();
const EMBEDDED = PUBLISHED ? readEmbeddedGames() : null;
const STARTUP_STASH = PUBLISHED ? takeStash() : null;

function initialUi() {
  const u = { ...DEFAULT_UI, ...(loadUi() || {}) };
  if (!TAB_IDS.includes(u.tab)) u.tab = 'all';
  if (!SORTS.some((s) => s.id === u.sort)) u.sort = 'recent';
  u.platinumOnly = Boolean(u.platinumOnly);
  return u;
}

const assetId = (cover) => (cover?.startsWith('asset:') ? cover.slice(6) : null);

export default function App() {
  /* mode: 'pending' → venter på Claude, 'claude' → delt logg, 'local' → nettleserlagring */
  /* mode: 'pending' | 'claude' (delt logg i Claude) | 'static' (games.json på egen hosting) | 'local' (bare nettleseren) */
  const [backend, setBackend] = useState({ mode: 'pending', canEdit: false });
  const [remoteJson, setRemoteJson] = useState(null);
  const [games, setGames] = useState(() => EMBEDDED ?? loadGames() ?? sampleList());
  const [storageOk, setStorageOk] = useState(true);
  const [ui, setUi] = useState(initialUi);
  const [viewerPreview, setViewerPreview] = useState(false);
  const [view, setView] = useState(() => (window.location.hash ? readView() : STARTUP_STASH?.view || 'home'));
  const skipScroll = useRef(false);
  const [detailId, setDetailId] = useState(null);
  const [form, setForm] = useState(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [finishingId, setFinishingId] = useState(null);
  const [legacy, setLegacy] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const toastRef = useRef(null);
  const timerRef = useRef(null);
  const gamesRef = useRef(games);
  gamesRef.current = games;

  const editMode = backend.canEdit && !viewerPreview;
  const modeRef = useRef(backend.mode);
  modeRef.current = backend.mode;
  const shared = backend.mode === 'claude';

  /* ---------- Koble til Claude, ellers games.json, ellers lokal lagring ---------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      const claude = PUBLISHED ? await waitForClaude(3000) : null;
      if (!alive) return;
      if (claude) {
        const b = await connectClaude(claude);
        if (alive) setBackend({ mode: 'claude', ...b });
        return;
      }
      const remote = await fetchGamesJson();
      if (!alive) return;
      if (remote) {
        const admin = isAdminBrowser();
        const draft = admin ? loadGames() : null;
        setRemoteJson(JSON.stringify(remote));
        setGames(draft ?? remote);
        setBackend({ mode: 'static', canEdit: admin });
      } else {
        if (PUBLISHED) {
          const local = loadGames();
          if (local) setGames(local);
        }
        setBackend({ mode: 'local', canEdit: true });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  /* ---------- To visninger: #forside og #alle-spill ---------- */
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#admin') {
        // Admin-modus for egen hosting (gjelder ikke Claude-versjonen)
        if (modeRef.current === 'static') {
          setAdminBrowser(true);
          window.location.hash = '#forside';
          window.location.reload();
        } else window.location.hash = '#forside';
        return;
      }
      setView(readView());
      if (skipScroll.current) skipScroll.current = false;
      else window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('hashchange', onHash);
    if (!window.location.hash && view !== 'home') {
      skipScroll.current = true;
      window.location.hash = VIEW_HASH[view];
    }
    return () => window.removeEventListener('hashchange', onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (target, patch) => {
    if (patch) setUi((u) => ({ ...u, platform: 'all', genre: 'all', platinumOnly: false, ...patch }));
    const hash = VIEW_HASH[target] || '#forside';
    if (window.location.hash !== hash) window.location.hash = hash;
    else window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const gamesJson = useMemo(() => JSON.stringify(games), [games]);
  const hasDraft = backend.mode === 'static' && backend.canEdit && remoteJson != null && gamesJson !== remoteJson;
  useEffect(() => {
    if (backend.mode === 'local') setStorageOk(saveGames(games));
    else if (backend.mode === 'static' && backend.canEdit) {
      if (hasDraft) setStorageOk(saveGames(games));
      else clearLocalGames();
    }
  }, [games, backend.mode, backend.canEdit, hasDraft]);

  const downloadGamesJson = async () => {
    const json = await exportBackup(gamesRef.current);
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'games.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const discardDraft = () => {
    if (remoteJson == null) return;
    setGames(JSON.parse(remoteJson).map(normalizeGame).filter(Boolean));
    clearLocalGames();
    notify('Lokale endringer er forkastet');
  };
  useEffect(() => saveUi(ui), [ui]);

  /* Etter publisering lastes siden på nytt: hopp tilbake til samme sted. */
  useEffect(() => {
    if (STARTUP_STASH?.scrollY) requestAnimationFrame(() => window.scrollTo(0, STARTUP_STASH.scrollY));
  }, []);

  /* ---------- Meldinger ---------- */
  const closeToast = useCallback((expired = true) => {
    clearTimeout(timerRef.current);
    const t = toastRef.current;
    toastRef.current = null;
    setToast(null);
    if (expired) t?.onExpire?.();
  }, []);

  const notify = useCallback(
    (message, opts = {}) => {
      if (toastRef.current) closeToast(true);
      const t = { id: Date.now(), message, ...opts };
      toastRef.current = t;
      setToast(t);
      timerRef.current = setTimeout(() => closeToast(true), opts.duration ?? 4000);
    },
    [closeToast],
  );

  const runToastAction = () => {
    const t = toastRef.current;
    closeToast(false);
    t?.action?.run();
  };

  const storageWarned = useRef(false);
  useEffect(() => {
    if (!storageOk && !storageWarned.current) {
      storageWarned.current = true;
      notify('Kunne ikke lagre i nettleseren. Endringer forsvinner ved oppdatering.', { tone: 'error', duration: 8000 });
    }
  }, [storageOk, notify]);

  /* ---------- Bilder ---------- */
  const deleteAssets = useCallback(
    (refs, stillUsed) => {
      if (!backend.assets) return;
      const used = new Set(stillUsed.map((g) => g.cover));
      for (const ref of refs) {
        const id = assetId(ref);
        if (id && !used.has(ref)) backend.assets.delete(id).catch(() => {});
      }
    },
    [backend.assets],
  );

  /** Lagrer et behandlet bilde og returnerer cover-verdien som skal stå på spillet. */
  const storeCover = async ({ blob, dataUrl }, id) => {
    if (shared) {
      if (!backend.assets) throw new Error('Du har ikke tilgang til å laste opp bilder her.');
      try {
        const r = await backend.assets.upload(blob, { type: blob.type || 'image/webp' });
        return `asset:${r.id}`;
      } catch (e) {
        throw new Error(uploadErrorMessage(e));
      }
    }
    const key = `${id}-${Date.now().toString(36)}`;
    try {
      await putCover(key, dataUrl);
      return `idb:${key}`;
    } catch {
      return dataUrl;
    }
  };
  const storeDataUrl = (dataUrl, id) => storeCover({ dataUrl, blob: dataUrlToBlob(dataUrl) }, id);

  /* ---------- Lagring ---------- */
  /**
   * Lagrer en ny versjon av loggen.
   * Lokalt: oppdaterer state (localStorage-effekten lagrer).
   * Delt: publiserer siden på nytt med nye data; siden lastes deretter inn igjen.
   */
  const commit = async (next, { message, undoable = false, replaced = [], uploaded = [] } = {}) => {
    const prev = gamesRef.current;
    if (!shared) {
      setGames(next);
      for (const ref of replaced) if (ref?.startsWith('idb:')) deleteCover(ref.slice(4));
      notify(
        message,
        undoable
          ? { duration: 7000, action: { label: 'Angre', run: () => setGames(prev) }, onExpire: () => cleanupCovers(prev, next) }
          : {},
      );
      return;
    }

    const html = buildPage(next);
    if (!html) {
      const err = new Error('Fant ikke sidens kildekode, så endringen kan ikke lagres her.');
      notify(err.message, { tone: 'error', duration: 8000 });
      throw err;
    }
    setSaving(true);
    setGames(next);
    notify('Lagrer og publiserer …', { tone: 'busy', duration: 120000 });
    setStash({ at: Date.now(), message, undo: undoable ? prev : null, replaced, scrollY: window.scrollY, view });
    try {
      await backend.artifact.publish(html);
      // Siden lastes nå inn på nytt med den nye versjonen.
    } catch (e) {
      clearStash();
      setGames(prev);
      setSaving(false);
      deleteAssets(uploaded, prev);
      if (isReadOnlyError(e)) setBackend((b) => ({ ...b, canEdit: false }));
      const msg = publishErrorMessage(e);
      notify(msg, { tone: e?.code === 'conflict' ? 'busy' : 'error', duration: e?.code === 'conflict' ? 120000 : 8000 });
      throw new Error(msg);
    }
  };

  /* Etter en publisering: vis melding, tilby angre og rydd opp gamle bilder. */
  const stashHandled = useRef(false);
  useEffect(() => {
    if (backend.mode !== 'claude' || stashHandled.current) return;
    stashHandled.current = true;
    const s = STARTUP_STASH;
    if (!s?.message) return;
    if (s.replaced?.length) deleteAssets(s.replaced, gamesRef.current);
    if (s.undo && backend.canEdit) {
      const before = s.undo.map(normalizeGame).filter(Boolean);
      notify(s.message, {
        duration: 9000,
        action: { label: 'Angre', run: () => commit(before, { message: 'Endringen er angret' }).catch(() => {}) },
        onExpire: () => deleteAssets(before.map((g) => g.cover), gamesRef.current),
      });
    } else {
      notify(s.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend.mode]);

  /* Spill lagt inn i forrige versjon (bare i denne nettleseren) → tilby å flytte dem. */
  useEffect(() => {
    if (backend.mode !== 'claude' || !backend.canEdit) return;
    const local = loadGames();
    if (!local) return;
    const ids = new Set(gamesRef.current.map((g) => g.id));
    const extra = local.filter((g) => !g.sample && !ids.has(g.id));
    if (extra.length) setLegacy(extra);
    else clearLocalGames();
  }, [backend.mode, backend.canEdit]);

  const migrateLegacy = async () => {
    setSaving(true);
    try {
      const moved = [];
      const uploaded = [];
      for (const g of legacy) {
        let cover = g.cover;
        if (cover.startsWith('idb:')) {
          const data = await getCover(cover.slice(4));
          cover = data ? await storeDataUrl(data, g.id) : '';
        } else if (/^data:image\/(png|jpe?g|webp|gif)/.test(cover)) {
          cover = await storeDataUrl(cover, g.id);
        }
        if (cover.startsWith('asset:')) uploaded.push(cover);
        moved.push({ ...g, cover });
      }
      await commit([...moved, ...gamesRef.current], {
        message: `${moved.length} spill er flyttet inn i den delte loggen`,
        uploaded,
      });
    } catch (e) {
      setSaving(false);
      notify(e.message || 'Kunne ikke flytte spillene.', { tone: 'error', duration: 8000 });
    }
  };

  /* ---------- Avledede data ---------- */
  const nowPlaying = useMemo(
    () => games.filter((g) => g.status === 'playing').sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null,
    [games],
  );

  const stats = useMemo(() => computeStats(games), [games]);
  const upNext = useMemo(() => pickUpNext(games), [games]);

  const hasSamples = games.some((g) => g.sample);
  const onlySamples = hasSamples && games.every((g) => g.sample);
  const detail = detailId ? games.find((g) => g.id === detailId) ?? null : null;
  const finishing = finishingId ? games.find((g) => g.id === finishingId) ?? null : null;

  /* ---------- Handlinger ---------- */
  /** Bare ett spill kan være «Neste i køen». «Spiller nå» kan flytte tidligere spill til Kommende. */
  const applyFrontPage = (list, game, { demote = false } = {}) => {
    const now = Date.now();
    const demoted = [];
    const next = list.map((g) => {
      if (g.id === game.id) return game;
      let x = g;
      if (game.upNext && x.upNext) x = { ...x, upNext: false };
      if (game.status === 'playing' && demote && x.status === 'playing') {
        demoted.push(x.title);
        x = { ...x, status: 'planned', updatedAt: now };
      }
      return x;
    });
    return { next, demoted };
  };
  const movedText = (titles) => (titles.length ? ` «${titles.join('» og «')}» er flyttet til Kommende.` : '');

  const saveGame = async (game, { oldCover, newCover, demote } = {}) => {
    const list = gamesRef.current;
    const exists = list.some((g) => g.id === game.id);
    const { next, demoted } = applyFrontPage(exists ? list : [game, ...list], game, { demote });
    if (!exists) {
      const nextUi = {
        ...ui,
        tab: game.status === 'playing' ? 'all' : game.status,
        platform: 'all',
        genre: 'all',
        platinumOnly: false,
      };
      setUi(nextUi);
      saveUi(nextUi);
    }
    await commit(next, {
      message: (exists ? 'Endringene er lagret.' : `«${game.title}» er lagt til.`) + movedText(demoted),
      replaced: oldCover && oldCover !== game.cover ? [oldCover] : [],
      uploaded: newCover ? [newCover] : [],
    });
    setForm(null);
  };

  const playNow = (id) => {
    const g = gamesRef.current.find((x) => x.id === id);
    if (!g) return;
    const updated = normalizeGame({ ...g, status: 'playing', upNext: false, updatedAt: Date.now() });
    const { next, demoted } = applyFrontPage(gamesRef.current, updated, { demote: true });
    setDetailId(null);
    commit(next, { message: `«${g.title}» er nå Spiller nå.${movedText(demoted)}`, undoable: true }).catch(() => {});
  };

  const queueNext = (id) => {
    const g = gamesRef.current.find((x) => x.id === id);
    if (!g) return;
    const updated = normalizeGame({ ...g, upNext: true, updatedAt: Date.now() });
    const { next } = applyFrontPage(gamesRef.current, updated);
    setDetailId(null);
    commit(next, { message: `«${g.title}» er neste i køen.`, undoable: true }).catch(() => {});
  };

  const finishGame = async (final, { rankText }) => {
    const next = gamesRef.current.map((g) => (g.id === final.id ? final : g));
    await commit(next, { message: `«${final.title}» er fullført og havnet på ${rankText}` });
    setFinishingId(null);
  };

  const deleteGame = (id) => {
    const g = gamesRef.current.find((x) => x.id === id);
    if (!g) return;
    setDetailId(null);
    commit(
      gamesRef.current.filter((x) => x.id !== id),
      { message: `«${g.title}» ble slettet`, undoable: true },
    ).catch(() => {});
  };

  const removeSamples = () =>
    commit(
      gamesRef.current.filter((g) => !g.sample),
      { message: 'Eksempelspillene er fjernet', undoable: true },
    ).catch(() => {});

  const showPlanned = () => go('games', { tab: 'planned' });

  const openAdd = () => setForm({ game: null });

  return (
    <div id="top" className="min-h-screen bg-ink-900 text-slate-100">
      <Header
        view={view}
        editMode={editMode}
        canEdit={backend.canEdit}
        viewerPreview={viewerPreview}
        onTogglePreview={() => setViewerPreview((v) => !v)}
        onAdd={openAdd}
      />

      {legacy && editMode && (
        <div className="border-b border-cyan-400/20 bg-cyan-400/[0.07]">
          <div className="wrap flex flex-wrap items-center gap-3 py-3">
            <HardDriveUpload size={20} className="shrink-0 text-cyan-300" />
            <p className="min-w-[14rem] flex-1 text-[15px] text-slate-200">
              Fant {legacy.length} spill du la inn i forrige versjon. De ligger bare i denne nettleseren, så seerne ser dem ikke.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={migrateLegacy} disabled={saving} className="btn-primary h-10 px-3.5 text-sm">
                Legg dem i den delte loggen
              </button>
              <button
                type="button"
                onClick={() => {
                  clearLocalGames();
                  setLegacy(null);
                }}
                className="btn-ghost h-10 px-3.5 text-sm"
              >
                Forkast
              </button>
            </div>
          </div>
        </div>
      )}

      {hasDraft && editMode && (
        <div className="border-b border-cyan-400/20 bg-cyan-400/[0.07]">
          <div className="wrap flex flex-wrap items-center gap-3 py-3">
            <CloudUpload size={20} className="shrink-0 text-cyan-300" />
            <p className="min-w-[14rem] flex-1 text-[15px] text-slate-200">
              Du har endringer som bare ligger i denne nettleseren. Last ned games.json og last den opp i GitHub-repoet ditt, så ser seerne dem.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={downloadGamesJson} className="btn-primary h-10 px-3.5 text-sm">
                Last ned games.json
              </button>
              <button type="button" onClick={discardDraft} className="btn-ghost h-10 px-3.5 text-sm">
                Forkast endringer
              </button>
            </div>
          </div>
        </div>
      )}

      <main>
        {view === 'home' ? (
          <>
        <NowPlaying
          game={nowPlaying}
          upNext={upNext}
          editMode={editMode}
          onFinish={setFinishingId}
          onStart={playNow}
          onShowAll={() => go('games', { tab: 'all' })}
          hasSamples={hasSamples}
          onlySamples={onlySamples}
          onOpen={setDetailId}
          onEdit={(g) => setForm({ game: g })}
          onAdd={openAdd}
          onShowPlanned={showPlanned}
          onRemoveSamples={removeSamples}
        />
        <StatsDashboard stats={stats} />
        <HomePreview games={games} onOpen={setDetailId} onGo={(patch) => go('games', patch)} />
          </>
        ) : view === 'top' ? (
          <TopList games={games} editMode={editMode} onOpen={setDetailId} />
        ) : view === 'mini' ? (
          <MiniGames />
        ) : (
          <GameLibrary games={games} upNextId={upNext?.id} ui={ui} setUi={setUi} editMode={editMode} onOpen={setDetailId} onAdd={openAdd} />
        )}
      </main>

      <Footer
        mode={backend.mode}
        editMode={editMode}
        storageOk={storageOk}
        onBackup={() => setBackupOpen(true)}
        onDownload={downloadGamesJson}
        onLeaveAdmin={() => {
          setAdminBrowser(false);
          window.location.reload();
        }}
        onReset={() => commit(sampleList(), { message: 'Loggen er tilbakestilt til eksempeldata', undoable: true }).catch(() => {})}
      />

      {detail && (
        <GameDetail
          game={detail}
          editMode={editMode}
          isUpNext={upNext?.id === detail.id}
          onPlayNow={() => playNow(detail.id)}
          onQueue={() => queueNext(detail.id)}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setDetailId(null);
            setForm({ game: detail });
          }}
          onDelete={() => deleteGame(detail.id)}
          onFinish={() => {
            setDetailId(null);
            setFinishingId(detail.id);
          }}
        />
      )}
      {finishing && editMode && (
        <CompletionShow game={finishing} games={games} onClose={() => setFinishingId(null)} onSave={finishGame} />
      )}
      {form && (
        <GameForm
          initial={form.game}
          games={games}
          shared={shared}
          storeCover={storeCover}
          onCancel={() => setForm(null)}
          onSave={saveGame}
        />
      )}
      {backupOpen && (
        <BackupModal
          games={games}
          shared={shared}
          storeImage={storeDataUrl}
          onClose={() => setBackupOpen(false)}
          onImport={async (list) => {
            setBackupOpen(false);
            await commit(list, { message: `${list.length} spill importert`, undoable: true }).catch(() => {});
          }}
        />
      )}
      <Toast toast={toast} onAction={runToastAction} onClose={() => closeToast(true)} />
    </div>
  );
}
