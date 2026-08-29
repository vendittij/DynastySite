import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { scoreStats } from '@/lib/scoring';

const league = JSON.parse(readFileSync('tests/fixtures/leagues.json', 'utf8'))[0]; // 2026

describe('scoreStats', () => {
  it('applies weights for known stats and ignores unknown ones', () => {
    const scoring = { rec: 0.25, rec_yd: 0.1, rec_td: 6, bonus_rec_te: 0.5 };
    const stats = { rec: 4, rec_yd: 50, rec_td: 1, bonus_rec_te: 4, adp_dd_ppr: 138 };
    // 4*0.25 + 50*0.1 + 6 + 4*0.5 = 1 + 5 + 6 + 2 = 14 (adp ignored: not in scoring)
    expect(scoreStats(stats, scoring)).toBe(14);
  });

  it('works with the real league scoring settings', () => {
    // 250 pass yds, 2 pass TD, 1 INT with league settings:
    // 250*0.04 + 2*4 + 1*(-2) = 10 + 8 - 2 = 16
    const stats = { pass_yd: 250, pass_td: 2, pass_int: 1 };
    expect(scoreStats(stats, league.scoring_settings)).toBe(16);
  });

  it('returns 0 for empty stats', () => {
    expect(scoreStats({}, league.scoring_settings)).toBe(0);
  });
});
