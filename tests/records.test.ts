import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { recordBook, streaks } from '@/lib/records';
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
});
