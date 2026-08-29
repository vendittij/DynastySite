export interface DraftOrderTeam {
  rosterId: number;
  wins: number;
  maxPf: number;
  /**
   * 1..6 for playoff teams, null for non-playoff. Must be a COMPLETE assignment:
   * exactly six teams with finishes 1-6 (real or projected), never a partial map —
   * draftOrder throws otherwise.
   */
  playoffFinish: number | null;
}

/** Win buckets of three: 0-2, 3-5, 6-8, 9-11, 12-14. */
export const winBucket = (wins: number): number => Math.floor(wins / 3);

/** Lower bucket first, then lower maxPF, then fewer wins (rare exact-tie fallback). */
const bucketRule = (a: DraftOrderTeam, b: DraftOrderTeam): number =>
  winBucket(a.wins) - winBucket(b.wins) || a.maxPf - b.maxPf || a.wins - b.wins;

/**
 * League rule: picks 1-6 = non-playoff teams by bucket rule;
 * picks 7-8 = quarterfinal losers (5th/6th) by bucket rule between themselves;
 * picks 9-12 = semifinalists by finish (4th -> 9, 3rd -> 10, 2nd -> 11, champ -> 12).
 */
export function draftOrder(teams: DraftOrderTeam[]): DraftOrderTeam[] {
  if (teams.length !== 12) throw new Error(`expected 12 teams, got ${teams.length}`);
  const nonPlayoff = teams.filter((t) => t.playoffFinish == null).sort(bucketRule);
  const qfLosers = teams
    .filter((t) => t.playoffFinish === 5 || t.playoffFinish === 6)
    .sort(bucketRule);
  const semis = teams
    .filter((t) => t.playoffFinish != null && t.playoffFinish >= 1 && t.playoffFinish <= 4)
    .sort((a, b) => b.playoffFinish! - a.playoffFinish!);
  if (nonPlayoff.length !== 6 || qfLosers.length !== 2 || semis.length !== 4) {
    throw new Error(
      'draftOrder: playoff finishes must partition teams into 6 non-playoff, 2 QF losers, 4 semifinalists',
    );
  }
  return [...nonPlayoff, ...qfLosers, ...semis];
}

/** The draft page always shows the next class that has not been drafted yet. */
export function targetDraftSeason(latestLeagueSeason: string, latestDraftStatus: string): string {
  const s = parseInt(latestLeagueSeason, 10);
  if (!Number.isFinite(s)) throw new Error(`targetDraftSeason: bad season "${latestLeagueSeason}"`);
  return String(latestDraftStatus === 'complete' ? s + 1 : s);
}
