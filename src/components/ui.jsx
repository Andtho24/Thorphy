import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, LoaderCircle, Trophy, TriangleAlert, X } from 'lucide-react';
import { FAMILY_COLOR, platformInfo } from '../lib/constants';
import { PlatinumIcon } from './Platinum';
import { fmtScore } from '../lib/format';

export function LiveDot({ small = false, game = false, className = '' }) {
  const size = small ? 'h-2 w-2' : 'h-2.5 w-2.5';
  // game: i fargen til spillet som spilles (--gm), ellers cyan.
  const tint = game ? { background: 'var(--gm)' } : undefined;
  return (
    <span className={`relative inline-flex shrink-0 ${size} ${className}`} aria-hidden="true">
      <span className="absolute inset-0 animate-ping rounded-full bg-cyan-400 opacity-70" style={tint} />
      <span className={`relative rounded-full bg-cyan-400 ${size}`} style={tint} />
    </span>
  );
}

export function PlatformBadge({ platform, full = false, className = '' }) {
  const info = platformInfo(platform);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md bg-black/60 px-2 py-1 text-[13px] font-semibold leading-none text-white ring-1 ring-inset ring-white/15 backdrop-blur-md ${className}`}
      title={platform}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: FAMILY_COLOR[info.family] }} />
      {full ? platform : info.short}
    </span>
  );
}

export function Chip({ children, icon: Icon }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.06] px-2.5 py-1 text-[13px] font-medium leading-none text-slate-200 ring-1 ring-inset ring-white/10">
      {Icon && <Icon size={13} className="text-slate-400" />}
      {children}
    </span>
  );
}

export function PlatinumMark({ className = '', size = 'h-9' }) {
  return (
    <span className={`inline-flex ${className}`} title="Platinum / 100 %">
      <PlatinumIcon className={size} alt="Platinum" />
    </span>
  );
}

export function ScorePill({ value }) {
  return (
    <span className="inline-flex items-baseline gap-0.5 rounded-lg bg-ink-950/85 px-2 py-1 font-display text-[15px] font-bold leading-none text-cyan-300 ring-1 ring-inset ring-cyan-400/40 backdrop-blur-md">
      {fmtScore(value)}
      <span className="text-[11px] font-semibold text-slate-400" aria-hidden="true">/10</span>
    </span>
  );
}

export function SelectBox({ id, value, onChange, label, icon: Icon, children, className = '' }) {
  return (
    <div className={`relative ${className}`}>
      {label && (
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
      )}
      {Icon && (
        <Icon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
      )}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`field cursor-pointer appearance-none truncate pr-9 ${Icon ? 'pl-10' : ''}`}
      >
        {children}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

export function Modal({ onClose, labelledBy, maxWidth = 'max-w-4xl', children }) {
  const panel = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-fade-in bg-black/70 backdrop-blur-sm" onClick={() => closeRef.current()} />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`relative max-h-[94dvh] w-full ${maxWidth} animate-pop-in overflow-y-auto overscroll-contain rounded-t-3xl bg-ink-850 shadow-2xl outline-none ring-1 ring-white/10 sm:rounded-3xl`}
      >
        <button
          type="button"
          onClick={() => closeRef.current()}
          aria-label="Lukk"
          className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-black/50 text-slate-200 backdrop-blur transition hover:bg-black/70 hover:text-white"
        >
          <X size={20} />
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Toast({ toast, onAction, onClose }) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex justify-center px-4"
      role="status"
      aria-live="polite"
    >
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-auto flex max-w-md animate-pop-in items-center gap-3 rounded-2xl bg-ink-700/95 py-2 pl-4 pr-2 text-[15px] text-white shadow-2xl ring-1 ring-white/10 backdrop-blur"
        >
          {toast.tone === 'error' ? (
            <TriangleAlert size={18} className="shrink-0 text-rose-300" />
          ) : toast.tone === 'busy' ? (
            <LoaderCircle size={18} className="shrink-0 animate-spin text-cyan-300" />
          ) : (
            <Check size={18} className="shrink-0 text-cyan-300" />
          )}
          <span className="flex-1">{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={onAction}
              className="h-10 shrink-0 rounded-lg px-3 font-semibold text-cyan-300 hover:bg-white/10"
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            aria-label="Lukk melding"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
