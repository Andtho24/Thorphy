import { useEffect, useState } from 'react';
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
