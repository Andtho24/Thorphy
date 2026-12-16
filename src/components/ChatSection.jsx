import { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Gem, MessageSquare, Pause, Play, Radio, ShieldBan, TriangleAlert, Undo2, Users, X } from 'lucide-react';
import { TESTLAB } from './TestLab';
import { CHANNEL as SITE } from '../lib/constants';
import { connectTwitchChat } from '../lib/twitchChat';
import {
  CHANNEL,
  DAY_POINTS,
  FOUNDERS,
  createTracker,
  forceLock,
  holdLock,
  isMissingTable,
  points,
  ranking,
  readableColor,
  releaseLock,
  supabaseChatStore,
} from '../lib/chatTracker';
import { onSimMessage, onSimReset, simStore } from '../lib/chatSim';

/*
 * «Chatten» på forsiden: Grunnleggerne (de ti første som skrev i chatten)
 * og topplista over de mest aktive. Når admin har siden åpen, leser den
 * Twitch-chatten og lagrer tallene. Alle andre ser bare tallene.
 */

const TOGGLE_KEY = 'thorphy.chatteller';
const readOn = () => {
  try {
    return localStorage.getItem(TOGGLE_KEY) !== '0';
  } catch {
    return true;
  }
};
const fmtInt = (n) => new Intl.NumberFormat('nb-NO').format(n || 0);
const fmtTime = (ts) => (ts ? new Date(ts).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }) : '');

function Name({ c, className = '' }) {
  const color = readableColor(c.color);
  return (
    <span className={`truncate font-semibold ${color ? '' : 'text-slate-100'} ${className}`} style={color ? { color } : undefined}>
      {c.display_name}
    </span>
  );
}

function RemoveBtn({ c, onRemove }) {
  if (!onRemove) return null;
  return (
    <button
      type="button"
      onClick={() => onRemove(c)}
      title={`Fjern ${c.display_name || 'chatteren'} fra lista (bot eller spam)`}
      aria-label={`Fjern ${c.display_name || 'chatteren'} fra lista`}
      className="relative z-[1] grid h-7 w-7 shrink-0 place-items-center rounded-full text-slate-500 ring-1 ring-inset ring-white/10 transition hover:bg-rose-500/15 hover:text-rose-200 hover:ring-rose-400/40"
    >
      <X size={14} />
    </button>
  );
}

function FounderSlot({ no, c, onRemove }) {
  if (!c)
    return (
      <div className="flex min-h-[3.75rem] items-center gap-2.5 rounded-xl border border-dashed lg:min-h-[3rem] lg:flex-1 border-white/10 px-2.5 py-2 sm:gap-3 sm:px-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.04] font-display text-sm font-bold text-slate-600">{no}</span>
        <span className="text-sm text-slate-500">Ledig plass</span>
      </div>
    );
  const hidden = c.hidden;
  return (
    <div className="founder-slot relative flex min-h-[3.75rem] items-center lg:min-h-[3rem] lg:flex-1 gap-2.5 overflow-hidden rounded-xl px-2.5 py-2 sm:gap-3 sm:px-3">
      <span className="founder-badge grid h-8 w-8 shrink-0 place-items-center rounded-full font-display text-sm font-extrabold text-ink-950">{no}</span>
      <span className="min-w-0">
        {hidden ? <span className="block truncate font-semibold text-slate-400">Anonym grunnlegger</span> : <Name c={c} className="block" />}
        <span className="block truncate text-[12px] text-cyan-200/70">
          siden {new Date(c.first_seen).toLocaleDateString('nb-NO', { day: 'numeric', month: 'short' })}
          <span className="hidden sm:inline"> {new Date(c.first_seen).getFullYear()}</span>
        </span>
      </span>
      {onRemove ? (
        <span className="ml-auto">
          <RemoveBtn c={c} onRemove={onRemove} />
        </span>
      ) : (
        <Gem size={15} className="ml-auto hidden shrink-0 text-cyan-300/80 sm:block" aria-hidden="true" />
      )}
    </div>
  );
}

const MEDAL = ['text-amber-300', 'text-slate-200', 'text-orange-300'];

