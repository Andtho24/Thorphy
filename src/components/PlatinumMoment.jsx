import { useEffect, useRef, useState } from 'react';
import { FastForward, Volume2, VolumeX } from 'lucide-react';
import { PlatinumIcon } from './Platinum';
import { playChime, playRise, setSoundOn, soundOn } from '../lib/chime';

/*
 * Platinum-øyeblikket: skjermen går i svart, en lyssøyle stiger, troféet snurrer
 * opp gjennom søylen, det blinker og klinger, «PLATINUM» kommer frem og lysringer
 * brer seg utover. Til slutt flyr troféet til målet (getTarget), og onDone kalles.
 *
 * Øyeblikket ligger bare oppå: det endrer ingen data. Klikk, Esc eller «Hopp over»
 * avslutter når som helst. Med mindre bevegelse blir det en kort, rolig versjon.
 * Rendres der det brukes (ikke i en portal), så det også synes i fullskjerm.
 */

const SEQ = [
  ['dark', 30],
  ['pillar', 450],
  ['rise', 1100],
  ['flash', 2300],
  ['title', 2500],
  ['fly', 4900],
];
const CALM = [
  ['dark', 30],
  ['title', 300],
];
const reduceMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

const flip = (to, from) => {
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${Math.max(0.05, to.height / from.height)})`;
};

export default function PlatinumMoment({ title, trophies, getTarget, onDone }) {
  const calm = useRef(reduceMotion()).current;
  const [phase, setPhase] = useState('start');
  const [sound, setSound] = useState(soundOn);
  const trophyRef = useRef(null);
  const timers = useRef([]);
  const finished = useRef(false);
  const soundRef = useRef(sound);
  soundRef.current = sound;

  const finish = (fast) => {
    if (finished.current) return;
    finished.current = true;
    timers.current.forEach(clearTimeout);
    if (fast) {
      setPhase('out');
      timers.current = [setTimeout(onDone, 220)];
    } else onDone();
  };

  // Flyturen til målet (troféhylla-boksen eller sokkelen).
  const fly = () => {
    const el = trophyRef.current;
    const target = getTarget?.();
    const r = target?.getBoundingClientRect();
    if (!el || !r || !r.width || calm) {
      timers.current.push(setTimeout(() => finish(false), calm ? 400 : 1000));
      return;
    }
    const a = el.animate([{ transform: 'none', opacity: 1 }, { transform: flip(r, el.getBoundingClientRect()), opacity: 1 }], {
      duration: 950,
      easing: 'cubic-bezier(.55,0,.25,1)',
      fill: 'forwards',
    });
    a.onfinish = () => finish(false);
  };

  useEffect(() => {
    const seq = calm ? CALM : SEQ;
    timers.current = seq.map(([p, t]) => setTimeout(() => setPhase(p), t));
    if (calm) timers.current.push(setTimeout(() => setPhase('fly'), 2600));
    // Lyd: sus når søylen stiger, klang når troféet kommer frem.
    timers.current.push(setTimeout(() => soundRef.current && !calm && playRise(), 450));
    timers.current.push(setTimeout(() => soundRef.current && playChime(), calm ? 300 : 2300));
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === 'fly') fly();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopImmediatePropagation();
        finish(true);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleSound = (e) => {
    e.stopPropagation();
    const next = !sound;
    setSound(next);
    setSoundOn(next);
  };

  return (
    <div
      className={`pm ${calm ? 'pm-calm' : ''}`}
      data-phase={phase}
      role="dialog"
      aria-modal="true"
      aria-label={`Platinum: ${title}`}
      onClick={() => finish(true)}
    >
      <span className="pm-dark" aria-hidden="true" />
      <span className="pm-pillar" aria-hidden="true">
        <span className="pm-core" />
        <span className="pm-particles">
          {Array.from({ length: 14 }, (_, i) => (
            <i key={i} style={{ '--x': `${8 + ((i * 37) % 84)}%`, '--d': `${-(i * 0.17).toFixed(2)}s`, '--s': `${1.6 + (i % 4) * 0.35}s` }} />
          ))}
        </span>
      </span>
      <div className="pm-stage">
        <div ref={trophyRef} className="pm-trophy">
          <span className="pm-flash" aria-hidden="true" />
          <span className="pm-rings" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="pm-halo" aria-hidden="true" />
          <div className="pm-spin">
            <PlatinumIcon className="block h-[min(36vh,300px)]" alt="Platinum-trofé" />
          </div>
        </div>
        <div className="pm-text" aria-live="polite">
          <p className="pm-word font-display font-extrabold">PLATINUM</p>
          <p className="mt-3 font-display text-[clamp(1.3rem,3.4vmin,2.1rem)] font-bold text-white">{title}</p>
          <p className="mt-1 text-[clamp(1rem,2.4vmin,1.3rem)] text-cyan-100/80">
            {trophies ? `Alle ${trophies} troféer låst opp` : 'Alle troféer låst opp'}
          </p>
        </div>
      </div>

      <div className="pm-controls" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={sound}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-white/[0.08] px-3 text-sm font-semibold text-slate-100 ring-1 ring-inset ring-white/15 backdrop-blur hover:bg-white/15"
        >
          {sound ? <Volume2 size={16} /> : <VolumeX size={16} />} {sound ? 'Lyd på' : 'Lyd av'}
        </button>
        <button
          type="button"
          onClick={() => finish(true)}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-white/[0.08] px-3 text-sm font-semibold text-slate-100 ring-1 ring-inset ring-white/15 backdrop-blur hover:bg-white/15"
        >
          <FastForward size={16} /> Hopp over
        </button>
      </div>
    </div>
  );
}
