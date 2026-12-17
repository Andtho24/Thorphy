import { useEffect, useRef, useState } from 'react';
import { Bookmark, CalendarClock, CircleCheck, ImageUp, Link2, ListPlus, Minus, Plus, Radio, Trash2, Trophy, Upload } from 'lucide-react';
import Cover from './Cover';
import { LiveDot, Modal, SelectBox } from './ui';
import { PlatinumIcon } from './Platinum';
import { CRITERIA, GENRES, PLATFORMS, STATUS, STATUS_NOTES, STATUS_ORDER } from '../lib/constants';
import { fmtScore, isImagePath, isUrl, MONTH_NAMES, scoreLabel, thisMonth, totalScore, uid } from '../lib/format';
import { normalizeGame, processImageFile } from '../lib/storage';

const STATUS_ICON = { playing: Radio, completed: CircleCheck, planned: CalendarClock, backlog: Bookmark };
const DEFAULT_RATINGS = Object.fromEntries(CRITERIA.map((c) => [c.key, 7.5]));
const pct = (v, min, max) => `${((v - min) / (max - min)) * 100}%`;

function Field({ id, label, hint, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[13px] text-slate-500">{hint}</p>}
    </div>
  );
}

/** Måned + år som to nedtrekkslister (fungerer likt i alle nettlesere). Verdi: 'ÅÅÅÅ-MM' eller ''. */
export function MonthYear({ id, value, onChange, fromYear, toYear }) {
  const [y, setY] = useState(value ? value.slice(0, 4) : '');
  const [m, setM] = useState(value ? value.slice(5, 7) : '');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    onChange(y && m ? `${y}-${m}` : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, m]);
  const years = [];
  for (let yy = toYear; yy >= fromYear; yy--) years.push(String(yy));
  if (y && !years.includes(y)) years.push(y);
  return (
    <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-2">
      <SelectBox id={id} value={m} onChange={setM}>
        <option value="">Måned</option>
        {MONTH_NAMES.map((n, i) => (
          <option key={n} value={String(i + 1).padStart(2, '0')}>
            {n}
          </option>
        ))}
      </SelectBox>
      <SelectBox id={`${id}-year`} label="År" value={y} onChange={setY}>
        <option value="">År</option>
        {years.map((yy) => (
          <option key={yy} value={yy}>
            {yy}
          </option>
        ))}
      </SelectBox>
    </div>
  );
}

