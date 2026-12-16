import { useEffect, useRef, useState } from 'react';
import { CalendarRange, Check, Plus, RotateCcw, Trophy, X } from 'lucide-react';
import Cover from './Cover';
import { pickCover } from '../lib/timeDraw';
import { Chip, Confetti, Panel, ShareButton, Toast, isTyping, milestoneText, readNum, reduceMotion, writeNum } from './miniShared';

/*
 * Tidslinja: du starter med ett spill på en tidslinje. Hvert nye cover legges
 * før, mellom eller etter spillene som allerede ligger der. Én feil, og runden
 * er over; da vises riktig plass. Plassene er nummerert, så chatten kan si
 * tallet. Lys er en belønning: tidslinja lyser sterkere jo lengre den blir.
 */

const BEST_KEY = 'thorphy.tidslinja.rekord';

function drawNew(list, lineIds, recent) {
  const pool = list.filter((r) => !lineIds.has(r.id));
  const fresh = pool.filter((r) => !recent.includes(r.id));
  return pickCover(fresh.length ? fresh : pool);
}
/** Plassen er riktig når spillet før ikke er nyere og spillet etter ikke er eldre (samme år er lov på begge sider). */
const validSlot = (line, y, slot) => (slot === 0 || line[slot - 1].year <= y) && (slot === line.length || y <= line[slot].year);
const correctSlot = (line, y) => {
  let i = 0;
  while (i < line.length && line[i].year <= y) i++;
  return i;
};

function start(list) {
  const first = pickCover(list);
  const card = drawNew(list, new Set([first.id]), []);
  return {
    line: [first],
    card,
    phase: card ? 'ask' : 'won',
    chosen: null,
    score: 0,
    n: 0,
    recent: [first.id, card?.id],
    recordShown: false,
    placedId: null,
    wrongId: null,
  };
}

function Slot({ index, active, selected, state, onPlace }) {
  return (
    <button
      type="button"
      data-tl-slot={index}
      disabled={!active}
      onClick={() => onPlace(index)}
      aria-label={`Plass ${index + 1}`}
      className={`tl-slot group relative flex w-10 shrink-0 flex-col items-center self-stretch outline-none ${
        active ? 'cursor-pointer' : 'cursor-default'
      }`}
    >
      <span
        className={`grid h-9 w-9 place-items-center rounded-full font-display text-sm font-extrabold ring-2 transition ${
          state === 'wrong'
            ? 'bg-rose-500/20 text-rose-200 ring-rose-400'
            : state === 'right'
              ? 'bg-cyan-400 text-ink-950 ring-cyan-300'
              : selected && active
                ? 'scale-110 bg-cyan-400 text-ink-950 ring-cyan-300 shadow-[0_0_18px_rgba(34,211,238,.7)]'
                : active
                  ? 'bg-ink-950 text-cyan-200 ring-cyan-400/50 group-hover:scale-110 group-hover:bg-cyan-400 group-hover:text-ink-950 group-focus-visible:ring-cyan-300'
                  : 'bg-ink-950 text-slate-600 ring-white/10'
        }`}
      >
        {state === 'wrong' ? <X size={16} strokeWidth={3} /> : state === 'right' ? <Check size={16} strokeWidth={3} /> : active ? index + 1 : <Plus size={14} />}
      </span>
    </button>
  );
}

