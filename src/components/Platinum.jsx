import platinumUrl from '../assets/platinum.webp';

/** Bildet av troféet, til masker (glans som følger troféformen). */
export const PLATINUM_URL = platinumUrl;

/** Det offisielle Platinum-troféet (PS5). Bildet bygges inn i siden ved bygging. */
export function PlatinumIcon({ className = 'h-6', glow = true, alt = '' }) {
  return (
    <img
      src={platinumUrl}
      alt={alt}
      width={161}
      height={260}
      draggable={false}
      className={`w-auto shrink-0 select-none ${
        glow ? '[filter:drop-shadow(0_2px_3px_rgba(0,0,0,.7))_drop-shadow(0_0_10px_rgba(56,189,248,.45))]' : ''
      } ${className}`}
    />
  );
}
