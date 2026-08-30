import { describe, expect, it } from 'vitest';
import { draftRecords } from '@/lib/draft-history';
import type { SleeperDraft, SleeperDraftPick, SleeperRoster, SleeperUser } from '@/lib/sleeper/types';

const users: SleeperUser[] = [
  { user_id: 'uA', display_name: 'alice', avatar: null },
  { user_id: 'uB', display_name: 'bob', avatar: null },
];
const roster = (roster_id: number, owner_id: string): SleeperRoster => ({
  roster_id, owner_id, players: null, starters: null, taxi: null, reserve: null,
  settings: { wins: 0, losses: 0, ties: 0, fpts: 0 },
});
const rosters = [roster(1, 'uA'), roster(2, 'uB')];

const draft = (slots: Record<string, number>, over: Partial<SleeperDraft> = {}): SleeperDraft => ({
  draft_id: 'd1', status: 'complete', season: '2025', type: 'linear',
  draft_order: null, slot_to_roster_id: slots, ...over,
});
const pick = (over: Partial<SleeperDraftPick>): SleeperDraftPick => ({
  round: 1, draft_slot: 1, pick_no: 1, roster_id: 1, picked_by: 'uA', player_id: 'p1', ...over,
});

describe('draftRecords', () => {
  it('attributes a pick to the drafting roster owner, not the slot owner', () => {
    // Slot 1 originally belongs to roster 2 (bob), but roster 1 (alice) drafted there.
    const recs = draftRecords(draft({ '1': 2, '2': 1 }), [pick({ roster_id: 1 })], rosters, users);
    expect(recs).toEqual([{
      season: '2025', round: 1, pickInRound: 1, overall: 1, playerId: 'p1',
      userId: 'uA', username: 'alice', viaUserId: 'uB', viaUsername: 'bob',
    }]);
  });

  it('leaves via null for a pick made from the team’s own slot', () => {
    const recs = draftRecords(draft({ '1': 1, '2': 2 }), [pick({})], rosters, users);
    expect(recs[0].viaUserId).toBeNull();
    expect(recs[0].viaUsername).toBeNull();
  });

  it('derives pick-in-round from pick_no, so snake even rounds stay correct', () => {
    // 2-team snake: round 2 opens at overall pick 3, made at draft_slot 2.
    const recs = draftRecords(
      draft({ '1': 1, '2': 2 }, { type: 'snake' }),
      [pick({ round: 2, pick_no: 3, draft_slot: 2, roster_id: 2, picked_by: 'uB' })],
      rosters, users,
    );
    expect(recs[0].pickInRound).toBe(1);
    expect(recs[0].userId).toBe('uB');
  });

  it('skips picks with no player selected', () => {
    const recs = draftRecords(draft({ '1': 1 }), [pick({ player_id: '' })], rosters, users);
    expect(recs).toEqual([]);
  });
});
