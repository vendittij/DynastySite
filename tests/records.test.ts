import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { recordBook, streaks, seasonRecords, teamSeasons } from '@/lib/records';
import { allGames, type SeasonInput } from '@/lib/history';

const fx = (n: string) => JSON.parse(readFileSync(`tests/fixtures/${n}.json`, 'utf8'));
const leagues = fx('leagues');

const seasons: SeasonInput[] = ['2022', '2023', '2024', '2025'].map((season) => ({
  season,
  users: fx(`users_${season}`),
  rosters: fx(`rosters_${season}`),
  matchupsByWeek: fx(`matchups_${season}`),
  bracket: fx(`bracket_${season}`),
  playoffWeekStart: leagues.find((l: any) => l.season === season).settings.playoff_week_start,
  throughWeek: 18,
}));

const games = allGames(seasons);

describe('recordBook', () => {
  const book = recordBook(games);

  it('produces sorted top-5 lists', () => {
    expect(book.highWeek).toHaveLength(5);
    expect(book.highWeek[0].points).toBeGreaterThanOrEqual(book.highWeek[4].points);
    expect(book.lowWeek[0].points).toBeLessThanOrEqual(book.lowWeek[4].points);
    expect(book.blowouts[0].margin).toBeGreaterThanOrEqual(book.blowouts[4].margin);
    expect(book.closest[0].margin).toBeLessThanOrEqual(book.closest[4].margin);
  });

  it('high week beats every playoff high', () => {
    expect(book.highWeek[0].points).toBeGreaterThanOrEqual(book.playoffHigh[0].points);
  });

  it('margins are positive and closest games are tight', () => {
    expect(book.closest[0].margin).toBeGreaterThan(0);
    expect(book.closest[0].margin).toBeLessThan(10);
  });
});

describe('streaks', () => {
  it('finds a longest win and loss streak of at least 3 games', () => {
    const s = streaks(games);
    expect(s.win[0].length).toBeGreaterThanOrEqual(3);
    expect(s.loss[0].length).toBeGreaterThanOrEqual(3);
    expect(s.win[0].userId).toBeTruthy();
  });

  it('continues across seasons and skips ties without breaking the run', () => {
    const g = (season: string, week: number, points: number, oppPoints: number) => ({
      season, week, rosterId: 1, userId: 'u1', name: 'Team', points,
      oppRosterId: 2, oppUserId: 'u2', oppName: 'Opp', oppPoints, playoff: false,
    });
    const synthetic = [
      g('2024', 13, 100, 90), // win
      g('2024', 14, 100, 100), // tie: no-op
      g('2025', 1, 100, 80), // win, across the season boundary
      g('2025', 2, 100, 120), // loss breaks it
      g('2025', 3, 100, 90), // win
    ];
    const s = streaks(synthetic);
    expect(s.win[0]).toMatchObject({
      userId: 'u1', length: 2,
      from: { season: '2024', week: 13 }, to: { season: '2025', week: 1 },
    });
  });
});

describe('recordBook zero-point guard', () => {
  it('excludes forfeit (0-point) weeks from lowWeek', () => {
    const zero = { ...games[0], points: 0, playoff: false };
    const book = recordBook([...games, zero]);
    expect(book.lowWeek.every((g) => g.points > 0)).toBe(true);
  });
});

describe('seasonRecords', () => {
  it('covers only completed seasons, one row per team', () => {
    expect(teamSeasons(seasons)).toHaveLength(48); // 4 completed seasons x 12 teams
  });
  it('produces sorted, sane top-5 lists with current names', () => {
    const sr = seasonRecords(seasons);
    expect(sr.bestSeasons).toHaveLength(5);
    expect(sr.bestSeasons[0].wins).toBeGreaterThan(sr.worstSeasons[0].wins);
    expect(sr.mostPoints).toHaveLength(10);
    expect(sr.mostPoints[0].pf).toBeGreaterThanOrEqual(sr.mostPoints[9].pf);
    expect(sr.bestSeasons[0].name.length).toBeGreaterThan(0);
  });
});
