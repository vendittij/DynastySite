import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { normalizeTrades, filterTrades, type SeasonTrades } from '@/lib/trades';

const fx = (n: string) => JSON.parse(readFileSync(`tests/fixtures/${n}.json`, 'utf8'));

const seasons: SeasonTrades[] = ['2022', '2023', '2024', '2025', '2026'].map((season) => ({
  season,
  transactions: fx(`trades_${season}`),
  rosters: fx(`rosters_${season}`),
  users: fx(`users_${season}`),
}));

describe('normalizeTrades', () => {
  const trades = normalizeTrades(seasons);

  it('finds trades across all seasons, newest first', () => {
    expect(trades.length).toBeGreaterThan(10);
    for (let i = 1; i < trades.length; i++) {
      expect(trades[i - 1].date).toBeGreaterThanOrEqual(trades[i].date);
    }
  });

  it('every asset lands on exactly one side with a named owner', () => {
    for (const t of trades) {
      expect(t.sides.length).toBeGreaterThanOrEqual(2);
      const assets = t.sides.reduce(
        (n, s) => n + s.players.length + s.picks.length + (s.faab ? 1 : 0), 0,
      );
      expect(assets).toBeGreaterThan(0);
      for (const s of t.sides) expect(s.name.length).toBeGreaterThan(0);
    }
  });

  it('resolves pick origins: a 2027 2nd traded in 2025 wk1 from roster 5 to roster 1', () => {
    const t = trades.find((x) => x.id === '1232159530574430209')!;
    const receiver = t.sides.find((s) => s.rosterId === 1)!;
    expect(receiver.picks).toContainEqual(
      expect.objectContaining({ season: '2027', round: 2, originalRosterId: 5 }),
    );
  });
});

describe('filterTrades', () => {
  const trades = normalizeTrades(seasons);

  it('filters by season and by user', () => {
    const s2025 = filterTrades(trades, { season: '2025' });
    expect(s2025.every((t) => t.season === '2025')).toBe(true);
    const someUser = trades[0].sides[0].userId;
    const byUser = filterTrades(trades, { userId: someUser });
    expect(byUser.length).toBeGreaterThan(0);
    expect(byUser.every((t) => t.sides.some((s) => s.userId === someUser))).toBe(true);
  });
});
