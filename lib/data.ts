import { unstable_cache } from 'next/cache';
import {
  getLeague, getRosters, getUsers, getMatchups, getWinnersBracket, getTransactions,
  getTradedPicks, getDrafts, getDraft, getDraftPicks, getNflState, getUserLeagues, getProjections, REVAL,
} from '@/lib/sleeper/client';
import type { NflState, SleeperLeague, SleeperRoster, TradedPick } from '@/lib/sleeper/types';
import type { SeasonInput } from '@/lib/history';
import { normalizeTrades, pickKey, type NormalizedTrade, type SeasonTrades } from '@/lib/trades';
import { buildStandings, playoffSeeds, type TeamStanding } from '@/lib/standings';
import { playoffFinishes } from '@/lib/bracket';
import { scoreStats } from '@/lib/scoring';
import { teamOptimal, pairings, projectSeason, type SeasonLine } from '@/lib/projections';
import { draftOrder, targetDraftSeason, type DraftOrderTeam } from '@/lib/draft-order';
import { draftRecords, type DraftedPickRecord } from '@/lib/draft-history';

export const ANCHOR_LEAGUE_ID = '1334414791476801536';
const REGULAR_SEASON_WEEKS = 14;

/**
 * Cache a DERIVED result in Next's data cache. Raw Sleeper payloads are large
 * (weekly projections exceed the 2MB per-item cache limit) and pages re-read
 * hundreds of fetch-cache entries per render; caching the small computed result
 * turns a page render into one cache read. Falls back to running the function
 * directly outside the Next runtime (e.g. scripts/smoke-draft.ts under tsx),
 * where unstable_cache has no incremental cache to write to.
 */
// Bump when the SHAPE of any cached derived value changes — Vercel's data cache
// survives deployments, so unversioned keys would serve stale-shaped objects
// for up to one revalidate window after a deploy.
const CACHE_VERSION = 'v6'; // v6: TradePick gained `selectedId` (drafted player)

/** Starter points that week, keyed by player id. Empty slots are the literal
    id "0"; starters_points aligns by index (fall back to players_points). */
function starterPoints(m: {
  starters: string[] | null;
  starters_points?: number[] | null;
  players_points?: Record<string, number> | null;
}): Record<string, number> {
  const sp: Record<string, number> = {};
  (m.starters ?? []).forEach((id, i) => {
    if (id === '0') return;
    sp[id] = m.starters_points?.[i] ?? m.players_points?.[id] ?? 0;
  });
  return sp;
}

export async function cachedCall<T>(
  fn: () => Promise<T>,
  keys: string[],
  revalidate: number,
): Promise<T> {
  try {
    return await unstable_cache(fn, [CACHE_VERSION, ...keys], { revalidate })();
  } catch {
    return fn();
  }
}

