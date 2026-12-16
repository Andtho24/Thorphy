import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Info, Sparkles, X } from 'lucide-react';
import { coverVars, useCoverColor, useCoverSrc } from './Cover';
import { PLATINUM_URL, PlatinumIcon } from './Platinum';
import { usePointerLight } from './Holo';
import PlatinumMoment from './PlatinumMoment';
import { fmtHours, fmtMonth, fmtScore, scoreLabel, totalScore, trophyInfo } from '../lib/format';

/*
 * Visningsmodus i Troféhylla: troféet flyr fra hylla til en sokkel under et
 * spotlys, med coveret uskarpt i bakgrunnen og en plakett ved siden av.
 * Piltastene (eller sveip på mobil) blar gjennom samlingen, Esc lukker, og
 * troféet flyr tilbake til plassen sin i hylla.
 */

const reduceMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const MASK = { '--trophy-mask': `url(${PLATINUM_URL})` };

/** Flytt og skaler fra rektangel a til b (sentrum mot sentrum). */
const flip = (from, to) => {
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${from.height / to.height})`;
};

export default function TrophyInspect({ list, index, origin, editMode, onIndex, onClose, onDetail }) {
  const g = list[index];
  const { rgb } = useCoverColor(g.cover, g.title);
  const src = useCoverSrc(g.cover, g.title);
  const light = usePointerLight();
  const trophyRef = useRef(null);
  const rootRef = useRef(null);
  const closeRef = useRef(null);
  const swipe = useRef(null);
  const [closing, setClosing] = useState(false);
  const [dir, setDir] = useState(0);
  const [moment, setMoment] = useState(false);
  const total = totalScore(g.ratings);
  const t = trophyInfo(g);

  // Inn: troféet flyr fra hylla til sokkelen.
  useLayoutEffect(() => {
    const el = trophyRef.current;
    if (!el || !origin || reduceMotion()) return;
    el.animate([{ transform: flip(origin, el.getBoundingClientRect()) }, { transform: 'none' }], {
      duration: 820,
      easing: 'cubic-bezier(.2,.8,.2,1)',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  const go = (step) => {
    if (closing || moment || list.length < 2) return;
    setDir(step);
    onIndex((index + step + list.length) % list.length);
  };

  // Ut: troféet flyr tilbake til plassen sin, hvis den synes på skjermen.
  const close = () => {
    if (closing || moment) return;
    setClosing(true);
    const el = trophyRef.current;
    const target = document.querySelector(`[data-trophy-id="${CSS.escape(g.id)}"]`);
    const r = target?.getBoundingClientRect();
    const visible = r && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
    if (!el || reduceMotion() || !visible) {
      setTimeout(() => onClose(g.id), reduceMotion() ? 0 : 260);
      return;
    }
    const a = el.animate([{ transform: 'none' }, { transform: flip(r, el.getBoundingClientRect()) }], {
      duration: 620,
      easing: 'cubic-bezier(.4,0,.2,1)',
      fill: 'forwards',
    });
    a.onfinish = () => onClose(g.id);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        go(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        go(-1);
      } else if (e.key === 'Tab') {
        // Hold fokus inne i visningen.
        const f = [...rootRef.current.querySelectorAll('button')].filter((b) => !b.disabled);
        if (!f.length) return;
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && i === f.length - 1) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const facts = [
    ['Fullført', g.completedDate ? fmtMonth(g.completedDate) : 'Uten dato'],
    g.hours > 0 ? ['Timer', fmtHours(g.hours)] : null,
    total != null ? ['Totalscore', `${fmtScore(total)} · ${scoreLabel(total)}`] : null,
    ['Troféer', t?.total ? `Alle ${t.total} låst opp` : 'Alle låst opp'],
  ].filter(Boolean);

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${g.title}, Platinum`}
      style={coverVars(rgb)}
      className={`inspect fixed inset-0 z-[55] overflow-y-auto overscroll-contain ${closing ? 'inspect-out' : ''}`}
    >
      <div className="inspect-fade fixed inset-0" aria-hidden="true">
        <div className="absolute inset-0 bg-[#040608]" />
        {src && <img key={src} src={src} alt="" className="inspect-bg-img" />}
        <div className="inspect-vignette" />
      </div>

      <button
        ref={closeRef}
        type="button"
        onClick={close}
        aria-label="Lukk visningen"
        className="inspect-fade fixed right-4 top-4 z-20 grid h-11 w-11 place-items-center rounded-xl bg-white/[0.08] text-slate-100 ring-1 ring-inset ring-white/15 backdrop-blur hover:bg-white/15"
      >
        <X size={20} />
      </button>

      <div className="relative mx-auto grid min-h-full max-w-6xl items-center gap-4 px-5 pb-28 pt-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12 lg:pb-16">
        {/* Scenen: spotlys, trofé og sokkel */}
        <div
          {...light}
          onPointerDown={(e) => {
            light.onPointerDown(e);
            swipe.current = e.pointerType === 'mouse' ? null : e.clientX;
          }}
          onPointerUp={(e) => {
            if (swipe.current == null) return;
            const dx = e.clientX - swipe.current;
            swipe.current = null;
            if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
          }}
          className="tilt relative flex flex-col items-center justify-end pt-16 lg:pt-24"
          style={MASK}
        >
          <span className="inspect-spot inspect-fade" aria-hidden="true" />
          <span className="inspect-dust inspect-fade" aria-hidden="true">
            <i style={{ '--x': '42%', '--d': '0s' }} />
            <i style={{ '--x': '55%', '--d': '-2.4s' }} />
            <i style={{ '--x': '48%', '--d': '-4.8s' }} />
            <i style={{ '--x': '60%', '--d': '-7.1s' }} />
          </span>
          <div ref={trophyRef} className={`relative z-10 transition-opacity duration-200 ${moment ? 'opacity-0' : ''}`}>
            <div key={g.id} className="inspect-swap" style={{ '--dir': dir }}>
              <div className="trophy-tilt">
                <div className="inspect-sway relative">
                  <PlatinumIcon className="block h-[clamp(11rem,34vh,19rem)]" />
                  <span className="trophy-sheen" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
          <div className="pedestal inspect-fade" aria-hidden="true">
            <span className="pedestal-body" />
            <span className="pedestal-top" />
          </div>
        </div>

        {/* Plaketten */}
        <div key={`p-${g.id}`} className="inspect-swap inspect-fade relative" style={{ '--dir': dir }}>
          <p className="text-sm font-bold uppercase tracking-[0.28em]" style={{ color: `rgb(${rgb})` }}>
            Platinum
          </p>
          <h2 className="mt-2 font-display text-[clamp(2rem,4.6vw,3.4rem)] font-bold leading-[1.05] tracking-tight text-white">{g.title}</h2>
          <dl className="mt-6 grid grid-cols-2 gap-3">
            {facts.map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-white/[0.05] p-3 ring-1 ring-inset ring-white/10 backdrop-blur-sm">
                <dt className="text-[13px] text-slate-400">{label}</dt>
                <dd className="mt-0.5 font-semibold text-white">{value}</dd>
              </div>
            ))}
          </dl>
          {g.notes ? (
            <figure className="mt-6 border-l-2 pl-4" style={{ borderColor: `rgb(${rgb} / 0.7)` }}>
              <figcaption className="text-[13px] font-semibold uppercase tracking-wider text-slate-400">Historien bak</figcaption>
              <blockquote className="mt-1.5 text-[17px] leading-relaxed text-slate-200">«{g.notes}»</blockquote>
            </figure>
          ) : (
            editMode && <p className="mt-6 text-[14px] text-slate-500">Tips: skriv historien bak i notatet på spillet, så vises den her.</p>
          )}
          <div className="mt-7 flex flex-wrap gap-3">
            <button type="button" onClick={() => setMoment(true)} className="btn-primary">
              <Sparkles size={17} /> Spill av Platinum-øyeblikket
            </button>
            <button type="button" onClick={() => onDetail(g.id)} className="btn-ghost">
              <Info size={17} /> Se spillet
            </button>
          </div>
        </div>
      </div>

      {/* Bla */}
      {list.length > 1 && (
        <div className="inspect-fade fixed inset-x-0 bottom-0 z-20 flex items-center justify-center gap-4 bg-gradient-to-t from-[#040608] via-[#040608]/80 to-transparent px-4 pb-5 pt-10">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Forrige trofé"
            className="grid h-12 w-12 place-items-center rounded-full bg-white/[0.08] text-white ring-1 ring-inset ring-white/15 hover:bg-white/15"
          >
            <ChevronLeft size={22} />
          </button>
          <span className="min-w-[6.5rem] text-center font-display text-sm font-bold tabular-nums text-slate-300" aria-live="polite">
            {index + 1} av {list.length}
          </span>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Neste trofé"
            className="grid h-12 w-12 place-items-center rounded-full bg-white/[0.08] text-white ring-1 ring-inset ring-white/15 hover:bg-white/15"
          >
            <ChevronRight size={22} />
          </button>
          <span className="absolute right-5 hidden text-[13px] text-slate-500 lg:block">Piltastene blar · Esc lukker</span>
        </div>
      )}
      {moment && (
        <PlatinumMoment
          title={g.title}
          trophies={t?.total}
          getTarget={() => trophyRef.current}
          onDone={() => {
            setMoment(false);
            closeRef.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </div>
  );
}
