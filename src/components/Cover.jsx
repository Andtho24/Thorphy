import { useEffect, useRef, useState } from 'react';
import { autoCover, coverSrcSync } from '../lib/covers';
import { CYAN_PALETTE, knownPalette, paletteFromSrc, rememberPalette } from '../lib/coverColor';
import { getCover } from '../lib/storage';

/** Løser opp cover-verdien (URL, generert, eller IndexedDB) til en bildekilde. */
export function useCoverSrc(cover, title) {
  const key = `${cover}\u0000${title}`;
  const [state, setState] = useState(() => ({ key, src: coverSrcSync(cover, title) }));

  useEffect(() => {
    let alive = true;
    const sync = coverSrcSync(cover, title);
    setState({ key, src: sync });
    if (sync == null && cover?.startsWith('idb:')) {
      getCover(cover.slice(4)).then((v) => {
        if (alive) setState({ key, src: v || autoCover(title) });
      });
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return state.key === key ? state.src : coverSrcSync(cover, title);
}

/**
 * Fargepaletten i coveret: { main, accent, deep } som "r g b", mono for grå cover,
 * ready når den er funnet og fromCover når den kom fra bildet (ellers cyan).
 */
export function useCoverPalette(cover, title) {
  const src = useCoverSrc(cover, title);
  const [state, setState] = useState(() => ({ src, palette: knownPalette(src) }));
  useEffect(() => {
    let alive = true;
    const hit = knownPalette(src);
    if (hit !== undefined) {
      setState({ src, palette: hit });
      return undefined;
    }
    setState({ src, palette: undefined });
    paletteFromSrc(src).then((p) => {
      rememberPalette(src, p);
      if (alive) setState({ src, palette: p });
    });
    return () => {
      alive = false;
    };
  }, [src]);
  const palette = state.src === src ? state.palette : knownPalette(src);
  return { ...(palette || CYAN_PALETTE), ready: palette !== undefined, fromCover: Boolean(palette) };
}

/** Hovedfargen i coveret som "r g b", til glød og aksenter. */
export function useCoverColor(cover, title) {
  const p = useCoverPalette(cover, title);
  return { rgb: p.main, ready: p.ready, fromCover: p.fromCover };
}

/** CSS-variabel --cover med fargen, til style={coverVars(rgb)}. */
export const coverVars = (rgb) => ({ '--cover': rgb });

/**
 * Kvadratisk cover (1:1). Bildet tegnes med width/height 1024 og object-cover,
 * så 1024×1024-bilder vises skarpt også på retina-skjermer.
 */
export default function Cover({ cover, title, alt = '', className = '', imgClassName = '', eager = false, onStatus, style }) {
  const src = useCoverSrc(cover, title);
  const [failedSrc, setFailedSrc] = useState(null);
  const shown = src && failedSrc === src ? autoCover(title) : src;

  return (
    <div style={style} className={`relative aspect-square overflow-hidden bg-ink-800 ${className}`}>
      {shown && (
        <img
          src={shown}
          alt={alt}
          width={1024}
          height={1024}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={(e) =>
            onStatus?.({ ok: true, w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight, src: shown })
          }
          onError={() => {
            setFailedSrc(src);
            onStatus?.({ ok: false, src });
          }}
          className={`absolute inset-0 h-full w-full object-cover ${imgClassName}`}
        />
      )}
    </div>
  );
}

/**
 * Lite, vippet cover (f.eks. i Troféhylla): skaleres ned i høy kvalitet på et lerret i nøyaktig
 * størrelse, i stedet for at nettleseren krymper et stort bilde mens det roteres (det blir uskarpt).
 * Det vanlige coveret ligger under som reserve til lerretet er klart.
 */
export function SharpCover({ cover, title, className = '' }) {
  const src = useCoverSrc(cover, title);
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !src) return undefined;
    let alive = true;
    setReady(false);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!alive || !img.naturalWidth) return;
      const css = canvas.offsetWidth || 80; // uten rotasjon (getBoundingClientRect blir for stor når coveret vippes)
      const target = Math.max(32, Math.round(css * Math.min(3, window.devicePixelRatio || 1) * 1.25));
      // Halver i steg til vi er nær målet, så hvert steg bruker god utjevning.
      let w = img.naturalWidth;
      let h = img.naturalHeight;
      let source = img;
      while (w / 2 >= target) {
        const step = document.createElement('canvas');
        step.width = Math.round(w / 2);
        step.height = Math.round(h / 2);
        const sc = step.getContext('2d');
        sc.imageSmoothingQuality = 'high';
        sc.drawImage(source, 0, 0, step.width, step.height);
        source = step;
        w = step.width;
        h = step.height;
      }
      const size = Math.min(w, target);
      canvas.width = size;
      canvas.height = Math.round((size * h) / w);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      setReady(true);
    };
    img.src = src;
    return () => {
      alive = false;
      img.onload = null;
    };
  }, [src]);

  return (
    <span className={`relative block overflow-hidden ${className}`}>
      <Cover cover={cover} title={title} className={ready ? 'invisible' : ''} />
      <canvas ref={canvasRef} aria-hidden="true" className={`absolute inset-0 h-full w-full ${ready ? '' : 'invisible'}`} />
    </span>
  );
}
