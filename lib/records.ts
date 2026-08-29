import { round2 } from '@/lib/util';
import type { GameResult } from '@/lib/history';

export interface MarginGame extends GameResult {
  margin: number;
}

const top = <T>(items: T[], score: (x: T) => number, dir: 'asc' | 'desc', n = 5): T[] =>
  [...items].sort((a, b) => (dir === 'desc' ? score(b) - score(a) : score(a) - score(b))).slice(0, n);

export function recordBook(games: GameResult[]) {
  const wins = games
    .filter((g) => g.points > g.oppPoints)
    .map((g) => ({ ...g, margin: round2(g.points - g.oppPoints) }));
  return {
    highWeek: top(games, (g) => g.points, 'desc'),
    lowWeek: top(games.filter((g) => !g.playoff), (g) => g.points, 'asc'),
    blowouts: top(wins, (g) => g.margin, 'desc'),
    closest: top(wins.filter((g) => g.margin > 0), (g) => g.margin, 'asc'),
    playoffHigh: top(games.filter((g) => g.playoff), (g) => g.points, 'desc'),
  };
}

export interface Streak {
  userId: string;
  name: string;
  length: number;
  from: { season: string; week: number };
  to: { season: string; week: number };
}

/** Longest win/loss streaks over regular-season games in chronological order. */
export function streaks(games: GameResult[]): { win: Streak[]; loss: Streak[] } {
  const regular = games
    .filter((g) => !g.playoff)
    .sort((a, b) => a.season.localeCompare(b.season) || a.week - b.week);
  const byUser = new Map<string, GameResult[]>();
  for (const g of regular) byUser.set(g.userId, [...(byUser.get(g.userId) ?? []), g]);

  const best = (want: (g: GameResult) => boolean): Streak[] => {
    const out: Streak[] = [];
    for (const [userId, list] of byUser) {
      let cur: GameResult[] = [];
      let bestRun: GameResult[] = [];
      for (const g of list) {
        if (want(g)) {
          cur.push(g);
          if (cur.length > bestRun.length) bestRun = [...cur];
        } else if (g.points !== g.oppPoints) {
          cur = [];
        }
      }
      if (bestRun.length) {
        out.push({
          userId,
          name: bestRun[0].name,
          length: bestRun.length,
          from: { season: bestRun[0].season, week: bestRun[0].week },
          to: { season: bestRun.at(-1)!.season, week: bestRun.at(-1)!.week },
        });
      }
    }
    return out.sort((a, b) => b.length - a.length).slice(0, 5);
  };

  return {
    win: best((g) => g.points > g.oppPoints),
    loss: best((g) => g.points < g.oppPoints),
  };
}
