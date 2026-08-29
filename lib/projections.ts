import { scoreStats } from '@/lib/scoring';
import { optimalLineup } from '@/lib/lineup';
import { playerInfo } from '@/lib/players';
import { round2 } from '@/lib/util';
import type { ProjectionEntry } from '@/lib/sleeper/types';

/** player_id -> projected fantasy points under the league's scoring. */
export function scoreProjections(
  entries: ProjectionEntry[],
  scoring: Record<string, number>,
): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) map.set(e.player_id, scoreStats(e.stats ?? {}, scoring));
  return map;
}

/** Projected optimal-lineup total for a roster (also its projected maxPF for the week). */
export function teamOptimal(
  playerIds: string[] | null,
  projected: Map<string, number>,
  rosterPositions: string[],
): number {
  const pool = (playerIds ?? []).map((id) => ({
    playerId: id,
    position: playerInfo(id).p,
    points: projected.get(id) ?? 0,
  }));
  return optimalLineup(pool, rosterPositions).total;
}

/** Pair rosters by matchup_id. Unpaired or null ids are dropped. */
export function pairings(
  matchups: { roster_id: number; matchup_id: number | null }[],
): [number, number][] {
  const byId = new Map<number, number[]>();
  for (const m of matchups) {
    if (m.matchup_id == null) continue;
    byId.set(m.matchup_id, [...(byId.get(m.matchup_id) ?? []), m.roster_id]);
  }
  return [...byId.values()].filter((v) => v.length === 2) as [number, number][];
}

export interface SeasonLine {
  rosterId: number;
  wins: number;
  losses: number;
  pf: number;
  maxPf: number;
}

/** Add projected weeks onto actual base results. Projected pf === projected maxPf (optimal). */
export function projectSeason(
  base: SeasonLine[],
  remainingWeeks: { pairs: [number, number][]; optimal: Record<number, number> }[],
): SeasonLine[] {
  const out = new Map(base.map((t) => [t.rosterId, { ...t }]));
  for (const wk of remainingWeeks) {
    for (const [a, b] of wk.pairs) {
      const ta = out.get(a);
      const tb = out.get(b);
      if (!ta || !tb) continue;
      const pa = wk.optimal[a] ?? 0;
      const pb = wk.optimal[b] ?? 0;
      ta.pf = round2(ta.pf + pa);
      ta.maxPf = round2(ta.maxPf + pa);
      tb.pf = round2(tb.pf + pb);
      tb.maxPf = round2(tb.maxPf + pb);
      if (pa > pb) { ta.wins++; tb.losses++; }
      else if (pb > pa) { tb.wins++; ta.losses++; }
    }
  }
  return [...out.values()];
}
