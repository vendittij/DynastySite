import { describe, it, expect } from 'vitest';
import { boardModel, bucketLabel, BOARD_PALETTE } from '@/lib/draft-board';
import type { DraftPickView } from '@/lib/data';

/** Slot i (1-12) is original roster 100+i, owner "u<i>"; wins fall as the pick number rises. */
const wins = (slot: number) => [0, 3, 4, 4, 8, 7, 8, 9, 10, 9, 11, 11][slot - 1];
const round = (r: number, owners: Record<number, number> = {}): DraftPickView[] =>
  Array.from({ length: 12 }, (_, i) => {
    const slot = i + 1;
    const owner = owners[slot] ?? slot;
    return {
      pick: slot,
      round: r,
      originalRosterId: 100 + slot,
      originalName: `Team ${slot}`,
      originalOwner: `u${slot}`,
      ownerRosterId: 100 + owner,
      ownerName: `Team ${owner}`,
      ownerUser: `u${owner}`,
      ownerUserId: `id${owner}`,
      wins: wins(slot),
      losses: 14 - wins(slot),
      maxPf: 2000 + slot,
      locked: false,
    };
  });

describe('bucketLabel', () => {
  it('names the win bucket, capping the top one at 10', () => {
    expect([0, 2, 3, 5, 6, 8, 9, 10].map(bucketLabel)).toEqual(['0–2', '0–2', '3–5', '3–5', '6–8', '6–8', '9–10', '9–10']);
  });
});

describe('boardModel', () => {
  // Round 1: slot 6 (u6) was traded to u1; round 3: slot 1 (u1) was traded to u12.
  const board = [round(1, { 6: 1 }), round(2), round(3, { 1: 12 }), round(4)];
  const m = boardModel(board);

  it('builds 12 slot columns and 4 rows of 12 cards', () => {
    expect(m.slots).toHaveLength(12);
    expect(m.rows.map((r) => r.length)).toEqual([12, 12, 12, 12]);
    expect(m.rows[0][2].code).toBe('1.03');
    expect(m.rows[3][11].code).toBe('4.12');
  });

  it('marks picks 1-8 with their bucket and the rest "playoff"', () => {
    expect(m.slots[0].mark).toBe('bucket 0–2');
    expect(m.slots[7].mark).toBe('bucket 9–10'); // pick 8: bucket still decides it
    expect(m.slots[8].mark).toBe('playoff');
  });

  it('tags traded picks with the original owner and splits picks 1-6 from 7-12', () => {
    const traded = m.rows.flat().filter((p) => p.via);
    expect(traded.map((p) => [p.code, p.ownerUser, p.via])).toEqual([
      ['1.06', 'u1', 'u6'],
      ['3.01', 'u12', 'u1'],
    ]);
    expect(m.rows[0][5].group).toBe('lot');
    expect(m.rows[0][6].group).toBe('po');
  });

  it('lists each team its own picks in order, counting traded ones', () => {
    const u1 = m.managers.find((x) => x.name === 'u1')!;
    expect(u1.picks.map((p) => p.code)).toEqual(['1.01', '1.06', '2.01', '4.01']);
    expect(u1.count).toBe(4);
    expect(u1.userId).toBe('id1');
    expect(m.managers.reduce((n, x) => n + x.count, 0)).toBe(48);
  });

  it('sorts teams by pick count, then name', () => {
    // u12 holds 5; u1 and the untouched teams hold 4 (ties by name); u6 traded one away.
    expect(m.managers.map((x) => x.name).slice(0, 3)).toEqual(['u12', 'u1', 'u10']);
    expect(m.managers.at(-1)!.name).toBe('u6'); // traded away its round 1 pick
    expect(m.managers.at(-1)!.count).toBe(3);
  });

  it('gives every team its own color, kept when the slot order changes', () => {
    const colors = Object.values(m.colors);
    expect(new Set(colors).size).toBe(12);
    expect(colors.every((c) => BOARD_PALETTE.includes(c))).toBe(true);
    const shuffled = boardModel(board.map((r) => [...r].reverse()));
    expect(shuffled.colors).toEqual(m.colors);
  });
});
