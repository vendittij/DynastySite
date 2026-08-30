import type { SleeperDraft, SleeperDraftPick, SleeperRoster, SleeperUser } from '@/lib/sleeper/types';

/** One selection a franchise actually made, across any draft in the chain. */
export interface DraftedPickRecord {
  season: string;
  round: number;
  /** Position within the round (1-based), derived from pick_no so snake rounds stay right. */
  pickInRound: number;
  overall: number;
  playerId: string;
  /** Owner who made the pick (the drafting roster's owner that season). */
  userId: string;
  /** That season's username — re-map by userId for current-name UI. */
  username: string;
  /** Original slot owner when the pick was acquired in a trade; null for own picks. */
  viaUserId: string | null;
  viaUsername: string | null;
}

/**
 * Records for one completed draft. A pick's roster_id follows the trade to the
 * DRAFTING team; the slot's original owner is slot_to_roster_id[draft_slot]
 * (detail-only field — the drafts list omits it).
 */
export function draftRecords(
  draft: SleeperDraft,
  picks: SleeperDraftPick[],
  rosters: SleeperRoster[],
  users: SleeperUser[],
): DraftedPickRecord[] {
  const ownerOf = new Map(rosters.map((r) => [r.roster_id, r.owner_id]));
  const nameOf = new Map(users.map((u) => [u.user_id, u.display_name]));
  const teams = Object.keys(draft.slot_to_roster_id ?? {}).length
    || Math.max(1, ...picks.map((p) => p.draft_slot));
  const out: DraftedPickRecord[] = [];
  for (const p of picks) {
    if (!p.player_id) continue;
    const userId = ownerOf.get(p.roster_id) ?? p.picked_by;
    if (!userId) continue; // orphaned roster — nothing to attribute the pick to
    const originalRoster = draft.slot_to_roster_id?.[String(p.draft_slot)] ?? p.roster_id;
    const viaUserId = originalRoster !== p.roster_id
      ? ownerOf.get(originalRoster) ?? null
      : null;
    out.push({
      season: draft.season,
      round: p.round,
      pickInRound: p.pick_no - (p.round - 1) * teams,
      overall: p.pick_no,
      playerId: p.player_id,
      userId,
      username: nameOf.get(userId) ?? userId,
      viaUserId,
      viaUsername: viaUserId ? nameOf.get(viaUserId) ?? viaUserId : null,
    });
  }
  return out;
}
