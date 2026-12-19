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
/**
 * Skarpt cover til små, vippede visninger (trofehylla). Coveret tegnes ferdig rotert rett inn i et
 * lerret med nøyaktig skjermens pikselstørrelse, så nettleseren verken skalerer eller roterer bildet
 * (det er det som gjorde det uskarpt). Avrundede hjørner, tynn kant og skygge tegnes i samme lerret.
 * angle: vinkel i grader (negativ = mot klokka). radius: hjørneradius i CSS-px.
 */
export function SharpCover({ cover, title, className = '', angle = 0, radius = 8 }) {
  const src = useCoverSrc(cover, title);
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [dpr, setDpr] = useState(() => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1));

  // Tegn på nytt hvis skjermens pikseltetthet endres (zoom, flytting mellom skjermer)
  useEffect(() => {
    const mq = window.matchMedia(`(resolution: ${dpr}dppx)`);
    const on = () => setDpr(window.devicePixelRatio || 1);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, [dpr]);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas || !src) return undefined;
    let alive = true;
    setReady(false);
    const img = new Image();
    img.decoding = 'async';
    if (/^https?:/i.test(src) && !src.startsWith(window.location.origin)) img.crossOrigin = 'anonymous';
    const draw = () => {
      if (!alive || !img.naturalWidth) return;
      const cw = box.offsetWidth || 80;
      const ch = box.offsetHeight || cw;
      const k = Math.min(3, dpr);
      const a = (angle * Math.PI) / 180;
      const pad = 18; // plass til skygge og roterte hjørner (CSS-px)
      const bw = Math.abs(cw * Math.cos(a)) + Math.abs(ch * Math.sin(a)) + pad * 2;
      const bh = Math.abs(cw * Math.sin(a)) + Math.abs(ch * Math.cos(a)) + pad * 2;
      const W = Math.round(bw * k);
      const H = Math.round(bh * k);
      // 1) Skaler coveret ned i halveringssteg til nøyaktig målstørrelse (god utjevning)
      const tw = Math.round(cw * k);
      const th = Math.round(ch * k);
      let source = img;
      let w = img.naturalWidth;
      let h = img.naturalHeight;
      while (w / 2 >= tw && h / 2 >= th) {
        const step = document.createElement('canvas');
        step.width = Math.round(w / 2);
        step.height = Math.round(h / 2);
        const sc = step.getContext('2d');
        sc.imageSmoothingQuality = 'high';
        sc.drawImage(source, 0, 0, step.width, step.height);
        source = step; w = step.width; h = step.height;
      }
      const flat = document.createElement('canvas');
      flat.width = tw; flat.height = th;
      const fc = flat.getContext('2d');
      fc.imageSmoothingQuality = 'high';
      // fyll som object-fit: cover
      const s = Math.max(tw / w, th / h);
      fc.drawImage(source, (tw - w * s) / 2, (th - h * s) / 2, w * s, h * s);
      // 2) Lett skjerping (små bilder blir ellers myke)
      try {
        const id = fc.getImageData(0, 0, tw, th);
        const d = id.data;
        const o = new Uint8ClampedArray(d);
        const amt = 0.22;
        for (let y = 1; y < th - 1; y++) {
          for (let x = 1; x < tw - 1; x++) {
            const i = (y * tw + x) * 4;
            for (let c = 0; c < 3; c++) {
              const v = o[i + c] * (1 + 4 * amt) - amt * (o[i - 4 + c] + o[i + 4 + c] + o[i - tw * 4 + c] + o[i + tw * 4 + c]);
              d[i + c] = v;
            }
          }
        }
        fc.putImageData(id, 0, 0);
      } catch {
        /* bilde fra annet domene uten CORS: hopp over skjerping */
      }
      // 3) Tegn ferdig rotert med skygge, avrundede hjørner og tynn kant
      canvas.width = W; canvas.height = H;
      canvas.style.width = `${W / k}px`;
      canvas.style.height = `${H / k}px`;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingQuality = 'high';
      ctx.translate(W / 2, H / 2);
      ctx.rotate(a);
      const r = radius * k;
      const rect = () => { ctx.beginPath(); ctx.roundRect(-tw / 2, -th / 2, tw, th, r); };
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 16 * k; ctx.shadowOffsetY = 8 * k;
      rect(); ctx.fillStyle = '#000'; ctx.fill();
      ctx.restore();
      ctx.save(); rect(); ctx.clip(); ctx.drawImage(flat, -tw / 2, -th / 2); ctx.restore();
      rect(); ctx.lineWidth = Math.max(1, k); ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.stroke();
      setReady(true);
    };
    img.onload = draw;
    img.onerror = () => { if (alive) setReady(false); };
    img.src = src;
    return () => {
      alive = false;
      img.onload = null;
    };
  }, [src, angle, radius, dpr]);

  return (
    <span ref={boxRef} className={`relative block ${className}`}>
      <span className={`block overflow-hidden ${ready ? 'invisible' : ''}`} style={{ borderRadius: radius, transform: `rotate(${angle}deg)` }}>
        <Cover cover={cover} title={title} />
      </span>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 ${ready ? '' : 'invisible'}`}
      />
    </span>
  );
}