/** Newest league in the chain; walks forward from the anchor via a member's league list. */
export async function getCurrentLeague(): Promise<SleeperLeague> {
  let league = await getLeague(ANCHOR_LEAGUE_ID);
  for (let hops = 0; hops < 10; hops++) {
    const nextSeason = String(parseInt(league.season, 10) + 1);
    // Default (live) revalidate here so this fetch dedupes with pages' own
    // getUsers(league_id) calls within a render — differing cache options defeat
    // Next's per-render fetch memoization.
    const users = await getUsers(league.league_id);
    let candidates: SleeperLeague[] = [];
    try {
      candidates = await getUserLeagues(users[0].user_id, nextSeason);
    } catch (e) {
      // Could be "season doesn't exist yet" OR a transient failure — either way,
      // staying on the known league is safe and self-heals on the next revalidation.
      console.warn(`getCurrentLeague: could not check season ${nextSeason}`, e);
      return league;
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
    matchupsByWeek[w] = matchupLists[i].map((m) => ({
      roster_id: m.roster_id,
      matchup_id: m.matchup_id,
      points: m.points,
      sp: starterPoints(m),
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
  return cachedCall(
    async () => {
      const state = await getNflState();
      const current = await getCurrentLeague();
      const chain = await getLeagueChain(current);
      const seasons = await Promise.all(chain.map((lg) => getSeasonInput(lg, state)));
      return { state, current, chain, seasons };
    },
    ['all-season-inputs'],
    REVAL.live,
  );
}

/** All completed trades for the given leagues, normalized, newest first, cached small. */
export async function getTrades(chain: SleeperLeague[], state: NflState): Promise<NormalizedTrade[]> {
  return cachedCall(
    async () => {
      const [seasons, selections] = await Promise.all([
        fetchSeasonTrades(chain, state),
        fetchDraftSelections(chain, state),
      ]);
      return normalizeTrades(seasons, selections);
    },
    ['normalized-trades', ...chain.map((l) => l.league_id)],
    REVAL.live,
  );
}

/**
 * pickKey -> player_id for every completed draft in the chain. A selection's
 * original owner is slot_to_roster_id[draft_slot] — the pick's roster_id
 * follows the trade to the drafting team, not the slot.
 */
async function fetchDraftSelections(
  chain: SleeperLeague[],
  state: NflState,
): Promise<Map<string, string>> {
  const selections = new Map<string, string>();
  await Promise.all(chain.map(async (lg) => {
    const reval = lg.season < state.league_season ? REVAL.frozen : REVAL.live;
    const drafts = await getDrafts(lg.league_id, reval);
    await Promise.all(drafts.filter((d) => d.status === 'complete').map(async (listed) => {
      // The drafts LIST omits slot_to_roster_id — only the detail carries it.
      const [d, picks] = await Promise.all([
        getDraft(listed.draft_id, reval),
        getDraftPicks(listed.draft_id, reval),
      ]);
      for (const p of picks) {
        if (!p.player_id) continue;
        const original = d.slot_to_roster_id?.[String(p.draft_slot)] ?? p.roster_id;
        selections.set(pickKey(d.season, p.round, original), p.player_id);
      }
    }));
  }));
  return selections;
}

/**
 * Every selection from every completed draft in the chain, newest season first
 * (overall pick order within a season). Attribution is the drafting franchise —
 * see draftRecords for the roster_id/slot_to_roster_id semantics.
 */
export async function getDraftHistory(
  chain: SleeperLeague[],
  state: NflState,
): Promise<DraftedPickRecord[]> {
  return cachedCall(
    async () => {
      const perLeague = await Promise.all(chain.map(async (lg) => {
        const reval = lg.season < state.league_season ? REVAL.frozen : REVAL.live;
        const [drafts, rosters, users] = await Promise.all([
          getDrafts(lg.league_id, reval),
          getRosters(lg.league_id, reval),
          getUsers(lg.league_id, reval),
        ]);
        const perDraft = await Promise.all(
          drafts.filter((d) => d.status === 'complete').map(async (listed) => {
            // The drafts LIST omits slot_to_roster_id — only the detail carries it.
            const [d, picks] = await Promise.all([
              getDraft(listed.draft_id, reval),
              getDraftPicks(listed.draft_id, reval),
            ]);
            return draftRecords(d, picks, rosters, users);
          }),
        );
        return perDraft.flat();
      }));
      return perLeague.flat()
        .sort((a, b) => b.season.localeCompare(a.season) || a.overall - b.overall);
    },
    ['draft-history', ...chain.map((l) => l.league_id)],
    REVAL.live,
  );
}

async function fetchSeasonTrades(chain: SleeperLeague[], state: NflState): Promise<SeasonTrades[]> {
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
      return {
        season: lg.season,
        // Only completed trades matter downstream — drop waiver/FA noise early.
        transactions: txByWeek
          .flat()
          .filter((t) => t.type === 'trade' && t.status === 'complete'),
        rosters,
        users,
      };
    }),
  );
}

// ---------- Projections ----------

const scoredProjectionsCache = new Map<string, { at: number; data: Map<string, number> }>();

/**
 * Weekly projections scored with the league's settings and trimmed to rostered
 * players. Sleeper's raw payload exceeds Next's 2MB per-item data-cache limit, so
 * the underlying fetch never caches — this per-instance memo keeps warm serverless
 * instances from refetching ~3MB per week on every render burst.
 */
export async function getScoredProjections(
  league: SleeperLeague,
  week: number,
  rosters: SleeperRoster[],
): Promise<Map<string, number>> {
  const key = `${league.league_id}:${league.season}:${week}`;
  const hit = scoredProjectionsCache.get(key);
  if (hit && Date.now() - hit.at < REVAL.projections * 1000) return hit.data;
  // The DERIVED map is a few KB, so it fits Next's data cache even though the
  // raw payload doesn't — cache it there too so it survives across routes,
  // processes, and dev-server module reloads.
  const obj = await cachedCall(
    async () => {
      const proj = await getProjections(league.season, week);
      const rostered = new Set(rosters.flatMap((r) => r.players ?? []));
      const out: Record<string, number> = {};
      for (const e of proj) {
        if (rostered.has(e.player_id)) {
          out[e.player_id] = scoreStats(e.stats ?? {}, league.scoring_settings);
        }
      }
      return out;
    },
    ['scored-projections', key],
    REVAL.projections,
  );
  const data = new Map(Object.entries(obj));
  scoredProjectionsCache.set(key, { at: Date.now(), data });
  return data;
}

// ---------- Draft context ----------

export interface DraftPickView {
  pick: number; // 1..12
  round?: number;
  originalRosterId: number;
  originalName: string;
  /** Sleeper username of the pick's original owner. */
  originalOwner: string;
  ownerRosterId: number;
  ownerName: string;
  /** Sleeper username of the pick's current holder. */
  ownerUser: string;
  /** Sleeper user id of the pick's current holder (for /teams/[userId] links). */
  ownerUserId: string;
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
  // Home and /draft both need this; the computation fans out to ~30 fetches
  // including the uncacheable projection payloads. Cache the small result.
  return cachedCall(computeDraftContext, ['draft-context'], REVAL.live);
}

async function computeDraftContext(): Promise<DraftContext> {
  const state = await getNflState();
  const current = await getCurrentLeague();
  const drafts = await getDrafts(current.league_id);
  const currentDraft = drafts.find((d) => d.season === current.season);
  const targetSeason = targetDraftSeason(current.season, currentDraft?.status ?? 'pre_draft');
  // The 4-round board reuses the round-1 order for every round — a LINEAR draft
  // assumption. This league has always drafted linear; warn loudly if that changes
  // so the board isn't silently wrong under a snake format.
  if (currentDraft && currentDraft.type !== 'linear') {
    console.warn(
      `getDraftContext: draft type "${currentDraft.type}" is not linear — the round 2-4 board order may be wrong`,
    );
  }

  // Source season for the order: the season BEFORE the target draft.
  const sourceIsCurrent = targetSeason > current.season;
  const chain = await getLeagueChain(current);
  const sourceSeason = String(parseInt(targetSeason, 10) - 1);
  const source = sourceIsCurrent ? current : chain.find((l) => l.season === sourceSeason);
  if (!source) {
    throw new Error(`getDraftContext: no league found for season ${sourceSeason} in the chain`);
  }

  // The source season is frozen history whenever it isn't the in-progress season.
  const sourceReval = source.season < state.league_season ? REVAL.frozen : REVAL.live;
  const [users, rosters, bracket, tradedPicks] = await Promise.all([
    getUsers(source.league_id, sourceReval),
    getRosters(source.league_id, sourceReval),
    getWinnersBracket(source.league_id, sourceReval),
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
    // Project remaining regular-season weeks (weeks are independent — fetch in parallel)
    try {
      const firstWeek = Math.max(1, throughWeek + 1);
      const weeks = Array.from(
        { length: REGULAR_SEASON_WEEKS - firstWeek + 1 },
        (_, i) => firstWeek + i,
      );
      const remaining = await Promise.all(
        weeks.map(async (w) => {
          const [scored, matchups] = await Promise.all([
            getScoredProjections(source, w, rosters),
            getMatchups(source.league_id, w, sourceReval),
          ]);
          // An empty-but-successful response (projections not yet published) must not
          // silently blend zeros — treat it like a fetch failure so provisional flips.
          if (scored.size === 0) throw new Error(`no projections published for week ${w}`);
          const optimal: Record<number, number> = {};
          for (const r of rosters) {
            optimal[r.roster_id] = teamOptimal(r.players, scored, source.roster_positions);
          }
          return { pairs: pairings(matchups), optimal };
        }),
      );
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
  const ownerOf = (rid: number) => standings.find((t) => t.rosterId === rid)!.ownerName;
  const userIdOf = (rid: number) => standings.find((t) => t.rosterId === rid)!.userId;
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
        originalOwner: ownerOf(t.rosterId),
        ownerRosterId: owner,
        ownerName: nameOf(owner),
        ownerUser: ownerOf(owner),
        ownerUserId: userIdOf(owner),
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
