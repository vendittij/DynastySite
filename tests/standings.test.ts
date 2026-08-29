import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildStandings, playoffSeeds } from '@/lib/standings';

const rosters = JSON.parse(readFileSync('tests/fixtures/rosters_2025.json', 'utf8'));
const users = JSON.parse(readFileSync('tests/fixtures/users_2025.json', 'utf8'));
const bracket = JSON.parse(readFileSync('tests/fixtures/bracket_2025.json', 'utf8'));

describe('buildStandings', () => {
  it('sorts by wins then points-for and combines decimal fields', () => {
    const s = buildStandings(rosters, users);
    expect(s).toHaveLength(12);
    for (let i = 1; i < s.length; i++) {
      const prev = s[i - 1];
      const cur = s[i];
      expect(prev.wins > cur.wins || (prev.wins === cur.wins && prev.pf >= cur.pf)).toBe(true);
    }
    // roster 1 in 2025: ppts 2490 + 47/100
    const r1 = s.find((t) => t.rosterId === 1)!;
    expect(r1.maxPf).toBe(2490.47);
    expect(r1.name.length).toBeGreaterThan(0);
  });
});

describe('playoffSeeds', () => {
  it('reproduces the six 2025 bracket participants with bye teams as top-2 seeds', () => {
    const seeds = playoffSeeds(buildStandings(rosters, users), 6);
    expect(seeds).toHaveLength(6);
    // Bracket round 1 has rosters 9,3,7,1; rosters 2 and 12 had byes (seeds 1-2)
    const bracketTeams = new Set(
      bracket.flatMap((g: any) => [g.t1, g.t2]).filter((t: any) => typeof t === 'number'),
    );
    expect(new Set(seeds.map((t) => t.rosterId))).toEqual(bracketTeams);
    expect(seeds.slice(0, 2).map((t) => t.rosterId).sort((a, b) => a - b)).toEqual([2, 12]);
  });

  it('fails safe when playoff spots are fewer than division winners', () => {
    const seeds = playoffSeeds(buildStandings(rosters, users), 2);
    expect(seeds).toHaveLength(2);
  });
});
