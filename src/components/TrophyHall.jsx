import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Cover, { coverVars, useCoverColor } from './Cover';
import { PLATINUM_URL, PlatinumIcon } from './Platinum';
import { usePointerLight } from './Holo';
import { fmtHours, fmtMonth } from '../lib/format';

/*
 * Krystallhallen: et mørkt galleri der troféene står på krystallsokler langs
 * en vegg. Raden kan dras, rulles eller blas i med piltastene, og sokler som er
 * langt fra midten vender seg bort i 3D, så det føles som å gå langs veggen.
 * Hallen farges av samlernivået (--tier), hver sokkel av coverets farge (--cover).
 * Rekkefølgen er kronologisk: første Platinum til venstre, neste ledige plass til høyre.
 */

const MASK = { '--trophy-mask': `url(${PLATINUM_URL})` };
const reduceMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** Krystallsokkel: et sekskantet prisme i nivåets farge. */
function Pedestal({ dim = false }) {
  return (
    <svg viewBox="0 0 140 84" className="hall-pedestal" aria-hidden="true" style={dim ? { opacity: 0.45 } : undefined}>
      <polygon points="10,14 40,4 100,4 130,14 100,24 40,24" fill="rgb(var(--tier) / .55)" />
      <polygon points="40,7 100,7 120,14 100,21 40,21 20,14" fill="rgb(255 255 255 / .16)" />
      <polygon points="10,14 40,24 40,80 10,70" fill="#0b1220" />
      <polygon points="10,14 40,24 40,80 10,70" fill="rgb(var(--tier) / .32)" />
      <polygon points="40,24 100,24 100,80 40,80" fill="#0b1220" />
      <polygon points="40,24 100,24 100,80 40,80" fill="rgb(var(--tier) / .16)" />
      <polygon points="40,24 70,52 40,80" fill="rgb(255 255 255 / .06)" />
      <polygon points="100,24 70,52 100,80" fill="rgb(0 0 0 / .18)" />
      <polygon points="100,24 130,14 130,70 100,80" fill="#0b1220" />
      <polygon points="100,24 130,14 130,70 100,80" fill="rgb(var(--tier) / .1)" />
      <polyline points="10,14 40,24 100,24 130,14" fill="none" stroke="rgb(var(--tier) / .95)" strokeWidth="1.4" />
      <polyline points="10,14 40,4 100,4 130,14" fill="none" stroke="rgb(255 255 255 / .5)" strokeWidth="1" />
      <path d="M40 24V80M100 24V80" stroke="rgb(var(--tier) / .55)" strokeWidth="1" />
      <path d="M10 70L40 80H100L130 70" fill="none" stroke="rgb(var(--tier) / .35)" strokeWidth="1" />
    </svg>
  );
}

function Plate({ title, line, muted = false }) {
  return (
    <span className="hall-plate">
      <span className={`line-clamp-1 text-[13.5px] font-semibold leading-tight ${muted ? 'text-slate-500' : 'text-white'}`}>{title}</span>
      <span className={`mt-0.5 line-clamp-1 text-[12px] ${muted ? 'text-slate-600' : 'text-slate-400'}`}>{line}</span>
    </span>
  );
}

function TrophyStand({ game, number, hidden, onInspect }) {
  const { rgb } = useCoverColor(game.cover, game.title);
  const light = usePointerLight();
  const trophyRef = useRef(null);
  const date = game.completedDate ? fmtMonth(game.completedDate) : 'Uten dato';
  const line = [date, game.hours > 0 ? fmtHours(game.hours, true) : null].filter(Boolean).join(' · ');
  return (
    <li className="hall-item" style={{ ...coverVars(rgb), ...MASK }}>
      <div className="hall-item-inner">
        <button
          type="button"
          {...light}
          onClick={(e) => {
            if (e.currentTarget.closest('[data-dragged]')) return;
            onInspect(game.id, trophyRef.current);
          }}
          aria-label={`Platinum nummer ${number}: ${game.title}, ${date}. Vis frem`}
          className="tilt group hall-stand"
        >
          <span className="hall-number">#{number}</span>
          <span className="hall-poster">
            <Cover cover={game.cover} title={game.title} className="w-full rounded-[10px]" />
          </span>
          <span className="hall-beam" aria-hidden="true" />
          <span className="hall-trophy-wrap">
            <span ref={trophyRef} data-trophy-id={game.id} className={`trophy-tilt hall-trophy ${hidden ? 'opacity-0' : ''}`}>
              <PlatinumIcon className="block h-[112px] sm:h-[128px]" />
              <span className="trophy-sheen" aria-hidden="true" />
            </span>
          </span>
          <Pedestal />
          <span className="hall-pool" aria-hidden="true" />
          <Plate title={game.title} line={line} />
        </button>
      </div>
    </li>
  );
}