function Row({ r, rank, max, onRemove }) {
  const pts = points(r);
  const top = rank === 1;
  return (
    <li className={`relative flex flex-1 items-center gap-3 rounded-xl px-3 py-2 ${top ? 'chat-top' : 'odd:bg-white/[0.025]'}`}>
      <span className={`w-6 shrink-0 text-center font-display text-lg font-extrabold tabular-nums ${MEDAL[rank - 1] || 'text-slate-500'}`}>
        {top ? <Crown size={18} className="mx-auto" aria-label="1" /> : rank}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <Name c={r} />
          {r.founder_no && (
            <span title={`Grunnlegger nr. ${r.founder_no}`} className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-cyan-400/15 px-1.5 py-0.5 text-[11px] font-bold text-cyan-200">
              <Gem size={11} /> {r.founder_no}
            </span>
          )}
        </span>
        <span className="mt-1 block h-1 overflow-hidden rounded-full bg-white/[0.06]">
          <span className="block h-full rounded-full bg-cyan-400/70" style={{ width: `${Math.max(4, (pts / max) * 100)}%` }} />
        </span>
        <span className="mt-1 block text-[12px] text-slate-500">
          {fmtInt(r.minutes)} min · {fmtInt(r.days)} {r.days === 1 ? 'stream' : 'streams'} · {fmtInt(r.messages)} {r.messages === 1 ? 'melding' : 'meldinger'}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className={`block font-display text-xl font-extrabold tabular-nums ${top ? 'text-cyan-200' : 'text-white'}`}>{fmtInt(pts)}</span>
        <span className="block text-[11px] uppercase tracking-wider text-slate-500">poeng</span>
      </span>
      <RemoveBtn c={r} onRemove={onRemove} />
    </li>
  );
}

