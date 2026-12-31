import type { DraftPickView } from '@/lib/data';
import { winBucket } from '@/lib/draft-order';

/** One color per team, assigned by roster id so a team keeps its color as the order moves. */
export const BOARD_PALETTE = [
  '#ff5d73', '#ffa927', '#f2d84b', '#8be04e', '#3fe0b5', '#4cc4f4',
  '#6f8cff', '#b48cff', '#e57bff', '#ff9ec7', '#c4a484', '#aab4c4',
];

/** "0–2", "3–5", "6–8", "9–10": the win bucket a record falls in. */
export const bucketLabel = (wins: number): string =>
  `${winBucket(wins) * 3}–${Math.min(winBucket(wins) * 3 + 2, 10)}`;

export interface BoardSlot {
  rosterId: number;
  team: string;
  /** Sleeper username of the slot's original owner. */
  owner: string;
  record: string;
  /** "bucket 3–5" for picks 1-8 (decided by bucket), "playoff" after. */
  mark: string;
}

export interface BoardPick {
  /** "1.03" */
  code: string;
  round: number;
  slot: number;
  /** 'lot' = picks 1-6 (non-playoff teams), 'po' = picks 7-12. */
  group: 'lot' | 'po';
  ownerRosterId: number;
  ownerUser: string;
  originalRosterId: number;
  /** Original owner's username when the pick was traded, else null. */
  via: string | null;
}

export interface BoardManager {
  rosterId: number;
  userId: string | null;
  name: string;
  count: number;
  picks: BoardPick[];
}

export interface BoardModel {
  slots: BoardSlot[];
  rows: BoardPick[][];
  /** Most picks first, then by name. */
  managers: BoardManager[];
  colors: Record<number, string>;
}

export function boardModel(board: DraftPickView[][]): BoardModel {
  const first = board[0] ?? [];
  const slots: BoardSlot[] = first.map((p) => ({
    rosterId: p.originalRosterId,
    team: p.originalName,
    owner: p.originalOwner,
    record: `${p.wins}-${p.losses}`,
    mark: p.pick <= 8 ? `bucket ${bucketLabel(p.wins)}` : 'playoff',
  }));

  const rows: BoardPick[][] = board.map((round, r) =>
    round.map((p) => {
      const traded = p.ownerRosterId !== p.originalRosterId;
      return {
        code: `${p.round ?? r + 1}.${String(p.pick).padStart(2, '0')}`,
        round: p.round ?? r + 1,
        slot: p.pick,
        group: p.pick <= 6 ? 'lot' : 'po',
        ownerRosterId: p.ownerRosterId,
        ownerUser: p.ownerUser,
        originalRosterId: p.originalRosterId,
        via: traded ? p.originalOwner : null,
      };
    }),
  );

  const userIds = new Map<number, string>();
  for (const round of board) for (const p of round) userIds.set(p.ownerRosterId, p.ownerUserId);
  const all = rows.flat();
  const managers: BoardManager[] = slots
    .map((s) => {
      const picks = all.filter((p) => p.ownerRosterId === s.rosterId);
      return { rosterId: s.rosterId, userId: userIds.get(s.rosterId) ?? null, name: s.owner, count: picks.length, picks };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const colors: Record<number, string> = {};
  slots
    .map((s) => s.rosterId)
    .sort((a, b) => a - b)
    .forEach((id, i) => { colors[id] = BOARD_PALETTE[i % BOARD_PALETTE.length]; });

  return { slots, rows, managers, colors };
}
