import { playerInfo } from '@/lib/players';
import { teamName } from '@/lib/standings';
import type { SleeperRoster, SleeperTransaction, SleeperUser } from '@/lib/sleeper/types';

export interface TradePick {
  season: string;
  round: number;
  originalRosterId: number;
  originalName: string;
}

export interface TradeSide {
  rosterId: number;
  userId: string;
  name: string;
  players: { id: string; name: string; position: string }[];
  picks: TradePick[];
  faab: number;
}

export interface NormalizedTrade {
  id: string;
  season: string;
  week: number;
  date: number; // epoch ms
  sides: TradeSide[];
}

export interface SeasonTrades {
  season: string;
  transactions: SleeperTransaction[];
  rosters: SleeperRoster[];
  users: SleeperUser[];
}

export function normalizeTrades(seasons: SeasonTrades[]): NormalizedTrade[] {
  const out: NormalizedTrade[] = [];
  for (const s of seasons) {
    const userByRoster = new Map(s.rosters.map((r) => [r.roster_id, r.owner_id]));
    const nameByRoster = new Map(
      s.rosters.map((r) => {
        const u = s.users.find((x) => x.user_id === r.owner_id);
        return [r.roster_id, teamName(u, r.roster_id)];
      }),
    );
    for (const tx of s.transactions) {
      if (tx.type !== 'trade' || tx.status !== 'complete') continue;
      const sides = new Map<number, TradeSide>();
      const side = (rosterId: number): TradeSide => {
        if (!sides.has(rosterId)) {
          sides.set(rosterId, {
            rosterId,
            userId: userByRoster.get(rosterId) ?? '',
            name: nameByRoster.get(rosterId) ?? `Roster ${rosterId}`,
            players: [], picks: [], faab: 0,
          });
        }
        return sides.get(rosterId)!;
      };
      for (const rid of tx.roster_ids) side(rid);
      for (const [playerId, rid] of Object.entries(tx.adds ?? {})) {
        const p = playerInfo(playerId);
        side(rid).players.push({ id: playerId, name: p.n, position: p.p });
      }
      for (const pick of tx.draft_picks ?? []) {
        side(pick.owner_id).picks.push({
          season: pick.season,
          round: pick.round,
          originalRosterId: pick.roster_id,
          originalName: nameByRoster.get(pick.roster_id) ?? `Roster ${pick.roster_id}`,
        });
      }
      for (const wb of tx.waiver_budget ?? []) side(wb.receiver).faab += wb.amount;
      out.push({
        id: tx.transaction_id,
        season: s.season,
        week: tx.leg,
        date: tx.created,
        sides: [...sides.values()],
      });
    }
  }
  return out.sort((a, b) => b.date - a.date);
}

export function filterTrades(
  trades: NormalizedTrade[],
  by: { season?: string; userId?: string; playerId?: string },
): NormalizedTrade[] {
  return trades.filter(
    (t) =>
      (!by.season || t.season === by.season) &&
      (!by.userId || t.sides.some((s) => s.userId === by.userId)) &&
      (!by.playerId || t.sides.some((s) => s.players.some((p) => p.id === by.playerId))),
  );
}
