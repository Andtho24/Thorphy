import { useEffect, useState } from 'react';
import { autoCover, coverSrcSync } from '../lib/covers';
import { CYAN, colorFromSrc, knownColor, rememberColor } from '../lib/coverColor';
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
 * Hovedfargen i coveret som "r g b", til glød og aksenter. Cyan til fargen er funnet,
 * og når coveret er grått eller ikke kan leses.
 */
export function useCoverColor(cover, title) {
  const src = useCoverSrc(cover, title);
  const [state, setState] = useState(() => ({ src, color: knownColor(src) }));
  useEffect(() => {
    let alive = true;
    const hit = knownColor(src);
    if (hit !== undefined) {
      setState({ src, color: hit });
      return undefined;
    }
    setState({ src, color: undefined });
    colorFromSrc(src).then((c) => {
      rememberColor(src, c);
      if (alive) setState({ src, color: c });
    });
    return () => {
      alive = false;
    };
  }, [src]);
  const color = state.src === src ? state.color : knownColor(src);
  return { rgb: color || CYAN, ready: color !== undefined, fromCover: Boolean(color) };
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
