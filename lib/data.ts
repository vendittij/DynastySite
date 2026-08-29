import {
  getLeague, getRosters, getUsers, getMatchups, getWinnersBracket, getTransactions,
  getTradedPicks, getDrafts, getNflState, getUserLeagues, getProjections, REVAL,
} from '@/lib/sleeper/client';
import type { NflState, SleeperLeague, TradedPick } from '@/lib/sleeper/types';
import type { SeasonInput } from '@/lib/history';
import type { SeasonTrades } from '@/lib/trades';
import { buildStandings, playoffSeeds, type TeamStanding } from '@/lib/standings';
import { playoffFinishes } from '@/lib/bracket';
import { scoreProjections, teamOptimal, pairings, projectSeason, type SeasonLine } from '@/lib/projections';
import { draftOrder, targetDraftSeason, type DraftOrderTeam } from '@/lib/draft-order';

export const ANCHOR_LEAGUE_ID = '1334414791476801536';
const REGULAR_SEASON_WEEKS = 14;

/** Newest league in the chain; walks forward from the anchor via a member's league list. */
export async function getCurrentLeague(): Promise<SleeperLeague> {
  let league = await getLeague(ANCHOR_LEAGUE_ID);
  for (let hops = 0; hops < 10; hops++) {
    const nextSeason = String(parseInt(league.season, 10) + 1);
    const users = await getUsers(league.league_id);
    let candidates: SleeperLeague[] = [];
    try {
      candidates = await getUserLeagues(users[0].user_id, nextSeason);
    } catch {
      return league; // next season not queryable yet
    }
    const next = candidates.find((l) => l.previous_league_id === league.league_id);
    if (!next) return league;
    league = next;
  }
  return league;
}

/** Whole chain, oldest -> newest. Past leagues use frozen cache lifetimes. */
export async function getLeagueChain(current: SleeperLeague): Promise<SleeperLeague[]> {
  const chain = [current];
  let prev = current.previous_league_id;
  while (prev && prev !== '0') {
    const lg = await getLeague(prev, REVAL.frozen);
    chain.push(lg);
    prev = lg.previous_league_id;
  }
  return chain.reverse();
}

/** Last week whose results are final for a season. */
export function completedThroughWeek(season: string, state: NflState): number {
  if (season < state.league_season) return 18;
  if (state.season_type === 'post') return 18;
  if (state.season_type !== 'regular') return 0;
  return Math.max(0, state.week - 1);
}

export async function getSeasonInput(
  league: SleeperLeague,
  state: NflState,
): Promise<SeasonInput> {
  const isPast = league.season < state.league_season;
  const reval = isPast ? REVAL.frozen : REVAL.live;
  const [users, rosters, bracket] = await Promise.all([
    getUsers(league.league_id, reval),
    getRosters(league.league_id, reval),
    getWinnersBracket(league.league_id, reval),
  ]);
  const weeks = Array.from({ length: 17 }, (_, i) => i + 1);
  const matchupLists = await Promise.all(
    weeks.map((w) => getMatchups(league.league_id, w, reval)),
  );
  const matchupsByWeek: SeasonInput['matchupsByWeek'] = {};
  weeks.forEach((w, i) => {
    matchupsByWeek[w] = matchupLists[i].map(({ roster_id, matchup_id, points }) => ({
      roster_id, matchup_id, points,
    }));
  });
  return {
    season: league.season,
    users, rosters, matchupsByWeek, bracket,
    playoffWeekStart: league.settings.playoff_week_start,
    throughWeek: completedThroughWeek(league.season, state),
  };
}

export async function getAllSeasonInputs(): Promise<{
  state: NflState;
  current: SleeperLeague;
  chain: SleeperLeague[];
  seasons: SeasonInput[];
}> {
  const state = await getNflState();
  const current = await getCurrentLeague();
  const chain = await getLeagueChain(current);
  const seasons = await Promise.all(chain.map((lg) => getSeasonInput(lg, state)));
  return { state, current, chain, seasons };
}

export async function getSeasonTrades(chain: SleeperLeague[], state: NflState): Promise<SeasonTrades[]> {
  return Promise.all(
    chain.map(async (lg) => {
      const isPast = lg.season < state.league_season;
      const reval = isPast ? REVAL.frozen : REVAL.live;
      const weeks = Array.from({ length: 18 }, (_, i) => i + 1);
      const [rosters, users, ...txByWeek] = await Promise.all([
        getRosters(lg.league_id, reval),
        getUsers(lg.league_id, reval),
        ...weeks.map((w) => getTransactions(lg.league_id, w, reval)),
      ]);
      return { season: lg.season, transactions: txByWeek.flat(), rosters, users };
    }),
  );
}

// ---------- Draft context ----------

export interface DraftPickView {
  pick: number; // 1..12
  round?: number;
  originalRosterId: number;
  originalName: string;
  ownerRosterId: number;
  ownerName: string;
  wins: number;
  losses: number;
  maxPf: number;
  locked: boolean;
}

export interface DraftContext {
  targetSeason: string;
  provisional: boolean;
  /** True once every input (record + playoff finish) is final. */
  fullyLocked: boolean;
  order: DraftPickView[]; // 12 first-round slots in pick order
  board: DraftPickView[][]; // 4 rounds x 12
}

