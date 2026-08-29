import { describe, it, expect } from 'vitest';
import { completedThroughWeek } from '@/lib/data';

describe('completedThroughWeek', () => {
  const state = (season_type: string, week: number, league_season = '2026') =>
    ({ season_type, week, season: league_season, league_season }) as any;

  it('past seasons are fully complete', () => {
    expect(completedThroughWeek('2025', state('regular', 5))).toBe(18);
  });
  it('current season counts only finished weeks', () => {
    expect(completedThroughWeek('2026', state('regular', 5))).toBe(4);
  });
  it('preseason and offseason have no completed weeks', () => {
    expect(completedThroughWeek('2026', state('pre', 3))).toBe(0);
    expect(completedThroughWeek('2026', state('off', 0))).toBe(0);
  });
  it('postseason means the whole season is complete', () => {
    expect(completedThroughWeek('2026', state('post', 22))).toBe(18);
  });
});
