import { Eye, EyeOff, Plus, Radio, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BRAND, CHANNEL } from '../lib/constants';
import { NEW_TROPHY_EVENT, clearNewTrophy, hasNewTrophy } from '../lib/newTrophy';

export const NAV = [
  { id: 'home', label: 'Forside', href: '#forside' },
  { id: 'games', label: 'Alle spill', href: '#alle-spill' },
  { id: 'top', label: 'Topplista', href: '#topplista' },
  { id: 'shelf', label: 'Troféhylla', short: 'Troféer', href: '#trofehylla' },
  { id: 'mini', label: 'Minispill', href: '#minispill' },
];
export const VIEW_HASH = { ...Object.fromEntries(NAV.map((n) => [n.id, n.href])), wrapped: '#wrapped' };

/** Krystall-T-en fra logoen (samme som i logopakken). */
export function CrystalT({ className = '' }) {
  return (
    <svg viewBox="6 24 188 170" className={className} aria-hidden="true">
      <polygon points="16.0,34.0 184.0,34.0 158.0,60.0 42.0,60.0" fill="#c1f6fc" /><polygon points="184.0,34.0 184.0,86.0 158.0,60.0" fill="#085369" /><polygon points="184.0,86.0 126.0,86.0 100.0,60.0 158.0,60.0" fill="#072c3a" /><polygon points="126.0,86.0 126.0,158.0 100.0,158.0 100.0,60.0" fill="#085369" /><polygon points="126.0,158.0 100.0,184.0 100.0,158.0" fill="#072b38" /><polygon points="100.0,184.0 74.0,158.0 100.0,158.0" fill="#085b72" /><polygon points="74.0,158.0 74.0,86.0 100.0,60.0 100.0,158.0" fill="#1ecae6" /><polygon points="74.0,86.0 16.0,86.0 42.0,60.0 100.0,60.0" fill="#072c3a" /><polygon points="16.0,86.0 16.0,34.0 42.0,60.0" fill="#1ecae6" /><polyline points="42,60 100,60 158,60" fill="none" stroke="#e0fdff" strokeWidth="1.2" opacity=".55" /><line x1="100" y1="60" x2="100" y2="158" stroke="#e0fdff" strokeWidth="1.2" opacity=".35" />
    </svg>
  );
}

export function BrandMark({ size = 'md' }) {
  return (
    <span className="flex items-center gap-2">
      <CrystalT className={`drop-shadow-[0_0_10px_rgba(34,211,238,0.35)] ${size === 'lg' ? 'h-10 w-11' : 'h-8 w-9'}`} />
      <span className={`font-logo uppercase tracking-[0.06em] text-white ${size === 'lg' ? 'text-2xl' : 'text-xl'}`}>{BRAND}</span>
    </span>
  );
}

/** «+1» på Troféhylla etter en ny Platinum, til hylla er besøkt. */
function useNewTrophy(view) {
  const [on, setOn] = useState(hasNewTrophy);
  useEffect(() => {
    const sync = () => setOn(hasNewTrophy());
    window.addEventListener(NEW_TROPHY_EVENT, sync);
    return () => window.removeEventListener(NEW_TROPHY_EVENT, sync);
  }, []);
  useEffect(() => {
    if (view === 'shelf' && hasNewTrophy()) clearNewTrophy();
  }, [view]);
  return on;
}

function PlusOne({ corner = false }) {
  return (
    <span
      className={`new-trophy rounded-full bg-cyan-400 px-1.5 py-0.5 font-display text-[11px] font-extrabold leading-none text-ink-950 ${
        corner ? 'absolute -right-0.5 -top-1.5' : 'ml-1.5'
      }`}
      aria-label="ny Platinum"
    >
      +1
    </span>
  );
}

export default function Header({ view, editMode, canEdit, viewerPreview, onTogglePreview, onAdd }) {
  const newTrophy = useNewTrophy(view);
  return (
    <header className="site-header sticky top-[var(--lab-h,0px)] z-30 border-b border-white/[0.06] bg-ink-900/85 backdrop-blur-xl transition-[background-color] duration-700">
      <span className="game-line" aria-hidden="true" />
      <div className="wrap flex h-16 items-center gap-3">
        <a href="#forside" className="flex items-center gap-2.5 rounded-lg" aria-label={`${BRAND} – forside`}>
          <BrandMark />
        </a>

        <nav className="ml-6 hidden h-full items-center gap-1 md:flex" aria-label="Hovedmeny">
          {NAV.map((n) => {
            const active = view === n.id;
            return (
              <a
                key={n.id}
                href={n.href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-full items-center px-3.5 text-[15px] font-semibold transition ${
                  active ? 'text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {n.label}
                {n.id === 'shelf' && newTrophy && <PlusOne />}
                <span
                  className={`absolute inset-x-3 bottom-0 h-0.5 rounded-full transition ${active ? 'nav-underline' : 'bg-transparent'}`}
                />
              </a>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <a
            href={CHANNEL.twitch}
            target="_blank"
            rel="noopener noreferrer"
            className={`h-11 items-center gap-2 rounded-lg px-3 text-[15px] text-slate-300 transition hover:bg-white/5 hover:text-white lg:inline-flex ${
              editMode ? 'hidden' : 'inline-flex'
            }`}
          >
            <Radio size={16} /> Twitch
          </a>

          {canEdit && (
            <button
              type="button"
              onClick={onTogglePreview}
              aria-pressed={viewerPreview}
              title={viewerPreview ? 'Tilbake til redigering' : 'Se siden slik seerne ser den'}
              className={`inline-flex h-11 items-center gap-2 rounded-lg px-3 text-[15px] font-medium transition ${
                viewerPreview
                  ? 'bg-cyan-400/10 text-cyan-300 ring-1 ring-inset ring-cyan-400/50 hover:bg-cyan-400/15'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {viewerPreview ? <EyeOff size={17} /> : <Eye size={17} />}
              <span className={viewerPreview ? 'hidden sm:inline' : 'hidden xl:inline'}>
                {viewerPreview ? 'Avslutt seervisning' : 'Seervisning'}
              </span>
            </button>
          )}

          {editMode && (
            <button type="button" onClick={onAdd} className="btn-primary ml-1 px-3.5">
              <Plus size={18} strokeWidth={2.6} />
              <span className="sm:hidden">Legg til</span>
              <span className="hidden sm:inline">Legg til spill</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobil: menyen får egen rad så den alltid er synlig */}
      <nav className="border-t border-white/[0.06] md:hidden" aria-label="Hovedmeny">
        <div className="wrap grid grid-cols-5 gap-1 py-2">
          {NAV.map((n) => {
            const active = view === n.id;
            return (
              <a
                key={n.id}
                href={n.href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-11 items-center justify-center whitespace-nowrap rounded-xl px-0.5 text-[13px] font-semibold tracking-tight transition ${
                  active ? 'bg-cyan-400/10 text-cyan-300 ring-1 ring-inset ring-cyan-400/50' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                {n.short || n.label}
                {n.id === 'shelf' && newTrophy && <PlusOne corner />}
              </a>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
