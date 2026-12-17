import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarRange, Check, Crown, Grab, RotateCcw, Trophy, X } from 'lucide-react';
import Cover from './Cover';
import { pickCover } from '../lib/timeDraw';
import { Chip, Confetti, Panel, ShareButton, Toast, isTyping, milestoneText, readNum, reduceMotion, writeNum } from './miniShared';

/*
 * Tidslinja: du starter med ett spill på tidslinja. Dra hvert nye cover ned
 * på linja og slipp det der det hører hjemme: før, mellom eller etter.
 * Én feil, og runden er over; da flyr coveret til riktig plass.
 * Alle kortene får plass på skjermen: de krymper når linja vokser, og
 * brytes over flere rader når de ikke kan bli mindre.
 * Lys er en belønning: linja lyser sterkere jo lengre den blir.
 */

const BEST_KEY = 'thorphy.tidslinja.rekord';
const WINS_KEY = 'thorphy.tidslinja.seiere';
/** Full tidslinje: når 10 spill ligger på linja, har du vunnet runden. */
export const GOAL = 10;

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
    phase: card ? 'ask' : 'done',
    chosen: null,
    score: 0,
    misses: 0,
    missed: [], // spill du plasserte feil (vises røde på linja)
    results: [], // ✓/✗ for hvert kort, til delingsteksten
    n: 0,
    recent: [first.id, card?.id],
    recordShown: false,
    placedId: null,
    wrongId: null,
  };
}

/** Så store kort som mulig, men aldri bredere enn skjermen: blir de for små, brytes linja over flere rader. */
function sizing(width, n) {
  const wide = width >= 560;
  const max = wide ? 104 : 72;
  const min = wide ? 56 : 50;
  let gap = wide ? 16 : 10;
  let fit = Math.floor((width - gap * (n - 1) - 4) / n);
  if (wide && fit < 80) {
    gap = 12;
    fit = Math.floor((width - gap * (n - 1) - 4) / n);
  }
  return { cw: Math.max(min, Math.min(max, fit)), gap };
}

/** Radene i tidslinja slik de ligger nå (offset-mål, så små dytt med transform ikke flytter dem). */
function readRows(root) {
  const rows = [];
  root.querySelectorAll('[data-tl-idx]').forEach((el) => {
    const i = Number(el.dataset.tlIdx);
    const top = el.offsetTop;
    let row = rows.find((r) => Math.abs(r.top - top) < 4);
    if (!row) rows.push((row = { top, h: el.offsetHeight, items: [] }));
    row.items.push({ i, l: el.offsetLeft, r: el.offsetLeft + el.offsetWidth });
  });
  return rows;
}
/** Hvor markøren skal stå for plass i (mellom kort i-1 og i). */
function markerAt(rows, i, gap) {
  const all = rows.flatMap((row) => row.items.map((it) => ({ ...it, row })));
  if (!all.length) return null;
  const after = all.find((it) => it.i === i);
  const before = all.find((it) => it.i === i - 1);
  if (after && before && before.row === after.row) return { i, x: (before.r + after.l) / 2, top: after.row.top };
  if (after) return { i, x: after.l - gap / 2, top: after.row.top };
  return { i, x: before.r + gap / 2, top: before.row.top };
}

function Card({ entry, idx, cw, gap, nudge, placed, wrong, showTitle, miss }) {
  return (
    <div
      data-tl-idx={idx}
      data-tl-id={entry.id}
      className="tl-card relative shrink-0 text-center"
      style={{ width: cw, transform: nudge ? `translateX(${nudge}px)` : undefined }}
    >
      {/* Rød strek der du slapp coveret (svever i mellomrommet, tar ikke plass) */}
      {miss && (
        <span
          className="tl-miss"
          style={{ height: cw, [miss === 'before' ? 'left' : 'right']: -gap / 2 - 2 }}
          aria-label="Her la du det"
        />
      )}
      <div className="tl-fly">
        <div
          className={`overflow-hidden rounded-lg shadow-[0_12px_28px_-14px_rgba(0,0,0,.95)] ring-2 ${
            wrong ? 'ring-rose-400' : placed ? 'flash-right ring-cyan-400' : 'ring-white/10'
          }`}
        >
          <Cover cover={entry.cover} title={entry.title} eager />
        </div>
      </div>
      <p
        className={`mt-1 font-display font-extrabold tabular-nums ${cw >= 72 ? 'text-base' : 'text-sm'} ${
          wrong ? 'text-rose-300' : placed ? 'text-cyan-300' : 'text-white'
        }`}
      >
        {entry.year}
      </p>
      {showTitle && <p className="line-clamp-2 text-[11px] leading-tight text-slate-400">{entry.title}</p>}
    </div>
  );
}

