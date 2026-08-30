export interface SleeperLeague {
  league_id: string;
  name: string;
  season: string;
  status: string; // 'pre_draft' | 'drafting' | 'in_season' | 'complete'
  previous_league_id: string | null;
  settings: {
    num_teams: number;
    playoff_week_start: number;
    playoff_teams: number;
    divisions?: number;
  };
  scoring_settings: Record<string, number>;
  roster_positions: string[];
  metadata?: Record<string, string> | null;
}

export interface RosterSettings {
  wins: number;
  losses: number;
  ties: number;
  fpts: number;
  fpts_decimal?: number;
  fpts_against?: number;
  fpts_against_decimal?: number;
  ppts?: number; // max points for (optimal lineup), whole part
  ppts_decimal?: number;
  division?: number;
  waiver_budget_used?: number;
}

export interface SleeperRoster {
  roster_id: number;
  owner_id: string;
  players: string[] | null;
  starters: string[] | null;
  taxi: string[] | null;
  reserve: string[] | null;
  settings: RosterSettings;
}

export interface SleeperUser {
  user_id: string;
  display_name: string;
  avatar: string | null;
  metadata?: { team_name?: string } | null;
}

export interface SleeperMatchup {
  roster_id: number;
  matchup_id: number | null;
  points: number;
  starters: string[] | null;
  players: string[] | null;
  starters_points?: number[] | null;
  players_points?: Record<string, number> | null;
}

/** Winners bracket game. r = round (1-based), p = placement game (1 = championship, 3, 5). */
export interface BracketGame {
  m: number;
  r: number;
  t1: number | { w?: number; l?: number } | null;
  t2: number | { w?: number; l?: number } | null;
  w: number | null;
  l: number | null;
  p?: number;
}

export interface TradedPick {
  season: string;
  round: number;
  roster_id: number; // original owner's roster
  owner_id: number; // current owner's roster
  previous_owner_id: number;
}

export interface SleeperTransaction {
  transaction_id: string;
  type: string; // 'trade' | 'waiver' | 'free_agent'
  status: string; // 'complete' | ...
  roster_ids: number[];
  adds: Record<string, number> | null; // player_id -> receiving roster_id
  drops: Record<string, number> | null;
  draft_picks: TradedPick[];
  waiver_budget: { sender: number; receiver: number; amount: number }[];
  created: number; // epoch ms
  leg: number; // week
}

export interface SleeperDraft {
  draft_id: string;
  status: string; // 'complete' | 'pre_draft' | ...
  season: string;
  type?: string; // 'linear' | 'snake' | 'auction'
  draft_order: Record<string, number> | null; // user_id -> slot (1-based)
  /** Slot (1-based, as string key) -> roster that originally owns the pick. */
  slot_to_roster_id?: Record<string, number> | null;
}

export interface SleeperDraftPick {
  round: number;
  draft_slot: number;
  pick_no: number;
  /** The roster the player was drafted TO (follows trades), not the slot owner. */
  roster_id: number;
  picked_by: string;
  player_id: string;
}

export interface NflState {
  week: number;
  season: string;
  season_type: string; // 'pre' | 'regular' | 'post' | 'off'
  league_season: string;
}

export interface ProjectionEntry {
  player_id: string;
  stats: Record<string, number>;
}