function AdminBar({ on, setOn, conn, snap, otherTab, onTakeOver, blocked, onRestore, needsMigration }) {
  const [showBlocked, setShowBlocked] = useState(false);
  const label = !on
    ? 'Chatte-telleren er satt på pause'
    : otherTab
      ? 'Chatten telles i en annen fane'
      : TESTLAB
        ? 'Simulert chat (testside)'
        : conn === 'tilkoblet'
          ? `Teller chatten i #${CHANNEL}`
          : conn === 'kobler-til-igjen'
            ? 'Mistet kontakten med chatten, prøver igjen …'
            : 'Kobler til chatten …';
  const live = on && !otherTab && (TESTLAB || conn === 'tilkoblet');
  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-cyan-400/[0.06] px-4 py-3 text-sm ring-1 ring-inset ring-cyan-400/20">
      <span className="inline-flex items-center gap-2 font-semibold text-cyan-100">
        <span className={`h-2.5 w-2.5 rounded-full ${live ? 'animate-pulse bg-emerald-400' : on ? 'bg-amber-300' : 'bg-slate-500'}`} />
        {label}
      </span>
      {on && !otherTab && snap && (
        <span className="text-slate-400">
          {fmtInt(snap.session)} {snap.session === 1 ? 'melding' : 'meldinger'} telt nå
          {snap.lastSaved ? ` · lagret ${fmtTime(snap.lastSaved)}` : ''}
        </span>
      )}
      {on && !otherTab && snap?.spam > 0 && (
        <span className="inline-flex items-center gap-1.5 text-slate-400">
          <ShieldBan size={14} className="text-rose-300" /> {fmtInt(snap.spam)} spam stoppet
        </span>
      )}
      {snap?.saveError && <span className="text-rose-300">Kunne ikke lagre. Prøver igjen om litt.</span>}
      {blocked.length > 0 && (
        <button type="button" onClick={() => setShowBlocked((v) => !v)} aria-expanded={showBlocked} className="text-slate-300 underline-offset-2 hover:underline">
          Fjernet fra lista ({blocked.length})
        </button>
      )}
      {on && otherTab && (
        <button type="button" onClick={onTakeOver} className="btn-primary h-9 px-3 text-sm">
          <Play size={15} /> Tell i denne fanen
        </button>
      )}
      <button type="button" onClick={() => setOn(!on)} className="btn-ghost ml-auto h-9 px-3 text-sm">
        {on ? <Pause size={15} /> : <Play size={15} />} {on ? 'Pause' : 'Start telleren'}
      </button>
      {needsMigration && (
        <p className="w-full text-[13px] text-amber-200">
          For å kunne fjerne botter må du kjøre supabase/chatten.sql på nytt i Supabase (SQL Editor → New query → Run). Tellingen virker som før i mellomtiden.
        </p>
      )}
      {showBlocked && blocked.length > 0 && (
        <ul className="w-full divide-y divide-white/5 rounded-lg bg-black/20 ring-1 ring-inset ring-white/10">
          {blocked.map((c) => (
            <li key={c.user_id} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-slate-300">{c.display_name || c.login}</span>
              <button type="button" onClick={() => onRestore(c)} className="btn-ghost h-8 px-2.5 text-[13px]">
                <Undo2 size={14} /> Legg tilbake
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="w-full text-[12px] text-slate-500">
        Bare du ser denne linja og ×-knappene. Ha siden åpen mens du streamer, så telles chatten automatisk. Spam-meldinger og kontoer du utestenger på Twitch, telles ikke.
      </p>
    </div>
  );
}

export default function ChatSection({ backend, editMode }) {
  const available = TESTLAB || (backend.mode === 'supabase' && !!backend.sb);
  const store = useMemo(() => (TESTLAB ? simStore : available ? supabaseChatStore(backend.sb) : null), [available, backend.sb]);
  const [data, setData] = useState({ chatters: [], months: [], state: 'laster' });
  const [period, setPeriod] = useState('month');
  const [on, setOnState] = useState(readOn);
  const [conn, setConn] = useState('kobler');
  const [snap, setSnap] = useState(null);
  const [otherTab, setOtherTab] = useState(false);
  const [reset, setReset] = useState(0);
  const tabId = useRef(Math.random().toString(36).slice(2));
  const trackerRef = useRef(null);
  const counting = available && editMode && on;

  const setOn = (v) => {
    setOnState(v);
    try {
      localStorage.setItem(TOGGLE_KEY, v ? '1' : '0');
    } catch {
      /* ikke kritisk */
    }
  };

  useEffect(() => (TESTLAB ? onSimReset(() => setReset((n) => n + 1)) : undefined), []);

  // Seerne (og admin når telleren står stille): hent tallene, og oppdater hvert minutt.
  useEffect(() => {
    if (!store || counting) return undefined;
    let alive = true;
    const load = () =>
      store
        .load()
        .then((d) => alive && setData({ ...d, state: 'ok' }))
        .catch((e) => alive && setData((p) => ({ ...p, state: isMissingTable(e) ? 'mangler' : 'feil' })));
    load();
    const t = setInterval(load, 60000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [store, counting, reset]);

  // Admin: én fane teller om gangen.
  useEffect(() => {
    if (!counting) return undefined;
    const id = tabId.current;
    const tick = () => setOtherTab(!holdLock(id));
    tick();
    const t = setInterval(tick, 5000);
    // Merker det med en gang når en annen fane tar over eller slipper.
    const onStorage = (e) => e.key === 'thorphy.chatLaas' && tick();
    const onLeave = () => releaseLock(id);
    window.addEventListener('storage', onStorage);
    window.addEventListener('pagehide', onLeave);
    return () => {
      clearInterval(t);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pagehide', onLeave);
      releaseLock(id);
      setOtherTab(false);
    };
  }, [counting]);

  // Admin: les chatten og lagre jevnlig.
  useEffect(() => {
    if (!counting || otherTab) return undefined;
    const tracker = createTracker(store, {
      onChange: (s) => {
        setSnap(s);
        setData({ chatters: s.chatters, months: s.months, state: s.loadError ? (isMissingTable(s.loadError) ? 'mangler' : 'feil') : s.ready ? 'ok' : 'laster' });
      },
    });
    trackerRef.current = tracker;
    const stop = TESTLAB
      ? onSimMessage(tracker.handle)
      : connectTwitchChat(CHANNEL, { onMessage: tracker.handle, onBan: tracker.banned, onStatus: setConn });
    const t = setInterval(() => tracker.flush(), TESTLAB ? 3000 : 15000);
    const onHide = () => document.visibilityState === 'hidden' && tracker.flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', tracker.flush);
    return () => {
      stop();
      clearInterval(t);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', tracker.flush);
      tracker.flush();
      trackerRef.current = null;
      setSnap(null);
    };
  }, [counting, otherTab, store, reset]);

  /** Fjern fra lista eller legg tilbake. Går via telleren når den kjører, ellers rett i databasen. */
  const setBlocked = async (c, v) => {
    const t = trackerRef.current;
    if (t) {
      t.setBlocked(c.user_id, v);
      t.flush();
      return;
    }
    const row = { ...c, blocked: v, founder_no: v ? null : c.founder_no };
    setData((d) => ({ ...d, chatters: d.chatters.map((x) => (x.user_id === c.user_id ? row : x)) }));
    try {
      await store.save([row], []);
    } catch {
      setReset((n) => n + 1);
    }
  };
  const onRemove = editMode ? (c) => setBlocked(c, true) : null;

  if (!available) return null;
  if (data.state === 'mangler' || data.state === 'feil') {
    if (!editMode) return null;
    return (
      <section className="wrap pb-12 lg:pb-16" aria-labelledby="chat-title">
        <h2 id="chat-title" className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Chatten
        </h2>
        <div className="mt-5 flex items-start gap-3 rounded-xl bg-amber-300/[0.07] px-4 py-3 text-[15px] text-amber-100 ring-1 ring-inset ring-amber-300/25">
          <TriangleAlert size={20} className="mt-0.5 shrink-0 text-amber-300" />
          <p>
            {data.state === 'mangler'
              ? 'Chatte-telleren trenger to nye tabeller. Kjør supabase/chatten.sql i Supabase (SQL Editor → New query → Run), og last inn siden på nytt. Bare du ser denne meldingen.'
              : 'Fikk ikke hentet chattetallene fra Supabase. Sjekk nettet og last inn siden på nytt. Bare du ser denne meldingen.'}
          </p>
        </div>
      </section>
    );
  }

  const founders = new Map(data.chatters.filter((c) => c.founder_no && !c.blocked).map((c) => [c.founder_no, c]));
  const rows = ranking(data.chatters, data.months, period).slice(0, 10);
  const max = Math.max(1, ...rows.map(points));
  const free = FOUNDERS - founders.size;

  return (
    <section className="wrap pb-12 lg:pb-16" aria-labelledby="chat-title">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="chat-title" className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Chatten
        </h2>
        <a href={SITE.twitch} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-cyan-300">
          <Radio size={15} /> De mest aktive i chatten på {SITE.twitchLabel}
        </a>
      </div>

      {editMode && (
        <AdminBar
          on={on}
          setOn={setOn}
          conn={conn}
          snap={snap}
          otherTab={otherTab}
          onTakeOver={() => {
            forceLock(tabId.current);
            setOtherTab(false);
          }}
          blocked={data.chatters.filter((c) => c.blocked).sort((a, b) => (b.last_seen || b.first_seen || 0) - (a.last_seen || a.first_seen || 0))}
          onRestore={(c) => setBlocked(c, false)}
          needsMigration={!!store?.needsMigration}
        />
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Grunnleggerne */}
        <div className="flex flex-col rounded-2xl bg-ink-800/60 p-5 ring-1 ring-inset ring-white/[0.07] sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-display text-xl font-bold text-white">
              <Gem size={19} className="text-cyan-300" /> Grunnleggerne
            </h3>
            <span className="font-display text-sm font-bold tabular-nums text-cyan-200">
              {founders.size}/{FOUNDERS}
            </span>
          </div>
          <p className="mt-1 text-[14px] text-slate-400">
            {free > 0
              ? `De ti første som skriver i chatten, får plassen for alltid. ${free === 1 ? 'Én plass' : `${free} plasser`} er ledig!`
              : 'De ti første som skrev i chatten. Plassen er deres for alltid.'}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 lg:flex lg:flex-1 lg:flex-col">
            {Array.from({ length: FOUNDERS }, (_, i) => (
              <FounderSlot key={i} no={i + 1} c={founders.get(i + 1)} onRemove={founders.get(i + 1)?.user_id.startsWith('skjult-') ? null : onRemove} />
            ))}
          </div>
        </div>

        {/* Topplista */}
        <div className="flex flex-col rounded-2xl bg-ink-800/60 p-5 ring-1 ring-inset ring-white/[0.07] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-display text-xl font-bold text-white">
              <Users size={19} className="text-cyan-300" /> Mest aktive
            </h3>
            <span className="inline-flex rounded-lg bg-black/25 p-0.5 ring-1 ring-inset ring-white/10" role="tablist" aria-label="Periode">
              {[
                ['month', 'Denne måneden'],
                ['total', 'Totalt'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={period === id}
                  onClick={() => setPeriod(id)}
                  className={`rounded-md px-3 py-1.5 text-sm font-semibold transition ${period === id ? 'bg-cyan-400 text-ink-950' : 'text-slate-300 hover:bg-white/5'}`}
                >
                  {label}
                </button>
              ))}
            </span>
          </div>
          {!rows.length && (
            <p className="mt-3 flex items-center gap-2 text-sm text-slate-400">
              <MessageSquare size={16} className="shrink-0 text-slate-500" />
              {data.state === 'laster'
                ? 'Henter chatten …'
                : `${period === 'month' ? 'Ingen har chattet ennå denne måneden.' : 'Ingen har chattet ennå.'} Skriv i chatten på Twitch, så havner du her.`}
            </p>
          )}
          <ol className="mt-4 flex flex-1 flex-col gap-1">
            {rows.map((r, i) => (
              <Row key={r.user_id} r={r} rank={i + 1} max={max} onRemove={onRemove} />
            ))}
            {Array.from({ length: 10 - rows.length }, (_, i) => (
              <li
                key={`ledig-${i}`}
                className="flex min-h-[3.6rem] flex-1 items-center gap-3 rounded-xl border border-dashed border-white/[0.07] px-3 text-sm text-slate-600"
              >
                <span className="w-6 shrink-0 text-center font-display text-lg font-bold tabular-nums">{rows.length + i + 1}</span>
                Ledig plass
              </li>
            ))}
          </ol>
          <p className="mt-4 text-[12px] leading-relaxed text-slate-500">
            Poeng: 1 for hvert minutt du er aktiv i chatten, og {DAY_POINTS} for hver stream du er med på. Vil du ikke vises her? Skriv{' '}
            <code className="rounded bg-white/5 px-1 text-slate-300">!skjulmeg</code> i chatten (og{' '}
            <code className="rounded bg-white/5 px-1 text-slate-300">!vismeg</code> for å komme tilbake).
          </p>
        </div>
      </div>
    </section>
  );
}