function GhostStand({ game, info, onOpen }) {
  const { rgb } = useCoverColor(game.cover, game.title);
  const light = usePointerLight();
  const line = info.total ? `${info.pct} % · ${info.earned} av ${info.total}` : `${info.pct} %`;
  return (
    <li className="hall-item" style={{ ...coverVars(rgb), ...MASK }}>
      <div className="hall-item-inner">
        <button
          type="button"
          {...light}
          onClick={(e) => {
            if (e.currentTarget.closest('[data-dragged]')) return;
            onOpen(game.id);
          }}
          aria-label={`På vei: ${game.title}, ${info.pct} prosent av troféene. Vis detaljer`}
          className="tilt group hall-stand"
        >
          <span className="hall-number hall-number-live">{info.pct} %</span>
          <span className="hall-poster hall-poster-dim">
            <Cover cover={game.cover} title={game.title} className="w-full rounded-[10px]" />
          </span>
          <span className="hall-trophy-wrap">
            <span className="trophy-tilt relative block">
              <PlatinumIcon className="trophy-ghost block h-[112px] sm:h-[128px]" glow={false} />
              <span className="absolute inset-0" style={{ clipPath: `inset(${100 - info.pct}% 0 0 0)` }}>
                <PlatinumIcon className="block h-[112px] sm:h-[128px]" />
              </span>
              <span className="fill-line" aria-hidden="true" style={{ '--fill-top': `${100 - info.pct}%` }} />
            </span>
          </span>
          <Pedestal dim />
          <Plate title={`På vei: ${game.title}`} line={line} />
        </button>
      </div>
    </li>
  );
}

function EmptyStand({ first }) {
  return (
    <li className="hall-item">
      <div className="hall-item-inner">
        <div className="hall-stand">
          <span className="hall-poster hall-poster-empty" aria-hidden="true" />
          <span className="hall-trophy-wrap">
            <PlatinumIcon className="trophy-empty block h-[112px] sm:h-[128px]" glow={false} />
          </span>
          <Pedestal dim />
          <Plate title={first ? 'Æresplassen' : 'Neste plass'} line={first ? 'Venter på første Platinum' : 'Klar for neste Platinum'} muted />
        </div>
      </div>
    </li>
  );
}

function YearGate({ year, count }) {
  return (
    <li className="hall-gate" aria-label={`${year}: ${count} Platinum`}>
      <div className="hall-item-inner">
        <span className="hall-gate-pillar" aria-hidden="true" />
        <span className="hall-gate-year">{year}</span>
        <span className="hall-gate-count">{count} Platinum</span>
      </div>
    </li>
  );
}

/** 3D-effekten: hvert element vender seg etter avstanden til midten av hallen. */
function useHallDepth(trackRef) {
  const raf = useRef(0);
  const update = useCallback(() => {
    raf.current = 0;
    const track = trackRef.current;
    if (!track) return;
    const mid = track.scrollLeft + track.clientWidth / 2;
    const half = Math.max(1, track.clientWidth / 2);
    const flat = reduceMotion();
    for (const el of track.querySelectorAll('.hall-item, .hall-gate')) {
      const c = el.offsetLeft + el.offsetWidth / 2;
      const d = Math.max(-1.6, Math.min(1.6, (c - mid) / half));
      const a = Math.abs(d);
      el.style.setProperty('--ry', flat ? '0deg' : `${(-d * 24).toFixed(2)}deg`);
      el.style.setProperty('--tz', flat ? '0px' : `${(-a * 70).toFixed(1)}px`);
      el.style.setProperty('--o', (1 - Math.min(1, a) * 0.42).toFixed(3));
    }
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 8;
    track.parentElement?.style.setProperty('--can-prev', track.scrollLeft > 8 ? '1' : '0');
    track.parentElement?.style.setProperty('--can-next', atEnd ? '0' : '1');
  }, [trackRef]);
  const schedule = useCallback(() => {
    if (!raf.current) raf.current = requestAnimationFrame(update);
  }, [update]);
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    track.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      track.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(raf.current);
    };
  }, [trackRef, schedule]);
  return update;
}

