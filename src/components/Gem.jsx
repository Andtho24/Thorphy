import { useId } from 'react';

/**
 * Fasettert edelsten i nivåets farge (samme familie som sub-badgene).
 * rgb: «r g b». prism: regnbueskimmer (Diamant).
 */
export default function Gem({ rgb, prism = false, className = 'h-10 w-10', glow = true }) {
  const id = useId().replace(/:/g, '');
  const c = (a) => `rgb(${rgb} / ${a})`;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" style={glow ? { filter: `drop-shadow(0 0 10px ${c(0.55)})` } : undefined}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c(1)} />
          <stop offset="1" stopColor={c(0.55)} />
        </linearGradient>
        {prism && (
          <linearGradient id={`p${id}`} x1="0" y1="0" x2="1" y2="0.6">
            <stop offset="0" stopColor="#ff7ad9" />
            <stop offset="0.3" stopColor="#7af0ff" />
            <stop offset="0.6" stopColor="#b8ff7a" />
            <stop offset="1" stopColor="#ffd27a" />
          </linearGradient>
        )}
      </defs>
      <polygon points="50,92 8,36 28,14 72,14 92,36" fill={`url(#g${id})`} />
      <polygon points="28,14 72,14 64,34 36,34" fill="#fff" opacity=".55" />
      <polygon points="8,36 28,14 36,34" fill="#fff" opacity=".3" />
      <polygon points="92,36 72,14 64,34" fill="#000" opacity=".18" />
      <polygon points="8,36 36,34 50,92" fill="#fff" opacity=".12" />
      <polygon points="36,34 64,34 50,92" fill="#000" opacity=".08" />
      <polygon points="64,34 92,36 50,92" fill="#000" opacity=".3" />
      {prism && <polygon points="50,92 8,36 28,14 72,14 92,36" fill={`url(#p${id})`} opacity=".45" style={{ mixBlendMode: 'overlay' }} />}
      <polyline points="8,36 36,34 64,34 92,36" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.2" />
    </svg>
  );
}
