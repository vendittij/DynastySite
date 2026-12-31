import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { draftOrder, winBucket, targetDraftSeason, type DraftOrderTeam } from '@/lib/draft-order';
import { playoffFinishes } from '@/lib/bracket';
import { combinePoints } from '@/lib/util';

const fx = (n: string) => JSON.parse(readFileSync(`tests/fixtures/${n}.json`, 'utf8'));

describe('winBucket', () => {
  it('buckets wins in threes', () => {
    expect([0, 1, 2].map(winBucket)).toEqual([0, 0, 0]);
    expect([3, 5].map(winBucket)).toEqual([1, 1]);
    expect([6, 8].map(winBucket)).toEqual([2, 2]);
    expect([9, 11].map(winBucket)).toEqual([3, 3]);
    expect([12, 14].map(winBucket)).toEqual([4, 4]);
  });
});

describe('draftOrder', () => {
  it('reproduces the actual 2026 rookie draft order from 2025 results', () => {
    const rosters = fx('rosters_2025');
    const finishes = playoffFinishes(fx('bracket_2025'));
    const teams: DraftOrderTeam[] = rosters.map((r: any) => ({
      rosterId: r.roster_id,
      wins: r.settings.wins,
      maxPf: combinePoints(r.settings.ppts, r.settings.ppts_decimal),
      playoffFinish: finishes[r.roster_id] ?? null,
    }));
    const order = draftOrder(teams);

    const draft = fx('draft_2026'); // draft_order: user_id -> slot
    const rosterToUser = new Map(rosters.map((r: any) => [r.roster_id, r.owner_id]));
    const slotToUser = new Map(
      Object.entries(draft.draft_order).map(([uid, slot]) => [slot as number, uid]),
    );
    order.forEach((team, i) => {
      expect(rosterToUser.get(team.rosterId)).toBe(slotToUser.get(i + 1));
    });
  });

  it('orders within a bucket by lower maxPF, then fewer wins', () => {
    const t = (rosterId: number, wins: number, maxPf: number): DraftOrderTeam => ({
      rosterId, wins, maxPf, playoffFinish: null,
    });
    const teams = [
      t(1, 2, 1900), t(2, 1, 1800), t(3, 4, 2000), t(4, 5, 1500), t(5, 3, 1500),
      t(6, 7, 2100),
      { rosterId: 7, wins: 8, maxPf: 2200, playoffFinish: 5 },
      { rosterId: 8, wins: 9, maxPf: 2100, playoffFinish: 6 },
      { rosterId: 9, wins: 9, maxPf: 2400, playoffFinish: 4 },
      { rosterId: 10, wins: 10, maxPf: 2500, playoffFinish: 3 },
      { rosterId: 11, wins: 11, maxPf: 2600, playoffFinish: 2 },
      { rosterId: 12, wins: 12, maxPf: 2700, playoffFinish: 1 },
    ];
    const ids = draftOrder(teams).map((x) => x.rosterId);
    // Bucket 0: r2 (1800) before r1 (1900). Bucket 1: maxPf tie 1500 -> r5 (3 wins)
    // before r4 (5 wins), then r3 (2000). Bucket 2: r6. Quarterfinal losers by the same
    // rule: r7 (bucket 2) before r8 (bucket 3), though r8 finished lower. Then 4th, 3rd,
    // runner-up, champion.
    expect(ids).toEqual([2, 1, 5, 4, 3, 6, 7, 8, 9, 10, 11, 12]);
  });
});

describe('draftOrder picks 7-8 (quarterfinal losers)', () => {
  const t = (rosterId: number, wins: number, maxPf: number, playoffFinish: number | null): DraftOrderTeam => ({
    rosterId, wins, maxPf, playoffFinish,
  });
  // Six non-playoff teams (ids 1-6, buckets 0,0,1,1,2,3), then finishes 4..1 as ids 9..12.
  const field = (qf5: DraftOrderTeam, qf6: DraftOrderTeam) => [
    t(1, 0, 1500, null), t(2, 2, 1600, null), t(3, 4, 1700, null),
    t(4, 5, 1800, null), t(5, 7, 1900, null), t(6, 10, 2000, null),
    qf5, qf6,
    t(9, 10, 2400, 4), t(10, 10, 2500, 3), t(11, 11, 2600, 2), t(12, 12, 2700, 1),
  ];

  it('puts the lower win bucket first, whatever the finish', () => {
    const ids = draftOrder(field(t(7, 6, 2300, 5), t(8, 9, 2100, 6))).map((x) => x.rosterId);
    expect(ids.slice(6, 8)).toEqual([7, 8]);
  });

  it('breaks a bucket tie by lower maxPF, whatever the finish', () => {
    const ids = draftOrder(field(t(7, 6, 2100, 5), t(8, 7, 2300, 6))).map((x) => x.rosterId);
    expect(ids.slice(6, 8)).toEqual([7, 8]);
  });

  it('never lets a quarterfinal loser pick ahead of a non-playoff team', () => {
    // r6 is non-playoff in bucket 3; the quarterfinal losers are in a lower bucket.
    const ids = draftOrder(field(t(7, 6, 2300, 5), t(8, 7, 2100, 6))).map((x) => x.rosterId);
    expect(ids.slice(0, 6)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(ids.slice(8)).toEqual([9, 10, 11, 12]);
  });
});

describe('targetDraftSeason', () => {
  it('advances to next class once the current rookie draft completes', () => {
    expect(targetDraftSeason('2026', 'complete')).toBe('2027');
    expect(targetDraftSeason('2027', 'pre_draft')).toBe('2027');
  });
  it('throws on a non-numeric season instead of returning "NaN"', () => {
    expect(() => targetDraftSeason('', 'complete')).toThrow(/bad season/);
  });
});

describe('draftOrder guards', () => {
  const t = (rosterId: number, playoffFinish: number | null): DraftOrderTeam => ({
    rosterId, wins: rosterId, maxPf: 2000 + rosterId, playoffFinish,
  });

  it('throws on a partial finishes map instead of misclassifying teams', () => {
    const teams = Array.from({ length: 12 }, (_, i) =>
      t(i + 1, i === 11 ? 1 : i === 10 ? 2 : null), // only champ + runner-up known
    );
    expect(() => draftOrder(teams)).toThrow(/partition/);
  });

  it('throws when a team would be silently dropped by an out-of-range finish', () => {
    const finishes: (number | null)[] = [null, null, null, null, null, null, 5, 6, 4, 3, 2, 7];
    const teams = finishes.map((f, i) => t(i + 1, f));
    expect(() => draftOrder(teams)).toThrow(/partition/);
  });

  it('throws when not given exactly 12 teams', () => {
    expect(() => draftOrder([t(1, null)])).toThrow(/expected 12 teams/);
  });
});