/** Dra med musa for å gå langs veggen (berøring og styreplate ruller av seg selv). */
function useDragScroll(trackRef) {
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    let start = null;
    const down = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      start = { x: e.clientX, left: track.scrollLeft, moved: false };
    };
    const move = (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      if (!start.moved && Math.abs(dx) > 6) {
        start.moved = true;
        track.dataset.dragging = '';
        track.setPointerCapture?.(e.pointerId);
      }
      if (start.moved) track.scrollLeft = start.left - dx;
    };
    const up = () => {
      if (start?.moved) {
        track.dataset.dragged = '';
        setTimeout(() => delete track.dataset.dragged, 0);
      }
      delete track.dataset.dragging;
      start = null;
    };
    track.addEventListener('pointerdown', down);
    track.addEventListener('pointermove', move);
    track.addEventListener('pointerup', up);
    track.addEventListener('pointercancel', up);
    return () => {
      track.removeEventListener('pointerdown', down);
      track.removeEventListener('pointermove', move);
      track.removeEventListener('pointerup', up);
      track.removeEventListener('pointercancel', up);
    };
  }, [trackRef]);
}

/**
 * groups: [[år, [spill …]], …] med eldste år først og eldste spill først i hvert år.
 * ghosts: spill du spiller nå ({ game, info }).
 */
export default function TrophyHall({ groups, ghosts, tier, activeId, total, onInspect, onOpen }) {
  const trackRef = useRef(null);
  const update = useHallDepth(trackRef);
  useDragScroll(trackRef);
  const [hint, setHint] = useState(true);

  // Start ved den nyeste enden av hallen.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    // Midtstill det nyeste troféet (eller enden av hallen hvis det ikke finnes noen).
    const stands = track.querySelectorAll('[data-trophy-id]');
    const last = stands[stands.length - 1]?.closest('.hall-item');
    track.scrollLeft = last ? last.offsetLeft + last.offsetWidth / 2 - track.clientWidth / 2 : track.scrollWidth;
    update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    update();
  }, [groups, ghosts, update]);

  const step = (dir) => {
    const track = trackRef.current;
    if (!track) return;
    setHint(false);
    track.scrollBy({ left: dir * Math.max(200, track.clientWidth * 0.6), behavior: reduceMotion() ? 'auto' : 'smooth' });
  };
  const onKey = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const track = trackRef.current;
      track?.scrollTo({ left: e.key === 'Home' ? 0 : track.scrollWidth, behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
  };

  let n = 0;
  return (
    <div className="hall" style={{ '--tier': tier.rgb }}>
      <div className="hall-wall" aria-hidden="true" />
      <div className="hall-floor" aria-hidden="true" />
      <div className="hall-haze" aria-hidden="true" />
      <ol
        ref={trackRef}
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={() => setHint(false)}
        onWheel={() => setHint(false)}
        aria-label="Krystallhallen: alle Platinum-troféene i rekkefølge. Bruk piltastene for å gå langs veggen."
        className="hall-track"
      >
        <li className="hall-spacer" aria-hidden="true" />
        {groups.map(([year, list]) => (
          <Fragment key={year}>
            <YearGate year={year} count={list.length} />
            {list.map((g) => {
              n += 1;
              return <TrophyStand key={g.id} game={g} number={n} hidden={g.id === activeId} onInspect={onInspect} />;
            })}
          </Fragment>
        ))}
        {ghosts.map(({ game, info }) => (
          <GhostStand key={game.id} game={game} info={info} onOpen={onOpen} />
        ))}
        <EmptyStand first={total === 0} />
        <li className="hall-spacer" aria-hidden="true" />
      </ol>
      <button type="button" className="hall-nav hall-nav-prev" onClick={() => step(-1)} aria-label="Gå til venstre i hallen">
        <ChevronLeft size={22} />
      </button>
      <button type="button" className="hall-nav hall-nav-next" onClick={() => step(1)} aria-label="Gå til høyre i hallen">
        <ChevronRight size={22} />
      </button>
      {hint && total > 2 && <p className="hall-hint">Dra, rull eller bruk piltastene for å gå langs veggen</p>}
    </div>
  );
}