export async function getDraftContext(): Promise<DraftContext> {
  const state = await getNflState();
  const current = await getCurrentLeague();
  const drafts = await getDrafts(current.league_id);
  const currentDraft = drafts.find((d) => d.season === current.season);
  const targetSeason = targetDraftSeason(current.season, currentDraft?.status ?? 'pre_draft');

  // Source season for the order: the season BEFORE the target draft.
  const sourceIsCurrent = targetSeason > current.season;
  const chain = await getLeagueChain(current);
  const source = sourceIsCurrent
    ? current
    : chain.find((l) => String(parseInt(targetSeason, 10) - 1) === l.season) ?? chain.at(-2)!;

  const [users, rosters, bracket, tradedPicks] = await Promise.all([
    getUsers(source.league_id),
    getRosters(source.league_id),
    getWinnersBracket(source.league_id),
    getTradedPicks(current.league_id),
  ]);
  const standings = buildStandings(rosters, users);
  const throughWeek = completedThroughWeek(source.season, state);
  const seasonOver = throughWeek >= 18;

  // Base lines from real results
  let lines: SeasonLine[] = standings.map((t) => ({
    rosterId: t.rosterId, wins: t.wins, losses: t.losses, pf: t.pf, maxPf: t.maxPf,
  }));

  let provisional = false;
  if (!seasonOver) {
    // Project remaining regular-season weeks
    try {
      const remaining: { pairs: [number, number][]; optimal: Record<number, number> }[] = [];
      const firstWeek = Math.max(1, throughWeek + 1);
      for (let w = firstWeek; w <= REGULAR_SEASON_WEEKS; w++) {
        const [proj, matchups] = await Promise.all([
          getProjections(source.season, w),
          getMatchups(source.league_id, w),
        ]);
        const scored = scoreProjections(proj, source.scoring_settings);
        // An empty-but-successful response (projections not yet published) must not
        // silently blend zeros — treat it like a fetch failure so provisional flips.
        if (scored.size === 0) throw new Error(`no projections published for week ${w}`);
        const optimal: Record<number, number> = {};
        for (const r of rosters) {
          optimal[r.roster_id] = teamOptimal(r.players, scored, source.roster_positions);
        }
        remaining.push({ pairs: pairings(matchups), optimal });
      }
      lines = projectSeason(lines, remaining);
    } catch {
      provisional = true; // projections unavailable — fall back to base results only
    }
  }

  // Playoff finishes: real where decided; otherwise better projected seed advances.
  // (Once the regular season ends, projected standings equal real standings, so the
  // projected seeds are the real seeds during the playoffs.)
  const realFinishes = playoffFinishes(bracket);
  const finishes: Record<number, number> = { ...realFinishes };
  if (Object.keys(realFinishes).length < 6) {
    const projStandings: TeamStanding[] = standings
      .map((t) => {
        const line = lines.find((l) => l.rosterId === t.rosterId)!;
        return { ...t, wins: line.wins, losses: line.losses, pf: line.pf, maxPf: line.maxPf };
      })
      .sort((a, b) => b.wins - a.wins || b.pf - a.pf);
    // Better seed advances: remaining teams get the best UNUSED finishes in seed order.
    // (Not i+1: with some placement games already decided — e.g. an upset QF loser
    // holding finish 5 — blind seed-indexed assignment would duplicate finishes and
    // violate draftOrder's partition guard.)
    const unused = [1, 2, 3, 4, 5, 6].filter((p) => !Object.values(finishes).includes(p));
    playoffSeeds(projStandings, source.settings.playoff_teams).forEach((t) => {
      if (finishes[t.rosterId] == null) finishes[t.rosterId] = unused.shift()!;
    });
  }

  const teams: DraftOrderTeam[] = lines.map((l) => ({
    rosterId: l.rosterId,
    wins: l.wins,
    maxPf: l.maxPf,
    playoffFinish: finishes[l.rosterId] ?? null,
  }));
  const ordered = draftOrder(teams);

  // Ownership: default owner = original; traded picks for the target season override
  const ownership = new Map<string, number>(); // `${round}:${originalRoster}` -> owner roster
  for (const tp of tradedPicks.filter((t: TradedPick) => t.season === targetSeason)) {
    ownership.set(`${tp.round}:${tp.roster_id}`, tp.owner_id);
  }
  const nameOf = (rid: number) => standings.find((t) => t.rosterId === rid)!.name;
  const fullyLocked = seasonOver && Object.keys(realFinishes).length >= 6;

  const view = (round: number): DraftPickView[] =>
    ordered.map((t, i) => {
      const line = lines.find((l) => l.rosterId === t.rosterId)!;
      const owner = ownership.get(`${round}:${t.rosterId}`) ?? t.rosterId;
      return {
        pick: i + 1,
        round,
        originalRosterId: t.rosterId,
        originalName: nameOf(t.rosterId),
        ownerRosterId: owner,
        ownerName: nameOf(owner),
        wins: line.wins,
        losses: line.losses,
        maxPf: line.maxPf,
        locked: fullyLocked,
      };
    });

  return {
    targetSeason,
    provisional,
    fullyLocked,
    order: view(1),
    board: [1, 2, 3, 4].map(view),
  };
}
