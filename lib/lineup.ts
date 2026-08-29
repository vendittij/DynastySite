import { round2 } from '@/lib/util';

export interface LineupPlayer {
  playerId: string;
  position: string;
  points: number;
}

const ELIGIBILITY: Record<string, string[]> = {
  QB: ['QB'],
  RB: ['RB'],
  WR: ['WR'],
  TE: ['TE'],
  K: ['K'],
  DEF: ['DEF'],
  FLEX: ['RB', 'WR', 'TE'],
  SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'],
};

/**
 * Fill most-restrictive slots first with the best eligible player.
 * Exact for nested eligibility families (this league's slots).
 */
export function optimalLineup(
  players: LineupPlayer[],
  rosterPositions: string[],
): { total: number; starters: LineupPlayer[] } {
  const slots = rosterPositions
    .filter((p) => {
      if (p === 'BN') return false;
      if (!ELIGIBILITY[p]) {
        console.warn(`optimalLineup: unrecognized roster slot "${p}" ignored`);
        return false;
      }
      return true;
    })
    .sort((a, b) => ELIGIBILITY[a].length - ELIGIBILITY[b].length);
  const pool = [...players].sort((a, b) => b.points - a.points);
  const used = new Set<string>();
  const starters: LineupPlayer[] = [];
  let total = 0;
  for (const slot of slots) {
    const pick = pool.find(
      (p) => !used.has(p.playerId) && ELIGIBILITY[slot].includes(p.position),
    );
    if (!pick) continue;
    used.add(pick.playerId);
    starters.push(pick);
    total += pick.points;
  }
  return { total: round2(total), starters };
}
