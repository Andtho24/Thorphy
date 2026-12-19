/*
 * Samlernivåer på Troféhylla: skapet «vokser» med antall Platinum.
 * Fargene er de samme som sub-badgene (Bronse → Diamant).
 * rgb er «r g b», til rgb(var(--tier) / a) i CSS.
 */
export const TIERS = [
  { id: 'start', name: 'Tomt skap', at: 0, rgb: '100 116 139' },
  { id: 'bronse', name: 'Bronse', at: 1, rgb: '214 137 66' },
  { id: 'solv', name: 'Sølv', at: 3, rgb: '203 213 225' },
  { id: 'gull', name: 'Gull', at: 5, rgb: '250 204 21' },
  { id: 'krystall', name: 'Krystall', at: 10, rgb: '34 211 238' },
  { id: 'smaragd', name: 'Smaragd', at: 15, rgb: '52 211 153' },
  { id: 'safir', name: 'Safir', at: 20, rgb: '72 140 255' },
  { id: 'ametyst', name: 'Ametyst', at: 30, rgb: '178 102 255' },
  { id: 'rubin', name: 'Rubin', at: 40, rgb: '244 63 94' },
  { id: 'platinum', name: 'Platinum', at: 50, rgb: '226 236 248' },
  { id: 'diamant', name: 'Diamant', at: 75, rgb: '186 240 255', prism: true },
];

/** Nivået for et antall Platinum, med neste nivå og fremdrift mot det (0–1). */
export function tierFor(count) {
  let i = 0;
  while (i + 1 < TIERS.length && count >= TIERS[i + 1].at) i += 1;
  const tier = TIERS[i];
  const next = TIERS[i + 1] ?? null;
  const progress = next ? (count - tier.at) / (next.at - tier.at) : 1;
  return { tier, index: i, next, progress, left: next ? next.at - count : 0 };
}

/** Milepæler på Platinum-reisen (i tillegg til hvert nytt nivå). */
export const MILESTONES = new Set([1, 5, 10, 25, 50, 75, 100, 150, 200]);
