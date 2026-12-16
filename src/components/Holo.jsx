import { useCallback, useEffect, useRef } from 'react';
import Cover from './Cover';

/*
 * «Lys som følger musa»: en felles byggekloss for holo-kort nå, og for glass og
 * 3D-vipping senere. Setter CSS-variabler på elementet:
 *   --mx / --my  posisjonen i prosent (til glans og glitter)
 *   --hx / --hy  avstanden fra midten, -0.5 til 0.5 (til folie og vipping)
 * og data-light="on" mens pekeren er over. Oppdateres maks én gang per bilde.
 */
export function usePointerLight() {
  const ref = useRef(null);
  const raf = useRef(0);
  const last = useRef(null);

  const apply = useCallback(() => {
    raf.current = 0;
    const el = ref.current;
    const p = last.current;
    if (!el || !p) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = Math.min(1, Math.max(0, (p.x - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (p.y - r.top) / r.height));
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    el.style.setProperty('--hx', (x - 0.5).toFixed(3));
    el.style.setProperty('--hy', (y - 0.5).toFixed(3));
    el.dataset.light = 'on';
  }, []);

  const onPointerMove = useCallback(
    (e) => {
      last.current = { x: e.clientX, y: e.clientY };
      if (!raf.current) raf.current = requestAnimationFrame(apply);
    },
    [apply],
  );

  const onPointerLeave = useCallback(() => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = 0;
    last.current = null;
    const el = ref.current;
    if (el) {
      delete el.dataset.light;
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
      el.style.removeProperty('--hx');
      el.style.removeProperty('--hy');
    }
  }, []);

  useEffect(() => () => raf.current && cancelAnimationFrame(raf.current), []);

  return { ref, onPointerMove, onPointerEnter: onPointerMove, onPointerDown: onPointerMove, onPointerLeave, onPointerCancel: onPointerLeave };
}

/** Forsinkelse for lysglimtet, så ikke alle kortene glinser samtidig. */
const delayFor = (seed) => {
  let h = 0;
  for (const c of String(seed || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `${-(h % 7000) / 1000}s`;
};

/**
 * Lagene som legges oppå et cover: folie, glitter, glans og et rolig lysglimt.
 * variant: 'platinum' (blå og sølv, som troféet) | 'gold' | 'silver' | 'bronze'.
 * Forelderen må ha position: relative, overflow: hidden og klassen «holo».
 */
export function HoloLayers({ variant = 'platinum', seed, small = false, metal = false }) {
  return (
    <span
      className={`holo-layers holo-${variant} ${small ? 'holo-small' : ''} ${metal ? 'holo-metal' : ''}`}
      style={{ '--holo-delay': delayFor(seed) }}
      aria-hidden="true"
    >
      <span className="holo-foil" />
      <span className="holo-glitter" />
      <span className="holo-glare" />
      <span className="holo-sweep" />
    </span>
  );
}

/** Metall etter plassering på Topplista (delt plass gir samme metall). */
export const metalFor = (rank) => (rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : null);

/** Lite cover i en liste. Platinum-spill får glimt og folie, andre vises som vanlig. */
export function HoloThumb({ game, className = '' }) {
  const light = usePointerLight();
  if (!game.platinum) return <Cover cover={game.cover} title={game.title} className={className} />;
  return (
    <span {...light} className={`holo relative block shrink-0 overflow-hidden ${className}`}>
      <Cover cover={game.cover} title={game.title} />
      <HoloLayers seed={game.id} small />
    </span>
  );
}
