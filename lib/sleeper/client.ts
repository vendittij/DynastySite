import type {
  SleeperLeague, SleeperRoster, SleeperUser, SleeperMatchup, BracketGame,
  SleeperTransaction, TradedPick, SleeperDraft, NflState, ProjectionEntry,
} from './types';

const V1 = 'https://api.sleeper.app/v1';

/** ISR lifetimes (seconds). frozen = past seasons; live = current-season data. */
export const REVAL = { frozen: 604800, live: 300, projections: 21600, state: 3600 } as const;

/** Fetch with light retry: transient network errors and 429/5xx get 3 attempts. */
async function fetchJson<T>(url: string, revalidate: number): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { next: { revalidate } });
      if (res.ok) return (await res.json()) as T;
      lastError = new Error(`Sleeper API ${res.status}: ${url}`);
      if (res.status < 500 && res.status !== 429) break; // other 4xx: not retryable
    } catch (e) {
      lastError = e;
    }
    if (attempt < 3) await new Promise((r) => setTimeout(r, 300 * attempt));
  }
  throw lastError;
}

export const getLeague = (id: string, revalidate: number = REVAL.live) =>
  fetchJson<SleeperLeague>(`${V1}/league/${id}`, revalidate);

export const getRosters = (id: string, revalidate: number = REVAL.live) =>
  fetchJson<SleeperRoster[]>(`${V1}/league/${id}/rosters`, revalidate);

export const getUsers = (id: string, revalidate: number = REVAL.live) =>
  fetchJson<SleeperUser[]>(`${V1}/league/${id}/users`, revalidate);

export const getMatchups = (id: string, week: number, revalidate: number = REVAL.live) =>
  fetchJson<SleeperMatchup[]>(`${V1}/league/${id}/matchups/${week}`, revalidate);

export const getWinnersBracket = (id: string, revalidate: number = REVAL.live) =>
  fetchJson<BracketGame[]>(`${V1}/league/${id}/winners_bracket`, revalidate);

export const getTransactions = (id: string, week: number, revalidate: number = REVAL.live) =>
  fetchJson<SleeperTransaction[]>(`${V1}/league/${id}/transactions/${week}`, revalidate);

export const getTradedPicks = (id: string, revalidate: number = REVAL.live) =>
  fetchJson<TradedPick[]>(`${V1}/league/${id}/traded_picks`, revalidate);

export const getDrafts = (id: string, revalidate: number = REVAL.live) =>
  fetchJson<SleeperDraft[]>(`${V1}/league/${id}/drafts`, revalidate);

export const getNflState = () => fetchJson<NflState>(`${V1}/state/nfl`, REVAL.state);

export const getUserLeagues = (userId: string, season: string) =>
  fetchJson<SleeperLeague[]>(`${V1}/user/${userId}/leagues/nfl/${season}`, REVAL.state);

/** Undocumented but stable projections endpoint. Returns raw stat lines. */
export const getProjections = (season: string, week: number) =>
  fetchJson<ProjectionEntry[]>(
    `https://api.sleeper.app/projections/nfl/${season}/${week}?season_type=regular` +
      `&position[]=QB&position[]=RB&position[]=WR&position[]=TE&position[]=DEF`,
    REVAL.projections,
  );
