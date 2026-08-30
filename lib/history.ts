import { round2 } from '@/lib/util';
import { playoffFinishes, playoffGames, bracketRosterIds } from '@/lib/bracket';
import { buildStandings, teamName, type TeamStanding } from '@/lib/standings';
import type { SleeperRoster, SleeperUser, BracketGame } from '@/lib/sleeper/types';

/** Trimmed matchup cell — all history/records math needs only these fields. */
export interface MatchupCell {
  roster_id: number;
  matchup_id: number | null;
  points: number;
  /** Starter points that week, player id -> points (franchise top scorers). */
  sp?: Record<string, number>;
}

export interface SeasonInput {
  season: string;
  users: SleeperUser[];
  rosters: SleeperRoster[];
  matchupsByWeek: Record<number, MatchupCell[]>;
  bracket: BracketGame[];
  playoffWeekStart: number;
  /** Last NFL week whose games are final for this season (0 = none, 18 = all). */
  throughWeek: number;
}

/** userId -> team name from the most recent season in the input. */
export function latestTeamNames(seasons: SeasonInput[]): Map<string, string> {
  const latest = [...seasons].sort((a, b) => a.season.localeCompare(b.season)).at(-1);
  const names = new Map<string, string>();
  if (!latest) return names;
  for (const u of latest.users) {
    const rosterId = latest.rosters.find((r) => r.owner_id === u.user_id)?.roster_id ?? 0;
    names.set(u.user_id, teamName(u, rosterId));
  }
  return names;
}

export interface GameResult {
  season: string;
  week: number;
  rosterId: number;
  userId: string;
  name: string;
  points: number;
  oppRosterId: number;
  oppUserId: string;
  oppName: string;
  oppPoints: number;
  playoff: boolean;
}

/** Every counted game (regular season + winners bracket), one entry per team per game. */
export function allGames(seasons: SeasonInput[]): GameResult[] {
  const out: GameResult[] = [];
  const currentName = latestTeamNames(seasons);
  for (const s of seasons) {
    const userByRoster = new Map(s.rosters.map((r) => [r.roster_id, r.owner_id]));
    const nameByRoster = new Map(
      s.rosters.map((r) => {
        const u = s.users.find((x) => x.user_id === r.owner_id);
        return [r.roster_id, teamName(u, r.roster_id)];
      }),
    );
    const playoffPairs = new Map(
      playoffGames(s.bracket, s.playoffWeekStart).map((g) => [
        `${g.week}:${[...g.rosterIds].sort((a, b) => a - b).join('-')}`,
        true,
      ]),
    );

    for (const [weekStr, cells] of Object.entries(s.matchupsByWeek)) {
      const week = Number(weekStr);
      if (week > s.throughWeek) continue;
      const isRegular = week < s.playoffWeekStart;
      const byMatchup = new Map<number, MatchupCell[]>();
      for (const c of cells) {
        if (c.matchup_id == null) continue;
        byMatchup.set(c.matchup_id, [...(byMatchup.get(c.matchup_id) ?? []), c]);
      }
      for (const pair of byMatchup.values()) {
        if (pair.length !== 2) continue;
        const key = `${week}:${pair.map((p) => p.roster_id).sort((a, b) => a - b).join('-')}`;
        const isPlayoff = !isRegular && playoffPairs.has(key);
        if (!isRegular && !isPlayoff) continue; // consolation: counts for nothing
        for (const [me, opp] of [[pair[0], pair[1]], [pair[1], pair[0]]] as const) {
          out.push({
            season: s.season,
            week,
            rosterId: me.roster_id,
            userId: userByRoster.get(me.roster_id) ?? '',
            name: currentName.get(userByRoster.get(me.roster_id) ?? '')
              ?? nameByRoster.get(me.roster_id) ?? `Roster ${me.roster_id}`,
            points: me.points,
            oppRosterId: opp.roster_id,
            oppUserId: userByRoster.get(opp.roster_id) ?? '',
            oppName: currentName.get(userByRoster.get(opp.roster_id) ?? '')
              ?? nameByRoster.get(opp.roster_id) ?? `Roster ${opp.roster_id}`,
            oppPoints: opp.points,
            playoff: isPlayoff,
          });
        }
      }
    }
  }
  return out;
}

export interface CareerStats {
  userId: string;
  name: string;
  /** Sleeper username (display_name), distinct from the settable team name. */
  ownerName: string;
  seasons: number;
  wins: number;
  losses: number;
  ties: number;
  winPct: number;
  pf: number;
  pa: number;
  playoffWins: number;
  playoffLosses: number;
  playoffApps: number;
  championships: number;
  runnerUps: number;
  bestFinish: number | null;
  highWeek: { points: number; season: string; week: number };
}

