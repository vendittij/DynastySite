import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { playoffFinishes, playoffGames, bracketRosterIds } from '@/lib/bracket';

const bracket2025 = JSON.parse(readFileSync('tests/fixtures/bracket_2025.json', 'utf8'));

describe('playoffFinishes', () => {
  it('derives 2025 finishes from placement games', () => {
    // Known 2025 results: champ roster 12, runner-up 2, 3rd 1, 4th 9, 5th 3, 6th 7
    expect(playoffFinishes(bracket2025)).toEqual({ 12: 1, 2: 2, 1: 3, 9: 4, 3: 5, 7: 6 });
  });
  it('returns partial results for an in-progress bracket', () => {
    const partial = bracket2025.map((g: any) => (g.p ? { ...g, w: null, l: null } : g));
    expect(playoffFinishes(partial)).toEqual({});
  });
});

describe('playoffGames', () => {
  it('maps rounds to weeks and lists real pairings only', () => {
    const games = playoffGames(bracket2025, 15);
    // 2025: 2 QF (wk15) + 2 SF + 5th place (wk16) + final + 3rd place (wk17)
    expect(games.filter((g) => g.week === 15)).toHaveLength(2);
    expect(games.filter((g) => g.week === 16)).toHaveLength(3);
    expect(games.filter((g) => g.week === 17)).toHaveLength(2);
    for (const g of games) {
      expect(typeof g.rosterIds[0]).toBe('number');
      expect(typeof g.rosterIds[1]).toBe('number');
    }
  });
});

describe('bracketRosterIds', () => {
  it('lists the 6 playoff rosters', () => {
    expect(bracketRosterIds(bracket2025)).toEqual(new Set([1, 2, 3, 7, 9, 12]));
  });
});