function Card({ entry, placed, wrong }) {
  return (
    <div data-tl-id={entry.id} className={`relative w-[var(--tl-card)] shrink-0 text-center ${placed ? 'slide-in' : ''}`}>
      <div
        className={`overflow-hidden rounded-xl ring-2 transition ${
          wrong ? 'shake ring-rose-400' : placed ? 'flash-right ring-cyan-400' : 'ring-white/10'
        } shadow-[0_14px_34px_-16px_rgba(0,0,0,.95)]`}
      >
        <Cover cover={entry.cover} title={entry.title} eager />
      </div>
      <p className={`mt-1.5 font-display text-lg font-extrabold tabular-nums ${wrong ? 'text-rose-300' : placed ? 'text-cyan-300' : 'text-white'}`}>
        {entry.year}
      </p>
      <p className="line-clamp-2 text-[12px] leading-tight text-slate-400">{entry.title}</p>
      {wrong && <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-rose-300">Riktig plass</p>}
    </div>
  );
}

export default function TimelineGame({ entries }) {
  const [s, setS] = useState(() => start(entries));
  const [sel, setSel] = useState(1);
  const [kb, setKb] = useState(false); // markeringen vises først når piltastene brukes
  const [best, setBest] = useState(() => readNum(BEST_KEY));
  const [toast, setToast] = useState(null);
  const [party, setParty] = useState(0);
  const startBest = useRef(best);
  const scroller = useRef(null);

  const restart = () => {
    startBest.current = best;
    setToast(null);
    setSel(1);
    setS(start(entries));
  };

  const place = (slot) => {
    if (s.phase !== 'ask' || !s.card) return;
    if (validSlot(s.line, s.card.year, slot)) {
      const score = s.score + 1;
      if (score > best) {
        setBest(score);
        writeNum(BEST_KEY, score);
      }
      const ms = milestoneText(score);
      const record = !s.recordShown && startBest.current > 0 && score > startBest.current;
      if (ms || record) {
        setToast({ id: Date.now(), text: record ? 'Ny rekord!' : ms, sub: record ? ms : null });
        if (record || score >= 10) setParty(Date.now());
      } else setToast(null);
      const line = [...s.line.slice(0, slot), s.card, ...s.line.slice(slot)];
      setS({ ...s, line, phase: 'right', chosen: slot, score, placedId: s.card.id, wrongId: null, recordShown: s.recordShown || record, cheer: !!(ms || record) });
    } else {
      setToast(null);
      const at = correctSlot(s.line, s.card.year);
      const line = [...s.line.slice(0, at), s.card, ...s.line.slice(at)];
      // Valgt plass i den nye lista: plasser etter det innsatte kortet flytter seg én til høyre.
      const chosen = slot > at ? slot + 1 : slot;
      setS({ ...s, line, phase: 'wrong', chosen, wrongId: s.card.id, placedId: null });
    }
  };

  // Etter riktig svar: neste cover (litt lenger pause når noe feires).
  useEffect(() => {
    if (s.phase !== 'right') return undefined;
    const t = setTimeout(
      () => {
        setToast(null);
        setS((p) => {
          const card = drawNew(entries, new Set(p.line.map((x) => x.id)), p.recent.slice(-24));
          if (!card) return { ...p, phase: 'won', card: null };
          setSel(Math.ceil(p.line.length / 2));
          return { ...p, card, phase: 'ask', chosen: null, n: p.n + 1, recent: [...p.recent.slice(-24), card.id] };
        });
      },
      s.cheer ? 2000 : 1100,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase]);

  // Hold det som skjer synlig i tidslinja (det nye kortet, eller valgt plass).
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const target =
      s.phase === 'ask'
        ? kb && root.querySelector(`[data-tl-slot="${sel}"]`)
        : root.querySelector(`[data-tl-id="${s.placedId || s.wrongId}"]`);
    if (!target) return;
    const r = target.getBoundingClientRect();
    const box = root.getBoundingClientRect();
    if (r.left < box.left + 24 || r.right > box.right - 24) {
      root.scrollTo({ left: root.scrollLeft + (r.left - box.left) - box.width / 2 + r.width / 2, behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
  }, [s.phase, s.n, sel, kb, s.placedId, s.wrongId]);

  useEffect(() => {
    const onKey = (e) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const slots = s.line.length + 1;
      if (s.phase === 'ask') {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setKb(true);
          setSel((x) => (kb ? Math.max(0, x - 1) : x));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setKb(true);
          setSel((x) => (kb ? Math.min(slots - 1, x + 1) : x));
        } else if (e.key === 'Enter' && kb && e.target.tagName !== 'BUTTON') {
          e.preventDefault();
          place(Math.min(sel, slots - 1));
        } else if (/^[1-9]$/.test(e.key) && Number(e.key) <= slots) {
          e.preventDefault();
          place(Number(e.key) - 1);
        }
      } else if ((s.phase === 'wrong' || s.phase === 'won') && e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        restart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const years = s.line.map((x) => x.year);
  const chain = years.length > 8 ? [...years.slice(0, 4), '…', ...years.slice(-3)] : years;
  const shareText = `Thorphy · Tidslinja\n${s.score} spill plassert riktig 🕰️ (rekord ${Math.max(best, s.score)})\n${chain.join(' ▸ ')}`;
  // Lys er en belønning: tidslinja lyser sterkere jo lengre den blir (fullt ved 12).
  const glow = Math.min(1, s.score / 12);
  const wrong = s.line.find((x) => x.id === s.wrongId);
  const slotState = (i) => (s.phase === 'wrong' && i === s.chosen ? 'wrong' : null);

  return (
    <Panel>
      {party > 0 && <Confetti key={party} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
          <CalendarRange size={16} /> {s.line.length} spill på tidslinja
        </span>
        <span className="flex flex-wrap gap-2">
          <Chip icon={Check} label="Riktige" value={s.score} accent />
          <Chip icon={Trophy} label="Rekord" value={best} />
        </span>
      </div>

      {/* Spillet som skal plasseres */}
      <div className="relative mx-auto mt-6 flex min-h-[15.5rem] max-w-xl flex-col items-center text-center sm:min-h-[17.5rem]">
        <Toast toast={toast} inside />
        {s.card && s.phase === 'ask' ? (
          <div key={s.card.id} className="slide-in flex flex-col items-center">
            <div className="w-36 overflow-hidden rounded-2xl shadow-[0_24px_60px_-28px_rgba(0,0,0,.95)] ring-2 ring-cyan-400/40 sm:w-44">
              <Cover cover={s.card.cover} title={s.card.title} eager />
            </div>
            <p className="mt-3 line-clamp-2 font-display text-xl font-bold leading-snug text-white">{s.card.title}</p>
            <p className="font-display text-3xl font-extrabold tabular-nums text-slate-600">????</p>
          </div>
        ) : s.phase === 'right' ? (
          <p className="rise my-auto font-display text-3xl font-bold text-cyan-300">Riktig plass!</p>
        ) : (
          <div className="rise my-auto flex flex-col items-center gap-4">
            {s.phase === 'won' ? (
              <p className="text-[17px] text-slate-200">
                <span className="font-display text-2xl font-bold text-cyan-300">Hele poolen er plassert!</span>
                <br />
                Alle <b className="font-display text-white">{s.score}</b> riktig. Tidsherre.
              </p>
            ) : (
              <p className="text-[17px] text-slate-200">
                <span className="font-semibold text-rose-300">Feil!</span> «{wrong?.title}» kom ut i {wrong?.year}. Du plasserte{' '}
                <b className="font-display text-white">{s.score}</b> riktig.
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-3">
              <ShareButton text={shareText} />
              <button type="button" onClick={restart} className="btn-ghost h-12 px-5">
                <RotateCcw size={18} /> Spill igjen
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tidslinja */}
      <div className="tl-wrap relative mt-6" style={{ '--tg': glow }}>
        <div ref={scroller} className="tl-scroll overflow-x-auto pb-3">
          <div className="relative isolate mx-auto flex w-max min-w-full items-start justify-center gap-1 px-3 pt-3 sm:gap-2">
            <span className="tl-track" aria-hidden="true" />
            {s.line.map((entry, i) => (
              <div key={entry.id} className="contents">
                <Slot index={i} active={s.phase === 'ask'} selected={kb && sel === i} state={slotState(i)} onPlace={place} />
                <Card entry={entry} placed={entry.id === s.placedId} wrong={entry.id === s.wrongId} />
              </div>
            ))}
            <Slot
              index={s.line.length}
              active={s.phase === 'ask'}
              selected={kb && sel === s.line.length}
              state={slotState(s.line.length)}
              onPlace={place}
            />
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-[13px] text-slate-500">
        Trykk på plassen der spillet hører hjemme. Chatten kan rope ut tallet, og du kan taste 1–9 eller bruke piltastene og Enter.
      </p>
    </Panel>
  );
}
