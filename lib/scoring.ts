import { round2 } from '@/lib/util';

/** Score a raw stat line with the league's scoring_settings. Stats without a weight score 0. */
export function scoreStats(
  stats: Record<string, number>,
  scoring: Record<string, number>,
): number {
  let total = 0;
  for (const [stat, value] of Object.entries(stats)) {
    const weight = scoring[stat];
    if (weight) total += weight * value;
  }
  return round2(total);
}
