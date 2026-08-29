import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { scoreProjections, teamOptimal, pairings, projectSeason } from '@/lib/projections';

const fx = (n: string) => JSON.parse(readFileSync(`tests/fixtures/${n}.json`, 'utf8'));
const league2026 = fx('leagues')[0];

describe('scoreProjections', () => {
  it('scores real week-1 projections with league scoring', () => {
    const map = scoreProjections(fx('projections_2026_wk1'), league2026.scoring_settings);
    expect(map.size).toBeGreaterThan(100);
    const values = [...map.values()];
    expect(Math.max(...values)).toBeGreaterThan(10); // some starter projects into double digits
    expect(Math.min(...values)).toBeGreaterThanOrEqual(-5);
  });
});

describe('teamOptimal', () => {
  it('produces a plausible projected optimal for a real roster', () => {
    const map = scoreProjections(fx('projections_2026_wk1'), league2026.scoring_settings);
    const roster = fx('rosters_2026')[0];
    const total = teamOptimal(roster.players, map, league2026.roster_positions);
    expect(total).toBeGreaterThan(60); // 12 starters incl. 2 QBs in a superflex league
    expect(total).toBeLessThan(300);
  });
});

describe('pairings', () => {
  it('pairs rosters by matchup_id', () => {
    const pairs = pairings([
      { roster_id: 1, matchup_id: 2 },
      { roster_id: 6, matchup_id: 1 },
      { roster_id: 8, matchup_id: 2 },
      { roster_id: 11, matchup_id: 1 },
    ]);
    expect(pairs).toContainEqual([1, 8]);
    expect(pairs).toContainEqual([6, 11]);
    expect(pairs).toHaveLength(2);
  });
  it('ignores unmatched or null matchup ids', () => {
    expect(pairings([{ roster_id: 1, matchup_id: null }, { roster_id: 2, matchup_id: 3 }])).toEqual([]);
  });
});

describe('projectSeason', () => {
  it('blends base results with projected weeks', () => {
    const base = [
      { rosterId: 1, wins: 2, losses: 1, pf: 300, maxPf: 330 },
      { rosterId: 2, wins: 1, losses: 2, pf: 280, maxPf: 310 },
    ];
    const out = projectSeason(base, [
      { pairs: [[1, 2]], optimal: { 1: 100, 2: 110 } },
      { pairs: [[1, 2]], optimal: { 1: 120, 2: 90 } },
    ]);
    const t1 = out.find((t) => t.rosterId === 1)!;
    const t2 = out.find((t) => t.rosterId === 2)!;
    expect(t1).toEqual({ rosterId: 1, wins: 3, losses: 2, pf: 520, maxPf: 550 });
    expect(t2).toEqual({ rosterId: 2, wins: 2, losses: 3, pf: 480, maxPf: 510 });
  });
});
