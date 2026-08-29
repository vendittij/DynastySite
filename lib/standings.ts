import { combinePoints } from '@/lib/util';
import type { SleeperRoster, SleeperUser } from '@/lib/sleeper/types';

export interface TeamStanding {
  rosterId: number;
  userId: string;
  name: string;
  /** Sleeper username (display_name), distinct from the settable team name. */
  ownerName: string;
  avatar: string | null;
  wins: number;
  losses: number;
  ties: number;
  pf: number;
  pa: number;
  maxPf: number;
  division: number;
}

export function teamName(user: SleeperUser | undefined, rosterId: number): string {
  return user?.metadata?.team_name || user?.display_name || `Roster ${rosterId}`;
}

export function buildStandings(
  rosters: SleeperRoster[],
  users: SleeperUser[],
): TeamStanding[] {
  const byId = new Map(users.map((u) => [u.user_id, u]));
  return rosters
    .map((r) => {
      const u = byId.get(r.owner_id);
      return {
        rosterId: r.roster_id,
        userId: r.owner_id,
        name: teamName(u, r.roster_id),
        ownerName: u?.display_name ?? '',
        avatar: u?.avatar ?? null,
        wins: r.settings.wins,
        losses: r.settings.losses,
        ties: r.settings.ties,
        pf: combinePoints(r.settings.fpts, r.settings.fpts_decimal),
        pa: combinePoints(r.settings.fpts_against, r.settings.fpts_against_decimal),
        maxPf: combinePoints(r.settings.ppts, r.settings.ppts_decimal),
        division: r.settings.division ?? 1,
      };
    })
    .sort((a, b) => b.wins - a.wins || b.pf - a.pf);
}

/** Division winners get top seeds (by record), remaining playoff spots are wildcards. */
export function playoffSeeds(standings: TeamStanding[], playoffTeams: number): TeamStanding[] {
  const winners = new Map<number, TeamStanding>();
  for (const t of standings) if (!winners.has(t.division)) winners.set(t.division, t);
  const divisionWinners = [...winners.values()]
    .sort((a, b) => b.wins - a.wins || b.pf - a.pf)
    .slice(0, playoffTeams);
  const wildcards = standings
    .filter((t) => !divisionWinners.includes(t))
    .slice(0, Math.max(0, playoffTeams - divisionWinners.length));
  return [...divisionWinners, ...wildcards];
}