function RatingEditor({ ratings, onChange }) {
  const total = totalScore(ratings);
  const step = (key, d) => onChange(key, Math.min(10, Math.max(1, ratings[key] + d)));
  return (
    <fieldset className="rounded-2xl bg-ink-950/60 p-4 ring-1 ring-inset ring-white/[0.07] sm:p-5">
      <legend className="sr-only">Karakter</legend>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-white">Karakter</h3>
          <p className="mt-0.5 text-sm text-slate-400">1–10 i steg på 0,5. Totalscore er snittet av de fem.</p>
        </div>
        <div className="text-right">
          <p className="text-[13px] text-slate-400">Totalscore</p>
          <p className="font-display text-4xl font-bold leading-none tabular-nums text-cyan-300" aria-live="polite">
            {fmtScore(total)}
          </p>
          <p className="mt-1 text-[13px] text-slate-400">{scoreLabel(total)}</p>
        </div>
      </div>
      <div className="mt-5 space-y-4">
        {CRITERIA.map(({ key, label, icon: Icon }) => {
          const v = ratings[key];
          return (
            <div key={key}>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={`r-${key}`} className="flex items-center gap-2 text-[15px] text-slate-200">
                  <Icon size={16} className="shrink-0 text-cyan-300/80" />
                  {label}
                </label>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Senk ${label}`}
                    onClick={() => step(key, -0.5)}
                    className="grid h-9 w-9 place-items-center rounded-lg text-slate-300 ring-1 ring-inset ring-white/10 hover:bg-white/10 hover:text-white"
                  >
                    <Minus size={14} />
                  </button>
                  <output htmlFor={`r-${key}`} className="w-11 text-center font-display text-lg font-semibold tabular-nums text-white">
                    {fmtScore(v)}
                  </output>
                  <button
                    type="button"
                    aria-label={`Øk ${label}`}
                    onClick={() => step(key, 0.5)}
                    className="grid h-9 w-9 place-items-center rounded-lg text-slate-300 ring-1 ring-inset ring-white/10 hover:bg-white/10 hover:text-white"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
              <input
                id={`r-${key}`}
                type="range"
                min="1"
                max="10"
                step="0.5"
                value={v}
                onChange={(e) => onChange(key, Number(e.target.value))}
                className="range mt-1"
                style={{ '--p': pct(v, 1, 10) }}
                aria-valuetext={fmtScore(v)}
              />
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

export function PlatinumToggle({ id = 'f-platinum', checked, onChange, large = false }) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 ring-1 ring-inset transition ${large ? 'h-16 text-lg' : 'h-11 text-[15px]'} ${
        checked ? 'bg-cyan-400/10 text-cyan-200 ring-cyan-400/60' : 'bg-ink-950/70 text-slate-300 ring-white/10 hover:ring-white/20'
      }`}
    >
      <span className="flex items-center gap-2 font-medium">
        <PlatinumIcon className={large ? 'h-11' : 'h-7'} glow={checked} /> Platinum / 100 %
      </span>
      <span className={`relative h-6 w-10 shrink-0 rounded-full transition ${checked ? 'bg-cyan-400' : 'bg-white/15'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

/** Troféer låst opp / totalt, med prosent regnet ut live. Verdiene kan være '' (tomt). */
export function TrophyFields({ idPrefix = 'f', earned, total, onChange, large = false }) {
  const t = Number(total) || 0;
  const e = Number(earned) || 0;
  const pct = t > 0 ? Math.round((Math.min(e, t) / t) * 100) : null;
  const box = `field text-center tabular-nums ${large ? 'h-14 w-24 text-xl' : 'w-20'}`;
  return (
    <div>
      <span id={`${idPrefix}-trophies-label`} className="label">
        Troféer låst opp
      </span>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-labelledby={`${idPrefix}-trophies-label`}>
        <label htmlFor={`${idPrefix}-earned`} className="sr-only">
          Låst opp
        </label>
        <input
          id={`${idPrefix}-earned`}
          type="number"
          inputMode="numeric"
          min="0"
          value={earned}
          onChange={(ev) => onChange({ trophiesEarned: ev.target.value })}
          placeholder="8"
          className={box}
        />
        <span className="text-slate-400">av</span>
        <label htmlFor={`${idPrefix}-total`} className="sr-only">
          Totalt antall troféer
        </label>
        <input
          id={`${idPrefix}-total`}
          type="number"
          inputMode="numeric"
          min="0"
          value={total}
          onChange={(ev) => onChange({ trophiesTotal: ev.target.value })}
          placeholder="44"
          className={box}
        />
        <span className={`ml-1 font-display font-semibold tabular-nums ${large ? 'text-2xl' : 'text-lg'} ${pct != null ? 'text-cyan-300' : 'text-slate-600'}`}>
          {pct != null ? `${pct} %` : '– %'}
        </span>
      </div>
      {pct != null && (
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
          <div className="h-full rounded-full bg-cyan-400" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

const isLink = (s) => isUrl(s) || isImagePath(s);
const listNames = (gs) => gs.map((x) => `«${x.title}»`).join(' og ');

/** Valg for forsiden: «Spiller nå» (status) og «Neste i køen». */
function FrontPagePicker({ g, setG, others, demote, setDemote }) {
  const playingOthers = others.filter((x) => x.status === 'playing');
  const currentNext = others.find((x) => x.upNext && x.status !== 'playing' && x.status !== 'completed');
  if (g.status === 'completed') return null;
  if (g.status === 'playing') {
    return (
      <div className="rounded-xl bg-cyan-400/[0.07] p-3.5 text-[15px] ring-1 ring-inset ring-cyan-400/25">
        <p className="flex items-center gap-2.5 text-cyan-200">
          <LiveDot small /> Vises som «Spiller nå» øverst på forsiden.
        </p>
        {playingOthers.length > 0 && (
          <label htmlFor="f-demote" className="mt-3 flex cursor-pointer items-start gap-2.5 text-slate-300">
            <input
              id="f-demote"
              type="checkbox"
              checked={demote}
              onChange={(e) => setDemote(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-cyan-400"
            />
            <span>Flytt {listNames(playingOthers)} til Kommende</span>
          </label>
        )}
      </div>
    );
  }
  return (
    <div>
      <button
        type="button"
        id="f-upnext"
        role="switch"
        aria-checked={g.upNext}
        onClick={() => setG((p) => ({ ...p, upNext: !p.upNext }))}
        className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left ring-1 ring-inset transition ${
          g.upNext ? 'bg-cyan-400/10 text-cyan-200 ring-cyan-400/60' : 'bg-ink-950/70 text-slate-300 ring-white/10 hover:ring-white/20'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <ListPlus size={18} className="shrink-0" />
          <span>
            <span className="block text-[15px] font-medium">Neste i køen</span>
            <span className="block text-[13px] text-slate-400">Vises rett under «Spiller nå» på forsiden</span>
          </span>
        </span>
        <span className={`relative h-6 w-10 shrink-0 rounded-full transition ${g.upNext ? 'bg-cyan-400' : 'bg-white/15'}`}>
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${g.upNext ? 'left-[18px]' : 'left-0.5'}`} />
        </span>
      </button>
      {g.upNext && currentNext && <p className="mt-1.5 text-[13px] text-slate-400">Erstatter «{currentNext.title}» som neste i køen.</p>}
    </div>
  );
}

export default function GameForm({ initial, preset, games = [], shared, storeCover, onSave, onCancel }) {
  const editing = Boolean(initial);
  const nowYear = new Date().getFullYear();
  const [g, setG] = useState(() =>
    initial
      ? {
          ...initial,
          releaseYear: initial.releaseYear ?? '',
          hours: initial.hours || '',
          trophiesEarned: initial.trophiesEarned ?? '',
          trophiesTotal: initial.trophiesTotal ?? '',
        }
      : {
          title: '',
          status: 'completed',
          platform: 'PS5',
          genre: '',
          releaseYear: '',
          completedDate: thisMonth(),
          plannedFor: '',
          hours: '',
          platinum: false,
          progress: 0,
          trophiesEarned: '',
          trophiesTotal: '',
          upNext: false,
          statusNote: '',
          notes: '',
          ratings: DEFAULT_RATINGS,
          cover: '',
          // Hentet fra spillpoolen: tittel, år og bilde er fylt ut
          ...(preset || {}),
        },
  );
  const set = (k, v) => setG((p) => ({ ...p, [k]: v }));
  const setStatus = (s) =>
    setG((p) => ({
      ...p,
      status: s,
      upNext: s === 'playing' || s === 'completed' ? false : p.upNext,
      completedDate: s === 'completed' && !p.completedDate ? thisMonth() : p.completedDate,
    }));
  const others = games.filter((x) => x.id !== initial?.id);
  const [demote, setDemote] = useState(true);
  const setRating = (k, v) => setG((p) => ({ ...p, ratings: { ...p.ratings, [k]: v } }));
  const setTrophies = (patch) => setG((p) => ({ ...p, ...patch }));
  const setPlatinum = (on) =>
    setG((p) => ({ ...p, platinum: on, trophiesEarned: on && Number(p.trophiesTotal) > 0 ? p.trophiesTotal : p.trophiesEarned }));

  const allowUrl = !shared;
  const [coverTab, setCoverTab] = useState(allowUrl && isLink(initial?.cover) ? 'url' : 'upload');
  const [upload, setUpload] = useState(null);
  const [urlText, setUrlText] = useState(isLink(initial?.cover) ? initial.cover : '');
  const [coverMsg, setCoverMsg] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const titleRef = useRef(null);

  useEffect(() => {
    if (!editing && window.matchMedia?.('(pointer: fine)').matches) titleRef.current?.focus();
  }, [editing]);

  const previewCover = upload?.dataUrl ?? g.cover;
  const hasCustomCover = Boolean(upload) || (g.cover && !g.cover.startsWith('gen:'));

  async function handleFile(file) {
    setCoverMsg({ tone: 'info', text: 'Behandler bildet …' });
    try {
      const r = await processImageFile(file);
      setUpload({ dataUrl: r.dataUrl, blob: r.blob });
      if (r.out < 1024) {
        setCoverMsg({
          tone: 'warn',
          text: `Bildet er ${r.out} × ${r.out} px etter beskjæring og kan bli litt uskarpt. Anbefalt er 1024 × 1024.`,
        });
      } else if (r.width === r.height) {
        setCoverMsg({ tone: 'ok', text: `Klart: ${r.out} × ${r.out} px.` });
      } else {
        setCoverMsg({ tone: 'ok', text: `Beskåret fra ${r.width} × ${r.height} til 1024 × 1024 px.` });
      }
    } catch (e) {
      setCoverMsg({ tone: 'error', text: e.message || 'Kunne ikke lese bildet.' });
    }
  }

  function applyUrl() {
    const u = urlText.trim();
    if (!u) return;
    if (!isLink(u)) {
      setCoverMsg({ tone: 'error', text: 'Skriv en lenke som starter med https://, eller en sti som covers/spill.webp.' });
      return;
    }
    setUpload(null);
    set('cover', u);
    setCoverMsg({ tone: 'info', text: 'Laster bildet …' });
  }

  function onPreviewStatus(s) {
    if (!isLink(s.src)) return;
    if (!s.ok) {
      setCoverMsg({
        tone: 'error',
        text: 'Bildet kunne ikke lastes. Sjekk lenken eller filnavnet, eller last opp bildet i stedet.',
      });
    } else if (s.w === s.h && s.w >= 1024) {
      setCoverMsg({ tone: 'ok', text: `${s.w} × ${s.h} px – perfekt.` });
    } else {
      setCoverMsg({
        tone: 'warn',
        text: `Bildet er ${s.w} × ${s.h} px. Anbefalt er 1024 × 1024 (1:1); det vises beskåret til kvadrat.`,
      });
    }
  }

  function clearCover() {
    setUpload(null);
    set('cover', '');
    setUrlText('');
    setCoverMsg(null);
  }

  async function submit(e) {
    e.preventDefault();
    if (!g.title.trim()) {
      setError('Gi spillet en tittel.');
      titleRef.current?.focus();
      return;
    }
    setError('');
    setBusy(true);
    const id = initial?.id ?? uid();
    let cover = g.cover;
    let newCover = null;
    if (upload) {
      try {
        cover = await storeCover(upload, id);
        newCover = cover;
      } catch (err) {
        setError(err.message || 'Kunne ikke laste opp bildet.');
        setBusy(false);
        return;
      }
    }
    const now = Date.now();
    const game = normalizeGame({
      ...g,
      id,
      cover,
      hours: g.hours === '' ? 0 : g.hours,
      releaseYear: g.releaseYear === '' ? null : g.releaseYear,
      trophiesEarned: g.trophiesEarned === '' ? null : g.trophiesEarned,
      trophiesTotal: g.trophiesTotal === '' ? null : g.trophiesTotal,
      sample: false,
      addedAt: initial?.addedAt ?? now,
      updatedAt: now,
    });
    try {
      await onSave(game, { oldCover: initial?.cover !== cover ? initial?.cover : null, newCover, demote });
    } catch (err) {
      setError(err.message || 'Kunne ikke lagre. Prøv igjen.');
      setBusy(false);
    }
  }

  const msgColor = { ok: 'text-cyan-300', warn: 'text-amber-200', error: 'text-rose-300', info: 'text-slate-400' };

  return (
    <Modal onClose={onCancel} labelledBy="form-title" maxWidth="max-w-5xl">
      <form onSubmit={submit} noValidate>
        <div className="border-b border-white/[0.06] px-5 py-5 pr-16 sm:px-7">
          <h2 id="form-title" className="font-display text-2xl font-bold text-white">
            {editing ? 'Rediger spill' : 'Legg til spill'}
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">Felt merket med * må fylles ut.</p>
        </div>

        <div className="grid gap-8 px-5 py-6 sm:px-7 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
          {/* Cover */}
          <div>
            <span className="label">Coverbilde (1:1)</span>
            <Cover
              cover={previewCover}
              title={g.title || 'Nytt spill'}
              alt="Forhåndsvisning av cover"
              eager
              onStatus={onPreviewStatus}
              className="mx-auto max-w-[260px] rounded-2xl ring-1 ring-white/10 md:max-w-none"
            />

            {allowUrl && (
            <div className="mt-4 grid grid-cols-2 rounded-xl bg-ink-950/70 p-1 ring-1 ring-inset ring-white/10">
              {[
                ['upload', 'Last opp', Upload],
                ['url', 'Bilde-URL', Link2],
              ].map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={coverTab === id}
                  onClick={() => setCoverTab(id)}
                  className={`flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition ${
                    coverTab === id ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
            )}

            {coverTab === 'upload' ? (
              <label
                htmlFor="f-cover-file"
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFile(file);
                }}
                className={`mt-3 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-4 py-4 text-center transition ${
                  dragOver ? 'border-cyan-400 bg-cyan-400/10' : 'border-white/15 hover:border-cyan-400/60 hover:bg-white/[0.03]'
                }`}
              >
                <ImageUp size={22} className="text-cyan-300" />
                <span className="text-[15px] font-medium text-white">Velg bilde eller dra det hit</span>
                <span className="text-[13px] text-slate-400">Beskjæres automatisk til 1024 × 1024</span>
                {shared && <span className="text-[13px] text-slate-500">Lastes opp når du lagrer</span>}
                <input
                  id="f-cover-file"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                    e.target.value = '';
                  }}
                />
              </label>
            ) : (
              <div className="mt-3 flex gap-2">
                <label htmlFor="f-cover-url" className="sr-only">
                  Bilde-URL
                </label>
                <input
                  id="f-cover-url"
                  type="url"
                  inputMode="url"
                  value={urlText}
                  onChange={(e) => setUrlText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyUrl();
                    }
                  }}
                  placeholder="covers/spill.webp eller https://…"
                  className="field"
                />
                <button type="button" onClick={applyUrl} className="btn-ghost px-3.5">
                  Bruk
                </button>
              </div>
            )}

            {coverMsg && <p className={`mt-2.5 text-[13px] ${msgColor[coverMsg.tone]}`}>{coverMsg.text}</p>}
            {hasCustomCover && (
              <button
                type="button"
                onClick={clearCover}
                className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <Trash2 size={14} /> Fjern bilde
              </button>
            )}
          </div>

          {/* Felter */}
          <div className="space-y-6">
            <Field id="f-title" label="Tittel *">
              <input
                id="f-title"
                ref={titleRef}
                value={g.title}
                onChange={(e) => set('title', e.target.value)}
                placeholder="F.eks. The Last of Us Part II"
                className="field"
                autoComplete="off"
                aria-invalid={Boolean(error)}
              />
            </Field>

            <div>
              <span id="f-status-label" className="label">
                Status
              </span>
              <div role="radiogroup" aria-labelledby="f-status-label" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {STATUS_ORDER.map((s) => {
                  const Icon = STATUS_ICON[s];
                  const on = g.status === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setStatus(s)}
                      className={`flex h-11 items-center justify-center gap-2 rounded-xl text-[15px] font-medium ring-1 ring-inset transition ${
                        on ? 'bg-cyan-400/10 text-cyan-200 ring-cyan-400/60' : 'bg-ink-950/70 text-slate-300 ring-white/10 hover:text-white hover:ring-white/20'
                      }`}
                    >
                      <Icon size={16} /> {STATUS[s].label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3">
                <FrontPagePicker g={g} setG={setG} others={others} demote={demote} setDemote={setDemote} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field id="f-platform" label="Plattform">
                <SelectBox id="f-platform" value={g.platform} onChange={(v) => set('platform', v)}>
                  {PLATFORMS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id}
                    </option>
                  ))}
                  {!PLATFORMS.some((p) => p.id === g.platform) && <option value={g.platform}>{g.platform}</option>}
                </SelectBox>
              </Field>
              <Field id="f-genre" label="Sjanger">
                <input
                  id="f-genre"
                  list="genre-list"
                  value={g.genre}
                  onChange={(e) => set('genre', e.target.value)}
                  placeholder="Velg eller skriv"
                  className="field"
                  autoComplete="off"
                />
                <datalist id="genre-list">
                  {GENRES.map((x) => (
                    <option key={x} value={x} />
                  ))}
                </datalist>
              </Field>
              <Field id="f-year" label="Utgivelsesår">
                <input
                  id="f-year"
                  type="number"
                  inputMode="numeric"
                  min="1970"
                  max={nowYear + 5}
                  value={g.releaseYear}
                  onChange={(e) => set('releaseYear', e.target.value)}
                  placeholder={String(nowYear)}
                  className="field"
                />
              </Field>
            </div>

            {g.status === 'playing' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="f-note" label="Status på stream">
                  <input
                    id="f-note"
                    list="note-list"
                    value={g.statusNote}
                    onChange={(e) => set('statusNote', e.target.value)}
                    placeholder="F.eks. Jakten på Platinum"
                    className="field"
                    autoComplete="off"
                  />
                  <datalist id="note-list">
                    {STATUS_NOTES.map((x) => (
                      <option key={x} value={x} />
                    ))}
                  </datalist>
                </Field>
                <Field id="f-hours" label="Timer spilt så langt">
                  <input
                    id="f-hours"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.5"
                    value={g.hours}
                    onChange={(e) => set('hours', e.target.value)}
                    placeholder="0"
                    className="field"
                  />
                </Field>
                <div className="sm:col-span-2">
                  <TrophyFields earned={g.trophiesEarned} total={g.trophiesTotal} onChange={setTrophies} />
                </div>
              </div>
            )}

            {g.status === 'completed' && (
              <>
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,0.8fr)_minmax(0,1.3fr)]">
                  <Field id="f-done" label="Dato fullført">
                    <MonthYear
                      id="f-done"
                      value={g.completedDate}
                      onChange={(v) => set('completedDate', v)}
                      fromYear={2005}
                      toYear={nowYear}
                    />
                  </Field>
                  <Field id="f-hours" label="Timer spilt">
                    <input
                      id="f-hours"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.5"
                      value={g.hours}
                      onChange={(e) => set('hours', e.target.value)}
                      placeholder="0"
                      className="field"
                    />
                  </Field>
                  <Field id="f-platinum" label="Platinum">
                    <PlatinumToggle checked={g.platinum} onChange={setPlatinum} />
                  </Field>
                </div>
                <TrophyFields earned={g.trophiesEarned} total={g.trophiesTotal} onChange={setTrophies} />
                <RatingEditor ratings={g.ratings} onChange={setRating} />
              </>
            )}

            {g.status === 'planned' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="f-planned" label="Planlagt start (valgfritt)">
                  <MonthYear
                    id="f-planned"
                    value={g.plannedFor}
                    onChange={(v) => set('plannedFor', v)}
                    fromYear={nowYear - 1}
                    toYear={nowYear + 3}
                  />
                </Field>
              </div>
            )}

            <Field id="f-notes" label={g.status === 'completed' ? 'Kort anmeldelse' : 'Notat (valgfritt)'}>
              <textarea
                id="f-notes"
                rows={3}
                value={g.notes}
                onChange={(e) => set('notes', e.target.value)}
                placeholder={g.status === 'completed' ? 'Hva satt igjen etter rulleteksten?' : 'Hvorfor står spillet på lista?'}
                className="field h-auto resize-y py-3"
              />
            </Field>
          </div>
        </div>

        <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 border-t border-white/[0.06] bg-ink-850/95 px-5 py-4 backdrop-blur sm:px-7">
          {error && (
            <p className="mr-auto text-sm text-rose-300" role="alert">
              {error}
            </p>
          )}
          <button type="button" onClick={onCancel} className="btn-ghost">
            Avbryt
          </button>
          <button type="submit" disabled={busy} className="btn-primary">
            {busy ? (shared ? 'Publiserer …' : 'Lagrer …') : editing ? 'Lagre endringer' : 'Legg til spill'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
