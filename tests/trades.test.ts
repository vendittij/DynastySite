import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { normalizeTrades, filterTrades, sideSummary, pickKey, tradeLeaderboard, type SeasonTrades } from '@/lib/trades';
import { playerInfo } from '@/lib/players';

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

  it('flags trades made before NFL kickoff as offseason', () => {
    // Transaction 1232159530574430209 was created May 2025 but Sleeper marks it week 1.
    const mayTrade = trades.find((t) => t.id === '1232159530574430209')!;
    expect(mayTrade.week).toBe(1);
    expect(mayTrade.offseason).toBe(true);
    // Anything from week 2 onward is by definition in-season.
    for (const t of trades.filter((x) => x.week >= 2)) {
      expect(t.offseason, `trade ${t.id} (${t.season} wk ${t.week})`).toBe(false);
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

describe('sideSummary', () => {
  it('says what a pure-FAAB-sender gave instead of rendering as empty', () => {
    const s2025 = seasons.find((s) => s.season === '2025')!;
    // Cash-for-player: roster 5 receives player 9494, roster 1 receives only $250 FAAB
    // going the other way would leave roster 5's side empty without faabSent tracking.
    const cashOnly: SeasonTrades = {
      ...s2025,
      transactions: [{
        transaction_id: 'cash-for-player',
        type: 'trade',
        status: 'complete',
        roster_ids: [1, 5],
        adds: { '9494': 1 },
        drops: null,
        draft_picks: [],
        waiver_budget: [{ sender: 1, receiver: 5, amount: 250 }],
        created: 1,
        leg: 1,
      }],
    };
    const [trade] = normalizeTrades([cashOnly]);
    const playerSide = trade.sides.find((s) => s.rosterId === 1)!;
    const cashSide = trade.sides.find((s) => s.rosterId === 5)!;
    expect(sideSummary(cashSide)).toBe('$250 FAAB');
    expect(playerSide.players).toHaveLength(1);
    expect(playerSide.faabSent).toBe(250);
    // A side with no received assets but FAAB sent reports the send:
    const pureSender = { ...playerSide, players: [], picks: [], faab: 0 };
    expect(sideSummary(pureSender)).toBe('nothing (sent $250 FAAB)');
  });

  it('labels a reacquired own pick instead of "via self"', () => {
    const side = {
      rosterId: 8, userId: 'u', name: 'Team', players: [], faab: 0, faabSent: 0,
      picks: [{ season: '2025', round: 2, originalRosterId: 8, originalName: 'Team' }],
    };
    expect(sideSummary(side)).toBe('2025 R2 (own pick back)');
  });

  it('names the drafted player once the pick’s draft has completed', () => {
    // The 2027 R2 (originally roster 5) trade from the fixtures: with a
    // selections map, the pick carries the drafted player; without, it doesn't.
    const s2025 = seasons.find((s) => s.season === '2025')!;
    const source = {
      ...s2025,
      transactions: s2025.transactions.filter(
        (t: { transaction_id: string }) => t.transaction_id === '1232159530574430209',
      ),
    };
    const selections = new Map([[pickKey('2027', 2, 5), '4881']]);
    const [t] = normalizeTrades([source], selections);
    const receiver = t.sides.find((s) => s.rosterId === 1)!;
    const pick = receiver.picks.find((p) => p.season === '2027' && p.round === 2)!;
    expect(pick.selectedId).toBe('4881');
    expect(sideSummary(receiver)).toContain(`(${playerInfo('4881').n})`);

    const [bare] = normalizeTrades([source]);
    const barePick = bare.sides.find((s) => s.rosterId === 1)!
      .picks.find((p) => p.season === '2027' && p.round === 2)!;
    expect(barePick.selectedId).toBeUndefined();
  });
});

describe('tradeLeaderboard', () => {
  const trades = normalizeTrades(seasons);
  const owners = [...new Map(
    trades.flatMap((t) => t.sides).map((s) => [s.userId, { userId: s.userId, name: s.name }]),
  ).values()];

  it('counts each trade once per owner, so totals match the trade sides', () => {
    const rows = tradeLeaderboard(trades, owners, '2026');
    const sideTotal = trades.reduce((n, t) => n + t.sides.length, 0);
    expect(rows.reduce((n, r) => n + r.allTime, 0)).toBe(sideTotal);
  });

  it('keeps the current season as a subset of all-time, and sorts by all-time', () => {
    const rows = tradeLeaderboard(trades, owners, '2026');
    for (const r of rows) expect(r.season).toBeLessThanOrEqual(r.allTime);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i - 1].allTime).toBeGreaterThanOrEqual(rows[i].allTime);
    }
  });

  it('lists owners with no trades at zero rather than dropping them', () => {
    const ghost = { userId: 'nobody', name: 'Ghost' };
    const rows = tradeLeaderboard(trades, [...owners, ghost], '2026');
    expect(rows.find((r) => r.userId === 'nobody')).toEqual({
      userId: 'nobody', name: 'Ghost', season: 0, allTime: 0,
    });
  });
});
