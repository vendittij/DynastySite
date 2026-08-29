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
  /** FAAB received in this trade. */
  faab: number;
  /** FAAB sent away in this trade (so a pure-cash side never renders as empty). */
  faabSent: number;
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
  const latest = [...seasons].sort((a, b) => a.season.localeCompare(b.season)).at(-1);
  const currentName = new Map<string, string>();
  if (latest) {
    for (const r of latest.rosters) {
      const u = latest.users.find((x) => x.user_id === r.owner_id);
      currentName.set(r.owner_id, teamName(u, r.roster_id));
    }
  }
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
          const userId = userByRoster.get(rosterId) ?? '';
          sides.set(rosterId, {
            rosterId,
            userId,
            name: currentName.get(userId) ?? nameByRoster.get(rosterId) ?? `Roster ${rosterId}`,
            players: [], picks: [], faab: 0, faabSent: 0,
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
      for (const wb of tx.waiver_budget ?? []) {
        side(wb.receiver).faab += wb.amount;
        side(wb.sender).faabSent += wb.amount;
      }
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

/**
 * One-line summary of what a side received. The receiving side's own name is
 * current (matches filters/standings elsewhere); pick origins use the team names
 * from the season the trade happened in (intentionally historical — "Picks owned"
 * on team pages uses current names instead). A side that received nothing but
 * sent FAAB says so rather than rendering as empty.
 */
export function sideSummary(s: TradeSide): string {
  const parts = [
    ...s.players.map((p) => `${p.name} (${p.position})`),
    ...s.picks.map((p) =>
      p.originalRosterId === s.rosterId
        ? `${p.season} R${p.round} (own pick back)`
        : `${p.season} R${p.round} via ${p.originalName}`,
    ),
    ...(s.faab ? [`$${s.faab} FAAB`] : []),
  ];
  if (parts.length === 0) return s.faabSent ? `nothing (sent $${s.faabSent} FAAB)` : '—';
  return parts.join(', ');
}
