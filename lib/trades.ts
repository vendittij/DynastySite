import { playerInfo } from '@/lib/players';
import { teamName } from '@/lib/standings';
import type { SleeperRoster, SleeperTransaction, SleeperUser } from '@/lib/sleeper/types';

export interface TradePick {
  season: string;
  round: number;
  originalRosterId: number;
  originalName: string;
  /** Player taken with this pick, once that draft has completed. */
  selectedId?: string;
}

/** Key for looking up what a pick became: season:round:original roster. */
export function pickKey(season: string, round: number, originalRosterId: number): string {
  return `${season}:${round}:${originalRosterId}`;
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
  /** Made before that season's NFL kickoff (Sleeper still marks these week 1). */
  offseason: boolean;
  sides: TradeSide[];
}

/** NFL kickoff: the Thursday after Labor Day (first Monday of September). */
export function seasonKickoff(season: string): Date {
  const year = parseInt(season, 10);
  const sep1Day = new Date(Date.UTC(year, 8, 1)).getUTCDay();
  const laborDay = 1 + ((8 - sep1Day) % 7);
  return new Date(Date.UTC(year, 8, laborDay + 3));
}

export interface SeasonTrades {
  season: string;
  transactions: SleeperTransaction[];
  rosters: SleeperRoster[];
  users: SleeperUser[];
}

export function normalizeTrades(
  seasons: SeasonTrades[],
  /** pickKey -> player_id drafted with that pick (completed drafts only). */
  selections?: Map<string, string>,
): NormalizedTrade[] {
  const out: NormalizedTrade[] = [];
  for (const s of seasons) {
    const userByRoster = new Map(s.rosters.map((r) => [r.roster_id, r.owner_id]));
    // Trades are labeled by OWNER USERNAME, not team name — usernames are stable
    // across seasons, so a 2023 trade stays recognizable after team renames.
    const ownerByRoster = new Map(
      s.rosters.map((r) => {
        const u = s.users.find((x) => x.user_id === r.owner_id);
        return [r.roster_id, u?.display_name ?? teamName(u, r.roster_id)];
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
            name: ownerByRoster.get(rosterId) ?? `Roster ${rosterId}`,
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
          originalName: ownerByRoster.get(pick.roster_id) ?? `Roster ${pick.roster_id}`,
          selectedId: selections?.get(pickKey(pick.season, pick.round, pick.roster_id)),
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
        offseason: tx.created < seasonKickoff(s.season).getTime(),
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
 * One-line summary of what a side received. Sides and pick origins are labeled
 * by OWNER USERNAME (stable across seasons and team renames). A side that
 * received nothing but sent FAAB says so rather than rendering as empty.
 */
export function sideSummary(s: TradeSide): string {
  const parts = [
    ...s.players.map((p) => `${p.name} (${p.position})`),
    ...s.picks.map((p) => {
      // Once the draft happened, say who the pick became.
      const became = p.selectedId ? playerInfo(p.selectedId).n : null;
      return p.originalRosterId === s.rosterId
        ? `${p.season} R${p.round} (own pick back${became ? `: ${became}` : ''})`
        : `${p.season} R${p.round} via ${p.originalName}${became ? ` (${became})` : ''}`;
    }),
    ...(s.faab ? [`$${s.faab} FAAB`] : []),
  ];
  if (parts.length === 0) return s.faabSent ? `nothing (sent $${s.faabSent} FAAB)` : '—';
  return parts.join(', ');
}

export interface TradeLeaderRow {
  userId: string;
  name: string;
  /** Trades in the given season. */
  season: number;
  /** Trades across every season. */
  allTime: number;
}

/**
 * Every current owner with their trade counts, most all-time trades first.
 * A trade counts once per owner involved. Owners with no trades stay in the
 * list at zero so the table is complete. Names come from the current league.
 */
export function tradeLeaderboard(
  trades: NormalizedTrade[],
  owners: { userId: string; name: string }[],
  season: string,
): TradeLeaderRow[] {
  const rows = new Map<string, TradeLeaderRow>(
    owners.map((o) => [o.userId, { userId: o.userId, name: o.name, season: 0, allTime: 0 }]),
  );
  for (const t of trades) {
    for (const s of t.sides) {
      const row = rows.get(s.userId);
      if (!row) continue;
      row.allTime++;
      if (t.season === season) row.season++;
    }
  }
  return [...rows.values()].sort((a, b) => b.allTime - a.allTime || a.name.localeCompare(b.name));
}
