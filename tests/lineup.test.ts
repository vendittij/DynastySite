import { describe, it, expect, vi } from 'vitest';
import { optimalLineup, type LineupPlayer } from '@/lib/lineup';

const P = (playerId: string, position: string, points: number): LineupPlayer => ({
  playerId, position, points,
});

const LEAGUE_SLOTS = [
  'QB', 'RB', 'RB', 'WR', 'WR', 'TE',
  'FLEX', 'FLEX', 'FLEX', 'FLEX', 'SUPER_FLEX', 'DEF',
  'BN', 'BN', 'BN',
];

describe('optimalLineup', () => {
  it('puts a second QB in the superflex when better than remaining skill players', () => {
    const players = [
      P('qb1', 'QB', 25), P('qb2', 'QB', 20),
      P('rb1', 'RB', 15), P('rb2', 'RB', 14), P('rb3', 'RB', 8),
      P('wr1', 'WR', 13), P('wr2', 'WR', 12), P('wr3', 'WR', 11),
      P('wr4', 'WR', 10), P('wr5', 'WR', 9),
      P('te1', 'TE', 7), P('te2', 'TE', 5),
      P('def', 'DEF', 6),
    ];
    const { total, starters } = optimalLineup(players, LEAGUE_SLOTS);
    // QB 25 + RB 15+14 + WR 13+12 + TE 7 + FLEX 11+10+9+8 + SF qb2 20 + DEF 6 = 150
    expect(total).toBe(150);
    expect(starters.map((s) => s.playerId)).toContain('qb2');
  });

  it('puts a skill player in the superflex when no second QB is worth it', () => {
    const players = [
      P('qb1', 'QB', 25), P('qb2', 'QB', 2),
      P('rb1', 'RB', 15), P('rb2', 'RB', 14), P('rb3', 'RB', 8), P('rb4', 'RB', 6),
      P('wr1', 'WR', 13), P('wr2', 'WR', 12), P('wr3', 'WR', 11),
      P('wr4', 'WR', 10), P('wr5', 'WR', 9),
      P('te1', 'TE', 7),
      P('def', 'DEF', 3),
    ];
    const { total, starters } = optimalLineup(players, LEAGUE_SLOTS);
    // QB 25 + 15+14 + 13+12 + 7 + FLEX 11,10,9,8 + SF rb4 6 + DEF 3 = 133
    expect(total).toBe(133);
    expect(starters.map((s) => s.playerId)).toContain('rb4');
    expect(starters.map((s) => s.playerId)).not.toContain('qb2');
  });

  it('handles short rosters without crashing', () => {
    const { total } = optimalLineup([P('qb1', 'QB', 10)], LEAGUE_SLOTS);
    expect(total).toBe(10);
  });

  it('warns and ignores unrecognized slots instead of miscounting', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { total } = optimalLineup([P('qb1', 'QB', 10)], ['QB', 'IDP']);
    expect(total).toBe(10);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