export default function TimelineGame({ entries }) {
  const [s, setS] = useState(() => start(entries));
  const [best, setBest] = useState(() => readNum(BEST_KEY));
  const [wins, setWins] = useState(() => readNum(WINS_KEY));
  const [toast, setToast] = useState(null);
  const [party, setParty] = useState(0);
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState(null); // { x, y } mens et cover dras
  const [target, setTarget] = useState(null); // { i, x, top } der coveret havner
  const startBest = useRef(best);
  const wrapRef = useRef(null);
  const lineRef = useRef(null);
  const grabRef = useRef(null);
  const dragInfo = useRef(null);
  const flyFrom = useRef(null);
  const floatRef = useRef(null);

  // Bredden styrer kortstørrelsen.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { cw, gap } = sizing(width || 900, s.line.length);

  const restart = () => {
    startBest.current = best;
    setToast(null);
    setTarget(null);
    setS(start(entries));
  };

  /** Runden er ferdig når tidslinja er full. Alle riktige = perfekt runde. */
  const finish = (next) => {
    setToast(null);
    if (next.misses === 0 && next.line.length >= GOAL) {
      setWins(wins + 1);
      writeNum(WINS_KEY, wins + 1);
      setToast(null);
      setParty(Date.now());
    }
    return { ...next, phase: 'done' };
  };

  const place = (slot) => {
    if (s.phase !== 'ask' || !s.card) return;
    setTarget(null);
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
        if (record) setParty(Date.now());
      } else setToast(null);
      const line = [...s.line.slice(0, slot), s.card, ...s.line.slice(slot)];
      const next = { ...s, line, phase: 'right', chosen: slot, score, placedId: s.card.id, wrongId: null, results: [...s.results, true], recordShown: s.recordShown || record, cheer: !!(ms || record) };
      setS(line.length >= GOAL ? finish(next) : next);
    } else {
      setToast(null);
      const at = correctSlot(s.line, s.card.year);
      const line = [...s.line.slice(0, at), s.card, ...s.line.slice(at)];
      // Plassen du valgte, regnet i den nye lista (plasser etter riktig plass flytter seg én til høyre).
      const chosen = slot > at ? slot + 1 : slot;
      // Feil avslutter ikke runden: coveret flyr til riktig plass og blir rødt, og spillet fortsetter.
      const next = { ...s, line, phase: 'wrong', chosen, wrongId: s.card.id, placedId: null, misses: s.misses + 1, missed: [...s.missed, s.card.id], results: [...s.results, false] };
      setS(line.length >= GOAL ? finish(next) : next);
    }
  };

  // Coveret faller inn på linja fra der du slapp det (og flyr videre til riktig plass hvis det var feil).
  useLayoutEffect(() => {
    const from = flyFrom.current;
    flyFrom.current = null;
    const id = s.placedId || s.wrongId;
    if (!from || !id || reduceMotion()) return;
    const el = lineRef.current?.querySelector(`[data-tl-id="${id}"] .tl-fly`);
    if (!el) return;
    const to = el.getBoundingClientRect();
    el.style.transition = 'none';
    el.style.transformOrigin = '0 0';
    el.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`;
    el.getBoundingClientRect();
    el.style.transition = `transform ${s.wrongId ? 700 : 380}ms cubic-bezier(.2,.85,.3,${s.wrongId ? 1 : 1.15})`;
    el.style.transform = '';
  }, [s.line, s.placedId, s.wrongId]);

  // Etter et svar: neste cover (litt lenger pause når noe feires, og når det var feil så du rekker å se riktig plass).
  useEffect(() => {
    if (s.phase !== 'right' && s.phase !== 'wrong') return undefined;
    const t = setTimeout(
      () => {
        setToast(null);
        setS((p) => {
          const card = drawNew(entries, new Set(p.line.map((x) => x.id)), p.recent.slice(-24));
          if (!card) return { ...p, phase: 'done', card: null };
          return { ...p, card, phase: 'ask', chosen: null, wrongId: null, placedId: null, n: p.n + 1, recent: [...p.recent.slice(-24), card.id] };
        });
      },
      s.phase === 'wrong' ? 2300 : s.cheer ? 2000 : 1100,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase]);

  /* ---- Dra og slipp (mus og berøring) ---- */
  const targetAt = (px, py) => {
    const root = lineRef.current;
    if (!root) return null;
    const box = root.getBoundingClientRect();
    if (py < box.top - 120 || py > box.bottom + 80 || px < box.left - 90 || px > box.right + 90) return null;
    const rows = readRows(root);
    if (!rows.length) return null;
    const y = py - box.top;
    const row = rows.reduce((b, r) => (Math.abs(y - (r.top + cw / 2)) < Math.abs(y - (b.top + cw / 2)) ? r : b));
    const x = px - box.left;
    const i = row.items[0].i + row.items.filter((it) => (it.l + it.r) / 2 < x).length;
    return markerAt(rows, i, gap);
  };

  const onPointerDown = (e) => {
    if (s.phase !== 'ask' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const cover = grabRef.current?.getBoundingClientRect();
    if (!cover) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragInfo.current = {
      fx: Math.min(1, Math.max(0, (e.clientX - cover.left) / cover.width)),
      fy: Math.min(1, Math.max(0, (e.clientY - cover.top) / cover.height)),
      w: cover.width,
    };
    document.body.classList.add('tl-dragging');
    setDrag({ x: e.clientX, y: e.clientY });
    setTarget(targetAt(e.clientX, e.clientY));
  };
  const onPointerMove = (e) => {
    if (!dragInfo.current) return;
    setDrag({ x: e.clientX, y: e.clientY });
    setTarget(targetAt(e.clientX, e.clientY));
  };
  const endDrag = (e, drop) => {
    if (!dragInfo.current) return;
    const t = drop ? targetAt(e.clientX, e.clientY) : null;
    const r = floatRef.current?.getBoundingClientRect();
    dragInfo.current = null;
    document.body.classList.remove('tl-dragging');
    setDrag(null);
    setTarget(null);
    if (t) {
      if (r) flyFrom.current = { left: r.left, top: r.top, width: r.width };
      place(t.i);
    }
  };
  useEffect(() => () => document.body.classList.remove('tl-dragging'), []);

  // Tastatur: piltastene flytter markøren, Enter slipper coveret der.
  useEffect(() => {
    const onKey = (e) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (s.phase === 'ask') {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const rows = lineRef.current ? readRows(lineRef.current) : [];
          const cur = target ? target.i : null;
          const next =
            cur == null ? Math.ceil(s.line.length / 2) : Math.max(0, Math.min(s.line.length, cur + (e.key === 'ArrowLeft' ? -1 : 1)));
          setTarget(markerAt(rows, next, gap));
        } else if (e.key === 'Enter' && target && e.target.tagName !== 'BUTTON') {
          e.preventDefault();
          place(target.i);
        } else if (e.key === 'Escape') setTarget(null);
      } else if (s.phase === 'done' && e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        restart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const years = s.line.map((x) => x.year);
  const chain = years.length > 8 ? [...years.slice(0, 4), '…', ...years.slice(-3)] : years;
  const placed = s.results.length;
  const perfect = s.phase === 'done' && s.misses === 0 && s.line.length >= GOAL;
  const shareText = `Thorphy · Tidslinja\n${s.score}/${placed} riktige${perfect ? ' – perfekt! 🏆' : ' 🕰️'}\n${s.results.map((ok) => (ok ? '🟩' : '🟥')).join('')}\n${chain.join(' ▸ ')}`;
  // Lys er en belønning: linja lyser sterkere jo nærmere den er full.
  const glow = Math.min(1, s.score / (GOAL - 1));
  const wrong = s.line.find((x) => x.id === s.wrongId);
  const showMiss = !!s.wrongId && (s.phase === 'wrong' || s.phase === 'done');
  const nudgeFor = (i) => {
    if (!target) return 0;
    const d = i - target.i; // 0 = rett etter markøren, -1 = rett før
    if (d === -1) return -Math.round(gap * 0.7);
    if (d === 0) return Math.round(gap * 0.7);
    if (d === -2) return -Math.round(gap * 0.25);
    if (d === 1) return Math.round(gap * 0.25);
    return 0;
  };
  const showTitle = cw >= 84;
  const info = dragInfo.current;
  const floatW = target ? cw : info?.w ?? cw;

  return (
    <Panel>
      {party > 0 && <Confetti key={party} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
          <CalendarRange size={16} /> {Math.min(s.line.length, GOAL)}/{GOAL} spill på tidslinja
        </span>
        <span className="flex flex-wrap gap-2">
          <Chip icon={Check} label="Riktige" value={s.score} accent />
          <Chip icon={X} label="Feil" value={s.misses} />
          <Chip icon={Trophy} label="Rekord" value={best} />
          <Chip icon={Crown} label="Perfekte" value={wins} />
        </span>
      </div>

      {/* Spillet som skal plasseres */}
      <div className="relative mx-auto mt-4 flex min-h-[11rem] max-w-xl flex-col items-center justify-center text-center sm:min-h-[12.5rem]">
        <Toast toast={toast} inside />
        {s.card && s.phase === 'ask' ? (
          <div
            key={s.card.id}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={(e) => endDrag(e, true)}
            onPointerCancel={(e) => endDrag(e, false)}
            onLostPointerCapture={(e) => endDrag(e, false)}
            className={`tl-grab slide-in flex select-none flex-col items-center ${drag ? 'is-lifted' : ''}`}
            aria-label={`${s.card.title}. Dra coveret ned på tidslinja, eller bruk piltastene og Enter.`}
          >
            <div
              ref={grabRef}
              className="w-24 overflow-hidden rounded-xl shadow-[0_20px_50px_-24px_rgba(0,0,0,.95)] ring-2 ring-cyan-400/50 sm:w-28"
            >
              <Cover cover={s.card.cover} title={s.card.title} eager />
            </div>
            <p className="mt-2 line-clamp-2 max-w-[16rem] font-display text-lg font-bold leading-snug text-white">{s.card.title}</p>
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-cyan-300/80">
              <Grab size={15} /> Dra meg ned på tidslinja
            </p>
          </div>
        ) : s.phase === 'right' ? (
          <p className="rise font-display text-3xl font-bold text-cyan-300">Riktig plass!</p>
        ) : s.phase === 'wrong' ? (
          <p key={s.wrongId} className="rise text-[17px] text-slate-200">
            <span className="font-display text-2xl font-bold text-rose-300">Feil!</span>
            <br />«{wrong?.title}» kom ut i <b className="font-display text-white">{wrong?.year}</b>. Spillet fortsetter …
          </p>
        ) : (
          <div className="rise flex flex-col items-center gap-4">
            <p className="text-[17px] text-slate-200">
              <span className={`font-display text-2xl font-bold ${perfect ? 'text-cyan-300' : 'text-white'}`}>
                {perfect ? 'Perfekt tidslinje – alle riktige! 🏆' : s.line.length >= GOAL ? 'Tidslinja er full!' : 'Hele poolen er plassert!'}
              </span>
              <br />
              {perfect ? (
                `Alle ${placed} spill havnet på riktig plass. Klarer du det igjen?`
              ) : (
                <>
                  Du fikk <b className="font-display text-white">{s.score}</b> av {placed} riktige.
                  {wrong && s.results[s.results.length - 1] === false ? ` Det siste, «${wrong.title}», kom ut i ${wrong.year}.` : ''}
                </>
              )}
            </p>
            <p className="text-xl tracking-[0.15em]" aria-label={`${s.score} riktige og ${s.misses} feil`}>
              {s.results.map((ok) => (ok ? '🟩' : '🟥')).join('')}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <ShareButton text={shareText} />
              <button type="button" onClick={restart} className="btn-ghost h-12 px-5">
                <RotateCcw size={18} /> Ny runde
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tidslinja */}
      <div ref={wrapRef} className={`tl-wrap mt-5 ${drag ? 'is-dragging' : ''}`} style={{ '--tg': glow, '--cw': `${cw}px`, '--gap': `${gap}px` }}>
        <div
          ref={lineRef}
          className="relative isolate flex flex-wrap items-start justify-center pb-1 pt-2"
          style={{ columnGap: gap, rowGap: 14 }}
        >
          {s.line.map((entry, i) => (
            <Card
              key={entry.id}
              entry={entry}
              idx={i}
              cw={cw}
              gap={gap}
              miss={
                !showMiss
                  ? null
                  : s.chosen === i
                    ? 'before'
                    : s.chosen === s.line.length && i === s.line.length - 1
                      ? 'after'
                      : null
              }
              nudge={nudgeFor(i)}
              placed={entry.id === s.placedId}
              wrong={s.missed.includes(entry.id)}
              showTitle={showTitle}
            />
          ))}
          {target && <span className="tl-marker" style={{ left: target.x, top: target.top, height: cw }} aria-hidden="true" />}
        </div>
      </div>
      <p className="mt-4 text-center text-[13px] text-slate-500">
        Dra coveret ned på tidslinja og slipp det der spillet hører hjemme: før, mellom eller etter.
      </p>

      {drag &&
        info &&
        createPortal(
          <div
            ref={floatRef}
            className={`tl-float ${target ? 'is-over' : ''}`}
            style={
              target
                ? { left: drag.x - floatW / 2, top: drag.y - floatW - 18, width: floatW }
                : { left: drag.x - info.fx * floatW, top: drag.y - info.fy * floatW, width: floatW }
            }
            aria-hidden="true"
          >
            <Cover cover={s.card.cover} title={s.card.title} eager />
          </div>,
          document.body,
        )}
    </Panel>
  );
}
