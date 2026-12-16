import { useEffect } from 'react';
import { useCoverPalette } from './Cover';
import { trophyInfo } from '../lib/format';

/*
 * «Spillet kler siden»: fargene fra coveret til spillet som spilles nå, legges
 * i --gm (hovedfarge), --ga (aksent) og --gd (mørk grunnfarge) på hele siden.
 * De er registrert med @property i CSS, så de glir mykt over når du bytter spill.
 *
 * Lys er en belønning: --game-glow (styrken på nordlyset) øker med hvor mange
 * troféer du har i spillet. Grå cover gir et dempet lys.
 * Uten spill fjernes alt, og siden går tilbake til cyan.
 */
export default function GameTheme({ game }) {
  const p = useCoverPalette(game?.cover ?? '', game?.title ?? '');
  const pct = game ? trophyInfo(game)?.pct ?? 0 : 0;

  useEffect(() => {
    const root = document.documentElement;
    if (!game) {
      root.removeAttribute('data-game-theme');
      for (const v of ['--gm', '--ga', '--gd', '--game-glow']) root.style.removeProperty(v);
      return;
    }
    if (!p.ready) return;
    root.style.setProperty('--gm', `rgb(${p.main})`);
    root.style.setProperty('--ga', `rgb(${p.accent})`);
    root.style.setProperty('--gd', `rgb(${p.deep})`);
    root.style.setProperty('--game-glow', String(p.mono ? 0.55 : (0.7 + 0.3 * (pct / 100)).toFixed(3)));
    root.setAttribute('data-game-theme', p.mono ? 'mono' : 'color');
  }, [game, p.ready, p.main, p.accent, p.deep, p.mono, pct]);

  // Nordlyset står stille når fanen ikke er synlig.
  useEffect(() => {
    const sync = () => document.documentElement.toggleAttribute('data-tab-hidden', document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  return null;
}
