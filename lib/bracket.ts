import type { BracketGame } from '@/lib/sleeper/types';

/** rosterId -> final placement (1..6), only for decided placement games. */
export function playoffFinishes(bracket: BracketGame[]): Record<number, number> {
  const finish: Record<number, number> = {};
  for (const game of bracket) {
    if (game.p == null || game.w == null || game.l == null) continue;
    finish[game.w] = game.p;
    finish[game.l] = game.p + 1;
  }
  return finish;
}

/** Winners-bracket games with both participants known, mapped to NFL weeks. */
export function playoffGames(
  bracket: BracketGame[],
  playoffWeekStart: number,
): { week: number; rosterIds: [number, number] }[] {
  const games: { week: number; rosterIds: [number, number] }[] = [];
  for (const g of bracket) {
    if (typeof g.t1 !== 'number' || typeof g.t2 !== 'number') continue;
    games.push({ week: playoffWeekStart + g.r - 1, rosterIds: [g.t1, g.t2] });
  }
  return games;
}

export function bracketRosterIds(bracket: BracketGame[]): Set<number> {
  const ids = new Set<number>();
  for (const g of bracket) {
    if (typeof g.t1 === 'number') ids.add(g.t1);
    if (typeof g.t2 === 'number') ids.add(g.t2);
  }
  return ids;
}