export function careerStats(seasons: SeasonInput[]): CareerStats[] {
  const byUser = new Map<string, CareerStats>();
  // Seed from the UNION of users across all seasons so an owner who later left
  // the league keeps their historical record; the most recent season's
  // team name wins (teamName, for consistency with every other view).
  for (const s of [...seasons].sort((a, b) => a.season.localeCompare(b.season))) {
    for (const u of s.users) {
      const rosterId = s.rosters.find((r) => r.owner_id === u.user_id)?.roster_id ?? 0;
      const name = teamName(u, rosterId);
      const existing = byUser.get(u.user_id);
      if (existing) {
        existing.name = name;
        existing.ownerName = u.display_name;
        continue;
      }
      byUser.set(u.user_id, {
        userId: u.user_id,
        name,
        ownerName: u.display_name,
        seasons: 0, wins: 0, losses: 0, ties: 0, winPct: 0, pf: 0, pa: 0,
        playoffWins: 0, playoffLosses: 0, playoffApps: 0,
        championships: 0, runnerUps: 0, bestFinish: null,
        highWeek: { points: 0, season: '', week: 0 },
      });
    }
  }

  for (const s of seasons) {
    for (const r of s.rosters) {
      const c = byUser.get(r.owner_id);
      if (c) c.seasons++;
    }
    const finishes = playoffFinishes(s.bracket);
    const userByRoster = new Map(s.rosters.map((r) => [r.roster_id, r.owner_id]));
    // Sleeper pre-seeds the winners bracket with roster ids before the playoffs
    // start (even preseason), so only count appearances once playoff weeks exist.
    if (s.throughWeek >= s.playoffWeekStart) {
      for (const rid of bracketRosterIds(s.bracket)) {
        const c = byUser.get(userByRoster.get(rid) ?? '');
        if (c) c.playoffApps++;
      }
    }
    for (const [ridStr, place] of Object.entries(finishes)) {
      const c = byUser.get(userByRoster.get(Number(ridStr)) ?? '');
      if (!c) continue;
      if (place === 1) c.championships++;
      if (place === 2) c.runnerUps++;
      c.bestFinish = c.bestFinish == null ? place : Math.min(c.bestFinish, place);
    }
  }

  for (const g of allGames(seasons)) {
    const c = byUser.get(g.userId);
    if (!c) continue;
    if (g.playoff) {
      if (g.points > g.oppPoints) c.playoffWins++;
      else if (g.points < g.oppPoints) c.playoffLosses++;
    } else {
      if (g.points > g.oppPoints) c.wins++;
      else if (g.points < g.oppPoints) c.losses++;
      else c.ties++;
      c.pf = round2(c.pf + g.points);
      c.pa = round2(c.pa + g.oppPoints);
    }
    if (g.points > c.highWeek.points) {
      c.highWeek = { points: g.points, season: g.season, week: g.week };
    }
  }

  for (const c of byUser.values()) {
    const games = c.wins + c.losses + c.ties;
    c.winPct = games ? round2(((c.wins + c.ties / 2) / games) * 100) : 0;
  }
  return [...byUser.values()].sort((a, b) => b.winPct - a.winPct || b.wins - a.wins);
}

export interface FranchiseScorer {
  playerId: string;
  points: number;
  firstSeason: string;
  lastSeason: string;
}

/**
 * All-time top scorers FOR one owner: points a player scored while in that
 * owner's starting lineup, across every season they were rostered — counting
 * the games that count (regular season + winners bracket, no consolation).
 */
export function franchiseScorers(seasons: SeasonInput[], userId: string): FranchiseScorer[] {
  const totals = new Map<string, FranchiseScorer>();
  for (const s of [...seasons].sort((a, b) => a.season.localeCompare(b.season))) {
    const rosterId = s.rosters.find((r) => r.owner_id === userId)?.roster_id;
    if (rosterId == null) continue;
    const playoffWeeks = new Set(
      playoffGames(s.bracket, s.playoffWeekStart)
        .filter((g) => g.rosterIds.includes(rosterId))
        .map((g) => g.week),
    );
    for (const [weekStr, cells] of Object.entries(s.matchupsByWeek)) {
      const week = Number(weekStr);
      if (week > s.throughWeek) continue;
      if (week >= s.playoffWeekStart && !playoffWeeks.has(week)) continue;
      const sp = cells.find((c) => c.roster_id === rosterId)?.sp;
      if (!sp) continue;
      for (const [playerId, points] of Object.entries(sp)) {
        const e = totals.get(playerId)
          ?? { playerId, points: 0, firstSeason: s.season, lastSeason: s.season };
        e.points = round2(e.points + points);
        e.lastSeason = s.season;
        totals.set(playerId, e);
      }
    }
  }
  return [...totals.values()].sort((a, b) => b.points - a.points);
}

export interface SeasonSummary {
  season: string;
  standings: TeamStanding[];
  finishes: Record<number, number>;
  championUserId: string | null;
}

export function seasonSummaries(seasons: SeasonInput[]): SeasonSummary[] {
  return seasons
    .map((s) => {
      const finishes = playoffFinishes(s.bracket);
      const champRoster = Object.entries(finishes).find(([, p]) => p === 1)?.[0];
      const champ = s.rosters.find((r) => r.roster_id === Number(champRoster));
      return {
        season: s.season,
        standings: buildStandings(s.rosters, s.users),
        finishes,
        championUserId: champ?.owner_id ?? null,
      };
    })
    .sort((a, b) => b.season.localeCompare(a.season));
}

export type H2H = Record<string, Record<string, { w: number; l: number; t: number }>>;

/** All-time owner-vs-owner records (regular season + winners-bracket playoffs). */
export function headToHead(seasons: SeasonInput[]): H2H {
  const h2h: H2H = {};
  const ensure = (a: string, b: string) => {
    h2h[a] ??= {};
    h2h[a][b] ??= { w: 0, l: 0, t: 0 };
    return h2h[a][b];
  };
  for (const g of allGames(seasons)) {
    if (!g.userId || !g.oppUserId) continue;
    const cell = ensure(g.userId, g.oppUserId);
    if (g.points > g.oppPoints) cell.w++;
    else if (g.points < g.oppPoints) cell.l++;
    else cell.t++;
  }
  return h2h;
}
