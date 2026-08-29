# Dynasty League Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A read-only public website for a 12-team Sleeper superflex dynasty league showing history, live projected rookie draft order, trades, standings, and records.

**Architecture:** Next.js App Router site on Vercel with ISR caching over Sleeper's public API. All computation lives in pure, unit-tested modules under `lib/`; pages are thin server components. One committed JSON file (`data/players.json`) replaces the oversized players endpoint. No database, no auth.

**Tech Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · Vitest · tsx (scripts)

**Spec:** `docs/superpowers/specs/2026-08-28-dynasty-site-design.md` — read it first. Key league facts: anchor league ID `1334414791476801536` (2026), chain back to 2022, same 12 owners throughout, playoffs start week 15 (regular season = weeks 1–14), 6 playoff teams, 3 divisions.

**Conventions used throughout:**
- Sleeper fractional totals are split fields: real value = `whole + decimal/100` (e.g., `ppts: 2490, ppts_decimal: 47` → 2490.47). Always combine via `combinePoints`.
- Team-defense player IDs are team abbreviations (`"NYG"`), everything else is numeric strings.
- All money/points rounding: 2 decimals via `round2`.
- Commit after every task. Single-line messages, no footers.

---

## File Structure

```
app/
  layout.tsx            # nav, footer, theme shell
  globals.css           # Tailwind v4 import + retro-gridiron theme tokens
  page.tsx              # Home
  teams/page.tsx        # team index
  teams/[userId]/page.tsx
  history/page.tsx
  draft/page.tsx
  trades/page.tsx
  records/page.tsx
lib/
  util.ts               # combinePoints, round2, isTeamDefense
  sleeper/types.ts      # raw API shapes
  sleeper/client.ts     # typed fetchers with per-endpoint ISR revalidate
  players.ts            # loads data/players.json, unknown-player fallback
  scoring.ts            # stat line × scoring_settings → points
  lineup.ts             # optimal lineup solver
  standings.ts          # standings + playoff seeding
  bracket.ts            # playoff finishes + playoff game list from winners bracket
  draft-order.ts        # the league's draft order rule + target-season selection
  projections.ts        # projection scoring, schedule pairing, season blend
  history.ts            # career stats, season summaries, head-to-head
  records.ts            # record book + streaks
  trades.ts             # normalize trade transactions, filters
  data.ts               # network assemblers: league chain, SeasonInput, draft context
data/players.json       # trimmed player DB (generated, committed)
scripts/update-players.ts
scripts/capture-fixtures.ts
tests/                  # vitest specs + tests/fixtures/*.json (real league data)
.github/workflows/update-players.yml
```

---

### Task 1: Scaffold the Next.js project

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`
- Create: `app/layout.tsx`, `app/globals.css`, `app/page.tsx`
- Create: `tests/smoke.test.ts`
- Modify: `.gitignore`

Manual scaffold (no `create-next-app` — the directory already has `docs/` and `.git`).

- [ ] **Step 1: Write config files**

`package.json`:
```json
{
  "name": "dynasty-site",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run",
    "capture-fixtures": "tsx scripts/capture-fixtures.ts",
    "update-players": "tsx scripts/update-players.ts"
  },
  "dependencies": {
    "next": "^15.4.0",
    "react": "^19.1.0",
    "react-dom": "^19.1.0"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4.1.0",
    "@types/node": "^24.0.0",
    "@types/react": "^19.1.0",
    "@types/react-dom": "^19.1.0",
    "tailwindcss": "^4.1.0",
    "tsx": "^4.19.0",
    "typescript": "^5.8.0",
    "vitest": "^3.2.0"
  }
}
```

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

`next.config.ts`:
```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {};

export default nextConfig;
```

`postcss.config.mjs`:
```js
export default { plugins: { '@tailwindcss/postcss': {} } };
```

`vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname) } },
  test: { include: ['tests/**/*.test.ts'] },
});
```

Append to `.gitignore`:
```
node_modules/
.next/
next-env.d.ts
*.tsbuildinfo
```

- [ ] **Step 2: Write minimal app shell**

`app/globals.css` (theme tokens land in Task 15; keep the import now):
```css
@import "tailwindcss";
```

`app/layout.tsx`:
```tsx
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Dynasty',
  description: '12-team superflex dynasty league — history, draft order, trades, records',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

`app/page.tsx`:
```tsx
export default function Home() {
  return <main className="p-8">Dynasty site scaffold</main>;
}
```

`tests/smoke.test.ts`:
```ts
import { describe, it, expect } from 'vitest';

describe('toolchain', () => {
  it('runs tests', () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 3: Install and verify**

Run: `npm install`
Run: `npm test` — Expected: 1 passed
Run: `npm run build` — Expected: compiles, one static route `/`

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Scaffold Next.js + Tailwind + Vitest project"
```

---

### Task 2: Utilities, Sleeper types, and API client

**Files:**
- Create: `lib/util.ts`, `lib/sleeper/types.ts`, `lib/sleeper/client.ts`
- Test: `tests/util.test.ts`

- [ ] **Step 1: Write failing test**

`tests/util.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { combinePoints, round2, isTeamDefense } from '@/lib/util';

describe('combinePoints', () => {
  it('combines whole and hundredths', () => {
    expect(combinePoints(2490, 47)).toBe(2490.47);
  });
  it('defaults missing parts to 0', () => {
    expect(combinePoints(undefined, undefined)).toBe(0);
    expect(combinePoints(100, undefined)).toBe(100);
  });
});

describe('round2', () => {
  it('rounds to 2 decimals', () => {
    expect(round2(1.005 + 2.005)).toBe(3.01);
  });
});

describe('isTeamDefense', () => {
  it('detects team abbreviations', () => {
    expect(isTeamDefense('NYG')).toBe(true);
    expect(isTeamDefense('KC')).toBe(true);
    expect(isTeamDefense('4039')).toBe(false);
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run tests/util.test.ts` — Expected: FAIL (module not found)

- [ ] **Step 3: Implement**

`lib/util.ts`:
```ts
export const combinePoints = (whole = 0, decimal = 0): number => whole + decimal / 100;

export const round2 = (n: number): number => Math.round(n * 100) / 100;

export const isTeamDefense = (id: string): boolean => /^[A-Z]{2,3}$/.test(id);
```

`lib/sleeper/types.ts` (shapes verified against the live API 2026-08-28):
```ts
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
  draft_order: Record<string, number> | null; // user_id -> slot (1-based)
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
```

`lib/sleeper/client.ts`:
```ts
import type {
  SleeperLeague, SleeperRoster, SleeperUser, SleeperMatchup, BracketGame,
  SleeperTransaction, TradedPick, SleeperDraft, NflState, ProjectionEntry,
} from './types';

const V1 = 'https://api.sleeper.app/v1';

/** ISR lifetimes (seconds). frozen = past seasons; live = current-season data. */
export const REVAL = { frozen: 604800, live: 300, projections: 21600, state: 3600 } as const;

async function fetchJson<T>(url: string, revalidate: number): Promise<T> {
  const res = await fetch(url, { next: { revalidate } });
  if (!res.ok) throw new Error(`Sleeper API ${res.status}: ${url}`);
  return res.json() as Promise<T>;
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
```

- [ ] **Step 4: Run tests + typecheck**

Run: `npx vitest run tests/util.test.ts` — Expected: PASS
Run: `npx tsc --noEmit` — Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add lib tests && git commit -m "Add util helpers, Sleeper types, and API client"
```

---

### Task 3: Capture real-league test fixtures

**Files:**
- Create: `scripts/capture-fixtures.ts`
- Create (generated): `tests/fixtures/*.json`

Fixtures come from the real league so tests validate against reality. Matchups are trimmed to `{roster_id, matchup_id, points}` to keep fixtures small — history/records only need scores.

- [ ] **Step 1: Write the script**

`scripts/capture-fixtures.ts`:
```ts
import { writeFileSync, mkdirSync } from 'node:fs';

const V1 = 'https://api.sleeper.app/v1';
const ANCHOR = '1334414791476801536'; // 2026 league
const DIR = 'tests/fixtures';

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json() as Promise<T>;
}

function save(name: string, data: unknown) {
  writeFileSync(`${DIR}/${name}.json`, JSON.stringify(data));
  console.log('saved', name);
}

async function main() {
  mkdirSync(DIR, { recursive: true });

  // Walk the chain newest -> oldest
  const leagues: any[] = [];
  let id: string | null = ANCHOR;
  while (id) {
    const lg: any = await get(`${V1}/league/${id}`);
    leagues.push(lg);
    id = lg.previous_league_id;
  }
  save('leagues', leagues);

  for (const lg of leagues) {
    const s = lg.season;
    save(`users_${s}`, await get(`${V1}/league/${lg.league_id}/users`));
    save(`rosters_${s}`, await get(`${V1}/league/${lg.league_id}/rosters`));
    save(`bracket_${s}`, await get(`${V1}/league/${lg.league_id}/winners_bracket`));

    const matchups: Record<number, unknown> = {};
    for (let w = 1; w <= 17; w++) {
      const m = await get<any[]>(`${V1}/league/${lg.league_id}/matchups/${w}`);
      matchups[w] = m.map(({ roster_id, matchup_id, points }) => ({ roster_id, matchup_id, points }));
    }
    save(`matchups_${s}`, matchups);

    const trades: unknown[] = [];
    for (let w = 1; w <= 18; w++) {
      const tx = await get<any[]>(`${V1}/league/${lg.league_id}/transactions/${w}`);
      trades.push(...tx.filter((t) => t.type === 'trade' && t.status === 'complete'));
    }
    save(`trades_${s}`, trades);
  }

  save('traded_picks_2026', await get(`${V1}/league/${ANCHOR}/traded_picks`));
  const drafts = await get<any[]>(`${V1}/league/${ANCHOR}/drafts`);
  save('draft_2026', await get(`${V1}/draft/${drafts[0].draft_id}`));

  // Week-1 projections trimmed to rostered players
  const rosters = await get<any[]>(`${V1}/league/${ANCHOR}/rosters`);
  const rostered = new Set(rosters.flatMap((r) => r.players ?? []));
  const proj = await get<any[]>(
    `https://api.sleeper.app/projections/nfl/2026/1?season_type=regular` +
      `&position[]=QB&position[]=RB&position[]=WR&position[]=TE&position[]=DEF`,
  );
  save(
    'projections_2026_wk1',
    proj
      .filter((p) => rostered.has(p.player_id))
      .map(({ player_id, stats }) => ({ player_id, stats })),
  );
}

main();
```

- [ ] **Step 2: Run it**

Run: `npm run capture-fixtures`
Expected: ~25 `saved <name>` lines, no errors. Verify: `ls tests/fixtures` shows `leagues.json`, `users_2022..2026`, `rosters_*`, `bracket_*`, `matchups_*`, `trades_*`, `traded_picks_2026.json`, `draft_2026.json`, `projections_2026_wk1.json`.

- [ ] **Step 3: Commit**

```bash
git add scripts tests/fixtures && git commit -m "Add fixture capture script and real-league fixtures"
```

---

### Task 4: Player database script + weekly refresh Action

**Files:**
- Create: `scripts/update-players.ts`, `lib/players.ts`, `.github/workflows/update-players.yml`
- Create (generated): `data/players.json`
- Test: `tests/players.test.ts`

The full `/v1/players/nfl` payload is ~15MB — too big to fetch per request or cache on Vercel. Trim to fantasy positions and commit.

- [ ] **Step 1: Write the trim script**

`scripts/update-players.ts`:
```ts
import { writeFileSync, mkdirSync } from 'node:fs';

const KEEP = new Set(['QB', 'RB', 'WR', 'TE', 'K', 'DEF']);

async function main() {
  const res = await fetch('https://api.sleeper.app/v1/players/nfl');
  if (!res.ok) throw new Error(`players fetch failed: ${res.status}`);
  const all = (await res.json()) as Record<string, any>;

  const trimmed: Record<string, { n: string; p: string; t: string | null }> = {};
  for (const [id, pl] of Object.entries(all)) {
    if (!KEEP.has(pl.position)) continue;
    trimmed[id] = {
      n: pl.full_name ?? `${pl.first_name ?? id} ${pl.last_name ?? ''}`.trim(),
      p: pl.position,
      t: pl.team ?? null,
    };
  }
  mkdirSync('data', { recursive: true });
  writeFileSync('data/players.json', JSON.stringify(trimmed));
  console.log(`wrote ${Object.keys(trimmed).length} players`);
}

main();
```

- [ ] **Step 2: Run it**

Run: `npm run update-players`
Expected: `wrote <N> players` with N in the thousands. Check size: `data/players.json` should be well under 2MB.

- [ ] **Step 3: Write failing test for the loader**

`tests/players.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { playerInfo } from '@/lib/players';

describe('playerInfo', () => {
  it('resolves a real player from the committed DB', () => {
    // 4039 is on a league roster; any real id works — it must have a name and position
    const p = playerInfo('4039');
    expect(p.n.length).toBeGreaterThan(2);
    expect(['QB', 'RB', 'WR', 'TE', 'K', 'DEF']).toContain(p.p);
  });
  it('falls back for team defenses missing from the DB shape', () => {
    const p = playerInfo('NYG');
    expect(p.p).toBe('DEF');
    expect(p.n).toMatch(/NYG/);
  });
  it('never crashes on unknown ids', () => {
    expect(playerInfo('99999999')).toEqual({ n: 'Unknown Player', p: '?', t: null });
  });
});
```

Run: `npx vitest run tests/players.test.ts` — Expected: FAIL (no lib/players)

- [ ] **Step 4: Implement the loader**

`lib/players.ts`:
```ts
import raw from '@/data/players.json';
import { isTeamDefense } from '@/lib/util';

export interface PlayerInfo {
  n: string; // name
  p: string; // position
  t: string | null; // NFL team
}

const players = raw as Record<string, PlayerInfo>;

export function playerInfo(id: string): PlayerInfo {
  const hit = players[id];
  if (hit) return hit;
  if (isTeamDefense(id)) return { n: `${id} Defense`, p: 'DEF', t: id };
  return { n: 'Unknown Player', p: '?', t: null };
}
```

Note: team defenses DO exist in the players endpoint keyed by abbreviation with `position: "DEF"`; the fallback covers a stale DB. If the test's `4039` id is somehow missing, pick any player id from `tests/fixtures/rosters_2026.json` instead.

- [ ] **Step 5: Run tests**

Run: `npx vitest run tests/players.test.ts` — Expected: PASS

- [ ] **Step 6: Add weekly refresh workflow**

`.github/workflows/update-players.yml`:
```yaml
name: Update player DB
on:
  schedule:
    - cron: '0 10 * * 2' # Tuesdays 10:00 UTC
  workflow_dispatch:
jobs:
  update:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm ci
      - run: npm run update-players
      - name: Commit if changed
        run: |
          git config user.name "player-db-bot"
          git config user.email "actions@users.noreply.github.com"
          git add data/players.json
          git diff --cached --quiet || git commit -m "Refresh player DB"
          git push
```

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "Add trimmed player DB, loader, and weekly refresh action"
```

---

### Task 5: Scoring module

**Files:**
- Create: `lib/scoring.ts`
- Test: `tests/scoring.test.ts`

- [ ] **Step 1: Write failing test**

`tests/scoring.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { scoreStats } from '@/lib/scoring';

const league = JSON.parse(readFileSync('tests/fixtures/leagues.json', 'utf8'))[0]; // 2026

describe('scoreStats', () => {
  it('applies weights for known stats and ignores unknown ones', () => {
    const scoring = { rec: 0.25, rec_yd: 0.1, rec_td: 6, bonus_rec_te: 0.5 };
    const stats = { rec: 4, rec_yd: 50, rec_td: 1, bonus_rec_te: 4, adp_dd_ppr: 138 };
    // 4*0.25 + 50*0.1 + 6 + 4*0.5 = 1 + 5 + 6 + 2 = 14 (adp ignored: not in scoring)
    expect(scoreStats(stats, scoring)).toBe(14);
  });

  it('works with the real league scoring settings', () => {
    // 250 pass yds, 2 pass TD, 1 INT with league settings:
    // 250*0.04 + 2*4 + 1*(-2) = 10 + 8 - 2 = 16
    const stats = { pass_yd: 250, pass_td: 2, pass_int: 1 };
    expect(scoreStats(stats, league.scoring_settings)).toBe(16);
  });

  it('returns 0 for empty stats', () => {
    expect(scoreStats({}, league.scoring_settings)).toBe(0);
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run tests/scoring.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement**

`lib/scoring.ts`:
```ts
import { round2 } from '@/lib/util';

/** Score a raw stat line with the league's scoring_settings. Stats without a weight score 0. */
export function scoreStats(
  stats: Record<string, number>,
  scoring: Record<string, number>,
): number {
  let total = 0;
  for (const [stat, value] of Object.entries(stats)) {
    const weight = scoring[stat];
    if (weight) total += weight * value;
  }
  return round2(total);
}
```

- [ ] **Step 4: Run test**

Run: `npx vitest run tests/scoring.test.ts` — Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/scoring.ts tests/scoring.test.ts && git commit -m "Add scoring module"
```

---

### Task 6: Optimal lineup solver

**Files:**
- Create: `lib/lineup.ts`
- Test: `tests/lineup.test.ts`

Slot eligibility is nested (RB ⊂ FLEX ⊂ SUPER_FLEX; QB ⊂ SUPER_FLEX), so filling most-restrictive slots first with the best available player is exact.

- [ ] **Step 1: Write failing test**

`tests/lineup.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { optimalLineup, type LineupPlayer } from '@/lib/lineup';

const P = (playerId: string, position: string, points: number): LineupPlayer => ({
  playerId, position, points,
});

const LEAGUE_SLOTS = [
  'QB', 'RB', 'RB', 'WR', 'WR', 'TE',
  'FLEX', 'FLEX', 'FLEX', 'FLEX', 'SUPER_FLEX', 'DEF',
  'BN', 'BN', 'BN',
];

describe('optimalLineup', () => {
  it('puts a second QB in the superflex when better than remaining skill players', () => {
    const players = [
      P('qb1', 'QB', 25), P('qb2', 'QB', 20),
      P('rb1', 'RB', 15), P('rb2', 'RB', 14), P('rb3', 'RB', 8),
      P('wr1', 'WR', 13), P('wr2', 'WR', 12), P('wr3', 'WR', 11),
      P('wr4', 'WR', 10), P('wr5', 'WR', 9),
      P('te1', 'TE', 7), P('te2', 'TE', 5),
      P('def', 'DEF', 6),
    ];
    const { total, starters } = optimalLineup(players, LEAGUE_SLOTS);
    // QB 25 + RB 15+14 + WR 13+12 + TE 7 + FLEX 11+10+9+8 + SF qb2 20 + DEF 6 = 150
    expect(total).toBe(150);
    expect(starters.map((s) => s.playerId)).toContain('qb2');
  });

  it('puts a skill player in the superflex when no second QB is worth it', () => {
    const players = [
      P('qb1', 'QB', 25), P('qb2', 'QB', 2),
      P('rb1', 'RB', 15), P('rb2', 'RB', 14), P('rb3', 'RB', 8), P('rb4', 'RB', 6),
      P('wr1', 'WR', 13), P('wr2', 'WR', 12), P('wr3', 'WR', 11),
      P('wr4', 'WR', 10), P('wr5', 'WR', 9),
      P('te1', 'TE', 7),
      P('def', 'DEF', 3),
    ];
    const { total, starters } = optimalLineup(players, LEAGUE_SLOTS);
    // QB 25 + 15+14 + 13+12 + 7 + FLEX 11,10,9,8 + SF rb4 6 + DEF 3 = 133
    expect(total).toBe(133);
    expect(starters.map((s) => s.playerId)).toContain('rb4');
    expect(starters.map((s) => s.playerId)).not.toContain('qb2');
  });

  it('handles short rosters without crashing', () => {
    const { total } = optimalLineup([P('qb1', 'QB', 10)], LEAGUE_SLOTS);
    expect(total).toBe(10);
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run tests/lineup.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement**

`lib/lineup.ts`:
```ts
import { round2 } from '@/lib/util';

export interface LineupPlayer {
  playerId: string;
  position: string;
  points: number;
}

const ELIGIBILITY: Record<string, string[]> = {
  QB: ['QB'],
  RB: ['RB'],
  WR: ['WR'],
  TE: ['TE'],
  K: ['K'],
  DEF: ['DEF'],
  FLEX: ['RB', 'WR', 'TE'],
  SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'],
};

/**
 * Fill most-restrictive slots first with the best eligible player.
 * Exact for nested eligibility families (this league's slots).
 */
export function optimalLineup(
  players: LineupPlayer[],
  rosterPositions: string[],
): { total: number; starters: LineupPlayer[] } {
  const slots = rosterPositions
    .filter((p) => p !== 'BN' && ELIGIBILITY[p])
    .sort((a, b) => ELIGIBILITY[a].length - ELIGIBILITY[b].length);
  const pool = [...players].sort((a, b) => b.points - a.points);
  const used = new Set<string>();
  const starters: LineupPlayer[] = [];
  let total = 0;
  for (const slot of slots) {
    const pick = pool.find(
      (p) => !used.has(p.playerId) && ELIGIBILITY[slot].includes(p.position),
    );
    if (!pick) continue;
    used.add(pick.playerId);
    starters.push(pick);
    total += pick.points;
  }
  return { total: round2(total), starters };
}
```

- [ ] **Step 4: Run test**

Run: `npx vitest run tests/lineup.test.ts` — Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/lineup.ts tests/lineup.test.ts && git commit -m "Add optimal lineup solver"
```

---

### Task 7: Standings + playoff seeding

**Files:**
- Create: `lib/standings.ts`
- Test: `tests/standings.test.ts`

- [ ] **Step 1: Write failing test**

`tests/standings.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildStandings, playoffSeeds } from '@/lib/standings';

const rosters = JSON.parse(readFileSync('tests/fixtures/rosters_2025.json', 'utf8'));
const users = JSON.parse(readFileSync('tests/fixtures/users_2025.json', 'utf8'));
const bracket = JSON.parse(readFileSync('tests/fixtures/bracket_2025.json', 'utf8'));

describe('buildStandings', () => {
  it('sorts by wins then points-for and combines decimal fields', () => {
    const s = buildStandings(rosters, users);
    expect(s).toHaveLength(12);
    for (let i = 1; i < s.length; i++) {
      const prev = s[i - 1];
      const cur = s[i];
      expect(prev.wins > cur.wins || (prev.wins === cur.wins && prev.pf >= cur.pf)).toBe(true);
    }
    // roster 1 in 2025: ppts 2490 + 47/100
    const r1 = s.find((t) => t.rosterId === 1)!;
    expect(r1.maxPf).toBe(2490.47);
    expect(r1.name.length).toBeGreaterThan(0);
  });
});

describe('playoffSeeds', () => {
  it('reproduces the six 2025 bracket participants with bye teams as top-2 seeds', () => {
    const seeds = playoffSeeds(buildStandings(rosters, users), 6);
    expect(seeds).toHaveLength(6);
    // Bracket round 1 has rosters 9,3,7,1; rosters 2 and 12 had byes (seeds 1-2)
    const bracketTeams = new Set(
      bracket.flatMap((g: any) => [g.t1, g.t2]).filter((t: any) => typeof t === 'number'),
    );
    expect(new Set(seeds.map((t) => t.rosterId))).toEqual(bracketTeams);
    expect(seeds.slice(0, 2).map((t) => t.rosterId).sort((a, b) => a - b)).toEqual([2, 12]);
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run tests/standings.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement**

`lib/standings.ts`:
```ts
import { combinePoints } from '@/lib/util';
import type { SleeperRoster, SleeperUser } from '@/lib/sleeper/types';

export interface TeamStanding {
  rosterId: number;
  userId: string;
  name: string;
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
  const divisionWinners = [...winners.values()].sort((a, b) => b.wins - a.wins || b.pf - a.pf);
  const wildcards = standings
    .filter((t) => !divisionWinners.includes(t))
    .slice(0, playoffTeams - divisionWinners.length);
  return [...divisionWinners, ...wildcards];
}
```

- [ ] **Step 4: Run test**

Run: `npx vitest run tests/standings.test.ts` — Expected: PASS. If the seed test fails on order (not membership), Sleeper's seed rule differed that year — check `playoff_seed_type` in the league fixture and adjust ONLY the top-2 assertion, keeping membership.

- [ ] **Step 5: Commit**

```bash
git add lib/standings.ts tests/standings.test.ts && git commit -m "Add standings and playoff seeding"
```

---

### Task 8: Bracket finishes + playoff game list

**Files:**
- Create: `lib/bracket.ts`
- Test: `tests/bracket.test.ts`

- [ ] **Step 1: Write failing test**

`tests/bracket.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { playoffFinishes, playoffGames, bracketRosterIds } from '@/lib/bracket';

const bracket2025 = JSON.parse(readFileSync('tests/fixtures/bracket_2025.json', 'utf8'));

describe('playoffFinishes', () => {
  it('derives 2025 finishes from placement games', () => {
    // Known 2025 results: champ roster 12, runner-up 2, 3rd 1, 4th 9, 5th 3, 6th 7
    expect(playoffFinishes(bracket2025)).toEqual({ 12: 1, 2: 2, 1: 3, 9: 4, 3: 5, 7: 6 });
  });
  it('returns partial results for an in-progress bracket', () => {
    const partial = bracket2025.map((g: any) => (g.p ? { ...g, w: null, l: null } : g));
    expect(playoffFinishes(partial)).toEqual({});
  });
});

describe('playoffGames', () => {
  it('maps rounds to weeks and lists real pairings only', () => {
    const games = playoffGames(bracket2025, 15);
    // 2025: 2 QF (wk15) + 2 SF + 5th place (wk16) + final + 3rd place (wk17)
    expect(games.filter((g) => g.week === 15)).toHaveLength(2);
    expect(games.filter((g) => g.week === 16)).toHaveLength(3);
    expect(games.filter((g) => g.week === 17)).toHaveLength(2);
    for (const g of games) {
      expect(typeof g.rosterIds[0]).toBe('number');
      expect(typeof g.rosterIds[1]).toBe('number');
    }
  });
});

describe('bracketRosterIds', () => {
  it('lists the 6 playoff rosters', () => {
    expect(bracketRosterIds(bracket2025)).toEqual(new Set([1, 2, 3, 7, 9, 12]));
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run tests/bracket.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement**

`lib/bracket.ts`:
```ts
import type { BracketGame } from '@/lib/sleeper/types';

/** rosterId -> final placement (1..6), only for decided placement games. */
export function playoffFinishes(bracket: BracketGame[]): Record<number, number> {
  const finish: Record<number, number> = {};
  for (const game of bracket) {
    if (game.p == null || game.w == null || game.l == null) continue;
    finish[game.w] = game.p;
    finish[game.l] = game.p + 1;
  }
  return finish;
}

/** Winners-bracket games with both participants known, mapped to NFL weeks. */
export function playoffGames(
  bracket: BracketGame[],
  playoffWeekStart: number,
): { week: number; rosterIds: [number, number] }[] {
  const games: { week: number; rosterIds: [number, number] }[] = [];
  for (const g of bracket) {
    if (typeof g.t1 !== 'number' || typeof g.t2 !== 'number') continue;
    games.push({ week: playoffWeekStart + g.r - 1, rosterIds: [g.t1, g.t2] });
  }
  return games;
}

export function bracketRosterIds(bracket: BracketGame[]): Set<number> {
  const ids = new Set<number>();
  for (const g of bracket) {
    if (typeof g.t1 === 'number') ids.add(g.t1);
    if (typeof g.t2 === 'number') ids.add(g.t2);
  }
  return ids;
}
```

- [ ] **Step 4: Run test**

Run: `npx vitest run tests/bracket.test.ts` — Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/bracket.ts tests/bracket.test.ts && git commit -m "Add bracket finishes and playoff game extraction"
```

---

### Task 9: Draft order rule (with real-world regression test)

**Files:**
- Create: `lib/draft-order.ts`
- Test: `tests/draft-order.test.ts`

The league rule (spec §Draft order algorithm), validated against reality: applied to final 2025 results it reproduces the actual 2026 rookie draft order 12-for-12. That check IS the regression test.

- [ ] **Step 1: Write failing test**

`tests/draft-order.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { draftOrder, winBucket, targetDraftSeason, type DraftOrderTeam } from '@/lib/draft-order';
import { playoffFinishes } from '@/lib/bracket';
import { combinePoints } from '@/lib/util';

const fx = (n: string) => JSON.parse(readFileSync(`tests/fixtures/${n}.json`, 'utf8'));

describe('winBucket', () => {
  it('buckets wins in threes', () => {
    expect([0, 1, 2].map(winBucket)).toEqual([0, 0, 0]);
    expect([3, 5].map(winBucket)).toEqual([1, 1]);
    expect([6, 8].map(winBucket)).toEqual([2, 2]);
    expect([9, 11].map(winBucket)).toEqual([3, 3]);
    expect([12, 14].map(winBucket)).toEqual([4, 4]);
  });
});

describe('draftOrder', () => {
  it('reproduces the actual 2026 rookie draft order from 2025 results', () => {
    const rosters = fx('rosters_2025');
    const finishes = playoffFinishes(fx('bracket_2025'));
    const teams: DraftOrderTeam[] = rosters.map((r: any) => ({
      rosterId: r.roster_id,
      wins: r.settings.wins,
      maxPf: combinePoints(r.settings.ppts, r.settings.ppts_decimal),
      playoffFinish: finishes[r.roster_id] ?? null,
    }));
    const order = draftOrder(teams);

    const draft = fx('draft_2026'); // draft_order: user_id -> slot
    const rosterToUser = new Map(rosters.map((r: any) => [r.roster_id, r.owner_id]));
    const slotToUser = new Map(
      Object.entries(draft.draft_order).map(([uid, slot]) => [slot as number, uid]),
    );
    order.forEach((team, i) => {
      expect(rosterToUser.get(team.rosterId)).toBe(slotToUser.get(i + 1));
    });
  });

  it('orders within a bucket by lower maxPF, then fewer wins', () => {
    const t = (rosterId: number, wins: number, maxPf: number): DraftOrderTeam => ({
      rosterId, wins, maxPf, playoffFinish: null,
    });
    const teams = [
      t(1, 2, 1900), t(2, 1, 1800), t(3, 4, 2000), t(4, 5, 1500), t(5, 3, 1500),
      t(6, 7, 2100),
      { rosterId: 7, wins: 8, maxPf: 2200, playoffFinish: 5 },
      { rosterId: 8, wins: 9, maxPf: 2100, playoffFinish: 6 },
      { rosterId: 9, wins: 9, maxPf: 2400, playoffFinish: 4 },
      { rosterId: 10, wins: 10, maxPf: 2500, playoffFinish: 3 },
      { rosterId: 11, wins: 11, maxPf: 2600, playoffFinish: 2 },
      { rosterId: 12, wins: 12, maxPf: 2700, playoffFinish: 1 },
    ];
    const ids = draftOrder(teams).map((x) => x.rosterId);
    // Bucket 0: r2 (1800) before r1 (1900). Bucket 1: maxPf tie 1500 -> r5 (3 wins)
    // before r4 (5 wins), then r3 (2000). Bucket 2: r6. QF losers: r7 (bucket 2)
    // before r8 (bucket 3). Then finish 4,3,2,1.
    expect(ids).toEqual([2, 1, 5, 4, 3, 6, 7, 8, 9, 10, 11, 12]);
  });
});

describe('targetDraftSeason', () => {
  it('advances to next class once the current rookie draft completes', () => {
    expect(targetDraftSeason('2026', 'complete')).toBe('2027');
    expect(targetDraftSeason('2027', 'pre_draft')).toBe('2027');
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run tests/draft-order.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement**

`lib/draft-order.ts`:
```ts
export interface DraftOrderTeam {
  rosterId: number;
  wins: number;
  maxPf: number;
  /** 1..6 for playoff teams (from playoffFinishes), null for non-playoff. */
  playoffFinish: number | null;
}

/** Win buckets of three: 0-2, 3-5, 6-8, 9-11, 12-14. */
export const winBucket = (wins: number): number => Math.floor(wins / 3);

/** Lower bucket first, then lower maxPF, then fewer wins (rare exact-tie fallback). */
const bucketRule = (a: DraftOrderTeam, b: DraftOrderTeam): number =>
  winBucket(a.wins) - winBucket(b.wins) || a.maxPf - b.maxPf || a.wins - b.wins;

/**
 * League rule: picks 1-6 = non-playoff teams by bucket rule;
 * picks 7-8 = quarterfinal losers (5th/6th) by bucket rule between themselves;
 * picks 9-12 = semifinalists by finish (4th -> 9, 3rd -> 10, 2nd -> 11, champ -> 12).
 */
export function draftOrder(teams: DraftOrderTeam[]): DraftOrderTeam[] {
  if (teams.length !== 12) throw new Error(`expected 12 teams, got ${teams.length}`);
  const nonPlayoff = teams.filter((t) => t.playoffFinish == null).sort(bucketRule);
  const qfLosers = teams
    .filter((t) => t.playoffFinish === 5 || t.playoffFinish === 6)
    .sort(bucketRule);
  const semis = teams
    .filter((t) => t.playoffFinish != null && t.playoffFinish <= 4)
    .sort((a, b) => b.playoffFinish! - a.playoffFinish!);
  return [...nonPlayoff, ...qfLosers, ...semis];
}

/** The draft page always shows the next class that has not been drafted yet. */
export function targetDraftSeason(latestLeagueSeason: string, latestDraftStatus: string): string {
  const s = parseInt(latestLeagueSeason, 10);
  return String(latestDraftStatus === 'complete' ? s + 1 : s);
}
```

- [ ] **Step 4: Run test**

Run: `npx vitest run tests/draft-order.test.ts` — Expected: PASS, including the 12/12 real-world regression. If the regression fails, the RULE understanding is wrong — stop and surface it to the user; do not "fix" the test.

- [ ] **Step 5: Commit**

```bash
git add lib/draft-order.ts tests/draft-order.test.ts && git commit -m "Add draft order rule with 2026 real-order regression test"
```

---

### Task 10: Projections module

**Files:**
- Create: `lib/projections.ts`
- Test: `tests/projections.test.ts`

Projected score for a team-week = optimal lineup over projected player points (future starters are unknowable, and the same number doubles as projected maxPF).

- [ ] **Step 1: Write failing test**

`tests/projections.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { scoreProjections, teamOptimal, pairings, projectSeason } from '@/lib/projections';

const fx = (n: string) => JSON.parse(readFileSync(`tests/fixtures/${n}.json`, 'utf8'));
const league2026 = fx('leagues')[0];

describe('scoreProjections', () => {
  it('scores real week-1 projections with league scoring', () => {
    const map = scoreProjections(fx('projections_2026_wk1'), league2026.scoring_settings);
    expect(map.size).toBeGreaterThan(100);
    const values = [...map.values()];
    expect(Math.max(...values)).toBeGreaterThan(10); // some starter projects into double digits
    expect(Math.min(...values)).toBeGreaterThanOrEqual(-5);
  });
});

describe('teamOptimal', () => {
  it('produces a plausible projected optimal for a real roster', () => {
    const map = scoreProjections(fx('projections_2026_wk1'), league2026.scoring_settings);
    const roster = fx('rosters_2026')[0];
    const total = teamOptimal(roster.players, map, league2026.roster_positions);
    expect(total).toBeGreaterThan(60); // 12 starters incl. 2 QBs in a superflex league
    expect(total).toBeLessThan(300);
  });
});

describe('pairings', () => {
  it('pairs rosters by matchup_id', () => {
    const pairs = pairings([
      { roster_id: 1, matchup_id: 2 },
      { roster_id: 6, matchup_id: 1 },
      { roster_id: 8, matchup_id: 2 },
      { roster_id: 11, matchup_id: 1 },
    ]);
    expect(pairs).toContainEqual([1, 8]);
    expect(pairs).toContainEqual([6, 11]);
    expect(pairs).toHaveLength(2);
  });
  it('ignores unmatched or null matchup ids', () => {
    expect(pairings([{ roster_id: 1, matchup_id: null }, { roster_id: 2, matchup_id: 3 }])).toEqual([]);
  });
});

describe('projectSeason', () => {
  it('blends base results with projected weeks', () => {
    const base = [
      { rosterId: 1, wins: 2, losses: 1, pf: 300, maxPf: 330 },
      { rosterId: 2, wins: 1, losses: 2, pf: 280, maxPf: 310 },
    ];
    const out = projectSeason(base, [
      { pairs: [[1, 2]], optimal: { 1: 100, 2: 110 } },
      { pairs: [[1, 2]], optimal: { 1: 120, 2: 90 } },
    ]);
    const t1 = out.find((t) => t.rosterId === 1)!;
    const t2 = out.find((t) => t.rosterId === 2)!;
    expect(t1).toEqual({ rosterId: 1, wins: 3, losses: 2, pf: 520, maxPf: 550 });
    expect(t2).toEqual({ rosterId: 2, wins: 2, losses: 3, pf: 480, maxPf: 510 });
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run tests/projections.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement**

`lib/projections.ts`:
```ts
import { scoreStats } from '@/lib/scoring';
import { optimalLineup } from '@/lib/lineup';
import { playerInfo } from '@/lib/players';
import { round2 } from '@/lib/util';
import type { ProjectionEntry } from '@/lib/sleeper/types';

/** player_id -> projected fantasy points under the league's scoring. */
export function scoreProjections(
  entries: ProjectionEntry[],
  scoring: Record<string, number>,
): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) map.set(e.player_id, scoreStats(e.stats ?? {}, scoring));
  return map;
}

/** Projected optimal-lineup total for a roster (also its projected maxPF for the week). */
export function teamOptimal(
  playerIds: string[] | null,
  projected: Map<string, number>,
  rosterPositions: string[],
): number {
  const pool = (playerIds ?? []).map((id) => ({
    playerId: id,
    position: playerInfo(id).p,
    points: projected.get(id) ?? 0,
  }));
  return optimalLineup(pool, rosterPositions).total;
}

/** Pair rosters by matchup_id. Unpaired or null ids are dropped. */
export function pairings(
  matchups: { roster_id: number; matchup_id: number | null }[],
): [number, number][] {
  const byId = new Map<number, number[]>();
  for (const m of matchups) {
    if (m.matchup_id == null) continue;
    byId.set(m.matchup_id, [...(byId.get(m.matchup_id) ?? []), m.roster_id]);
  }
  return [...byId.values()].filter((v) => v.length === 2) as [number, number][];
}

export interface SeasonLine {
  rosterId: number;
  wins: number;
  losses: number;
  pf: number;
  maxPf: number;
}

/** Add projected weeks onto actual base results. Projected pf === projected maxPf (optimal). */
export function projectSeason(
  base: SeasonLine[],
  remainingWeeks: { pairs: [number, number][]; optimal: Record<number, number> }[],
): SeasonLine[] {
  const out = new Map(base.map((t) => [t.rosterId, { ...t }]));
  for (const wk of remainingWeeks) {
    for (const [a, b] of wk.pairs) {
      const ta = out.get(a);
      const tb = out.get(b);
      if (!ta || !tb) continue;
      const pa = wk.optimal[a] ?? 0;
      const pb = wk.optimal[b] ?? 0;
      ta.pf = round2(ta.pf + pa);
      ta.maxPf = round2(ta.maxPf + pa);
      tb.pf = round2(tb.pf + pb);
      tb.maxPf = round2(tb.maxPf + pb);
      if (pa > pb) { ta.wins++; tb.losses++; }
      else if (pb > pa) { tb.wins++; ta.losses++; }
    }
  }
  return [...out.values()];
}
```

- [ ] **Step 4: Run test**

Run: `npx vitest run tests/projections.test.ts` — Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/projections.ts tests/projections.test.ts && git commit -m "Add projections scoring, schedule pairing, and season blend"
```

---

### Task 11: History module

**Files:**
- Create: `lib/history.ts`
- Test: `tests/history.test.ts`

Career W-L = regular-season games only; playoff W-L tracked separately (winners-bracket games only). Consolation-week games count for nothing anywhere.

- [ ] **Step 1: Write failing test**

`tests/history.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { careerStats, seasonSummaries, headToHead, type SeasonInput } from '@/lib/history';

const fx = (n: string) => JSON.parse(readFileSync(`tests/fixtures/${n}.json`, 'utf8'));
const leagues = fx('leagues'); // newest first: 2026..2022

function seasonInput(season: string, throughWeek: number): SeasonInput {
  const lg = leagues.find((l: any) => l.season === season);
  return {
    season,
    users: fx(`users_${season}`),
    rosters: fx(`rosters_${season}`),
    matchupsByWeek: fx(`matchups_${season}`),
    bracket: fx(`bracket_${season}`),
    playoffWeekStart: lg.settings.playoff_week_start,
    throughWeek,
  };
}

const completed = ['2022', '2023', '2024', '2025'].map((s) => seasonInput(s, 18));

describe('careerStats', () => {
  it('computed regular-season W-L matches Sleeper roster settings for 2025', () => {
    const stats = careerStats([seasonInput('2025', 18)]);
    const rosters = fx('rosters_2025');
    for (const r of rosters) {
      const owner = stats.find((s) => s.userId === r.owner_id)!;
      expect(owner.wins, `wins for ${owner.name}`).toBe(r.settings.wins);
      expect(owner.losses, `losses for ${owner.name}`).toBe(r.settings.losses);
    }
  });

  it('counts championships across all seasons', () => {
    const stats = careerStats(completed);
    const totalTitles = stats.reduce((n, s) => n + s.championships, 0);
    expect(totalTitles).toBe(4); // one champion per completed season
    expect(stats.reduce((n, s) => n + s.runnerUps, 0)).toBe(4);
  });

  it('tracks highest single week per owner', () => {
    const stats = careerStats(completed);
    for (const s of stats) {
      expect(s.highWeek.points).toBeGreaterThan(80);
      expect(s.highWeek.season).toMatch(/^20\d\d$/);
    }
  });

  it('contributes nothing for a season with no completed weeks', () => {
    const stats = careerStats([seasonInput('2026', 0)]);
    for (const s of stats) {
      expect(s.wins + s.losses + s.ties).toBe(0);
      expect(s.seasons).toBe(1);
    }
  });
});

describe('seasonSummaries', () => {
  it('names a champion for every completed season', () => {
    const sums = seasonSummaries(completed);
    expect(sums).toHaveLength(4);
    for (const s of sums) expect(s.championUserId).toBeTruthy();
  });
});

describe('headToHead', () => {
  it('is symmetric: A beats B iff B loses to A', () => {
    const h2h = headToHead(completed);
    const ids = Object.keys(h2h);
    expect(ids).toHaveLength(12);
    for (const a of ids) {
      for (const b of ids) {
        if (a === b) continue;
        expect(h2h[a][b].w).toBe(h2h[b][a].l);
        expect(h2h[a][b].t).toBe(h2h[b][a].t);
      }
    }
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run tests/history.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement**

`lib/history.ts`:
```ts
import { round2 } from '@/lib/util';
import { playoffFinishes, playoffGames, bracketRosterIds } from '@/lib/bracket';
import { buildStandings, teamName, type TeamStanding } from '@/lib/standings';
import type { SleeperRoster, SleeperUser, BracketGame } from '@/lib/sleeper/types';

/** Trimmed matchup cell — all history/records math needs only these fields. */
export interface MatchupCell {
  roster_id: number;
  matchup_id: number | null;
  points: number;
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
            name: nameByRoster.get(me.roster_id) ?? `Roster ${me.roster_id}`,
            points: me.points,
            oppRosterId: opp.roster_id,
            oppUserId: userByRoster.get(opp.roster_id) ?? '',
            oppName: nameByRoster.get(opp.roster_id) ?? `Roster ${opp.roster_id}`,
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
  const latest = seasons[seasons.length - 1];
  for (const u of latest.users) {
    byUser.set(u.user_id, {
      userId: u.user_id,
      name: u.display_name,
      seasons: 0, wins: 0, losses: 0, ties: 0, winPct: 0, pf: 0, pa: 0,
      playoffWins: 0, playoffLosses: 0, playoffApps: 0,
      championships: 0, runnerUps: 0, bestFinish: null,
      highWeek: { points: 0, season: '', week: 0 },
    });
  }

  for (const s of seasons) {
    for (const r of s.rosters) byUser.get(r.owner_id) && byUser.get(r.owner_id)!.seasons++;
    const finishes = playoffFinishes(s.bracket);
    const inBracket = bracketRosterIds(s.bracket);
    const userByRoster = new Map(s.rosters.map((r) => [r.roster_id, r.owner_id]));
    for (const rid of inBracket) {
      const c = byUser.get(userByRoster.get(rid) ?? '');
      if (c) c.playoffApps++;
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
```

- [ ] **Step 4: Run test**

Run: `npx vitest run tests/history.test.ts` — Expected: PASS. The W-L-vs-Sleeper-settings test is the canary: if it fails, week filtering (playoff vs consolation) is wrong.

- [ ] **Step 5: Commit**

```bash
git add lib/history.ts tests/history.test.ts && git commit -m "Add history module: career stats, season summaries, head-to-head"
```

---

### Task 12: Records module

**Files:**
- Create: `lib/records.ts`
- Test: `tests/records.test.ts`

- [ ] **Step 1: Write failing test**

`tests/records.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { recordBook, streaks } from '@/lib/records';
import { allGames, type SeasonInput } from '@/lib/history';

const fx = (n: string) => JSON.parse(readFileSync(`tests/fixtures/${n}.json`, 'utf8'));
const leagues = fx('leagues');

const seasons: SeasonInput[] = ['2022', '2023', '2024', '2025'].map((season) => ({
  season,
  users: fx(`users_${season}`),
  rosters: fx(`rosters_${season}`),
  matchupsByWeek: fx(`matchups_${season}`),
  bracket: fx(`bracket_${season}`),
  playoffWeekStart: leagues.find((l: any) => l.season === season).settings.playoff_week_start,
  throughWeek: 18,
}));

const games = allGames(seasons);

describe('recordBook', () => {
  const book = recordBook(games);

  it('produces sorted top-5 lists', () => {
    expect(book.highWeek).toHaveLength(5);
    expect(book.highWeek[0].points).toBeGreaterThanOrEqual(book.highWeek[4].points);
    expect(book.lowWeek[0].points).toBeLessThanOrEqual(book.lowWeek[4].points);
    expect(book.blowouts[0].margin).toBeGreaterThanOrEqual(book.blowouts[4].margin);
    expect(book.closest[0].margin).toBeLessThanOrEqual(book.closest[4].margin);
  });

  it('high week beats every playoff high', () => {
    expect(book.highWeek[0].points).toBeGreaterThanOrEqual(book.playoffHigh[0].points);
  });

  it('margins are positive and closest games are tight', () => {
    expect(book.closest[0].margin).toBeGreaterThan(0);
    expect(book.closest[0].margin).toBeLessThan(10);
  });
});

describe('streaks', () => {
  it('finds a longest win and loss streak of at least 3 games', () => {
    const s = streaks(games);
    expect(s.win[0].length).toBeGreaterThanOrEqual(3);
    expect(s.loss[0].length).toBeGreaterThanOrEqual(3);
    expect(s.win[0].userId).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run tests/records.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement**

`lib/records.ts`:
```ts
import { round2 } from '@/lib/util';
import type { GameResult } from '@/lib/history';

export interface MarginGame extends GameResult {
  margin: number;
}

const top = <T>(items: T[], score: (x: T) => number, dir: 'asc' | 'desc', n = 5): T[] =>
  [...items].sort((a, b) => (dir === 'desc' ? score(b) - score(a) : score(a) - score(b))).slice(0, n);

export function recordBook(games: GameResult[]) {
  const wins = games
    .filter((g) => g.points > g.oppPoints)
    .map((g) => ({ ...g, margin: round2(g.points - g.oppPoints) }));
  return {
    highWeek: top(games, (g) => g.points, 'desc'),
    lowWeek: top(games.filter((g) => !g.playoff), (g) => g.points, 'asc'),
    blowouts: top(wins, (g) => g.margin, 'desc'),
    closest: top(wins.filter((g) => g.margin > 0), (g) => g.margin, 'asc'),
    playoffHigh: top(games.filter((g) => g.playoff), (g) => g.points, 'desc'),
  };
}

export interface Streak {
  userId: string;
  name: string;
  length: number;
  from: { season: string; week: number };
  to: { season: string; week: number };
}

/** Longest win/loss streaks over regular-season games in chronological order. */
export function streaks(games: GameResult[]): { win: Streak[]; loss: Streak[] } {
  const regular = games
    .filter((g) => !g.playoff)
    .sort((a, b) => a.season.localeCompare(b.season) || a.week - b.week);
  const byUser = new Map<string, GameResult[]>();
  for (const g of regular) byUser.set(g.userId, [...(byUser.get(g.userId) ?? []), g]);

  const best = (want: (g: GameResult) => boolean): Streak[] => {
    const out: Streak[] = [];
    for (const [userId, list] of byUser) {
      let cur: GameResult[] = [];
      let bestRun: GameResult[] = [];
      for (const g of list) {
        if (want(g)) {
          cur.push(g);
          if (cur.length > bestRun.length) bestRun = [...cur];
        } else if (g.points !== g.oppPoints) {
          cur = [];
        }
      }
      if (bestRun.length) {
        out.push({
          userId,
          name: bestRun[0].name,
          length: bestRun.length,
          from: { season: bestRun[0].season, week: bestRun[0].week },
          to: { season: bestRun.at(-1)!.season, week: bestRun.at(-1)!.week },
        });
      }
    }
    return out.sort((a, b) => b.length - a.length).slice(0, 5);
  };

  return {
    win: best((g) => g.points > g.oppPoints),
    loss: best((g) => g.points < g.oppPoints),
  };
}
```

- [ ] **Step 4: Run test**

Run: `npx vitest run tests/records.test.ts` — Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/records.ts tests/records.test.ts && git commit -m "Add record book and streaks"
```

---

### Task 13: Trades module

**Files:**
- Create: `lib/trades.ts`
- Test: `tests/trades.test.ts`

Transaction semantics (verified live): `adds` maps player_id → receiving roster_id; each `draft_picks` entry's `owner_id` is the receiving roster and `roster_id` is the pick's original owner; `waiver_budget` entries are FAAB transfers.

- [ ] **Step 1: Write failing test**

`tests/trades.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { normalizeTrades, filterTrades, type SeasonTrades } from '@/lib/trades';

const fx = (n: string) => JSON.parse(readFileSync(`tests/fixtures/${n}.json`, 'utf8'));

const seasons: SeasonTrades[] = ['2022', '2023', '2024', '2025', '2026'].map((season) => ({
  season,
  transactions: fx(`trades_${season}`),
  rosters: fx(`rosters_${season}`),
  users: fx(`users_${season}`),
}));

describe('normalizeTrades', () => {
  const trades = normalizeTrades(seasons);

  it('finds trades across all seasons, newest first', () => {
    expect(trades.length).toBeGreaterThan(10);
    for (let i = 1; i < trades.length; i++) {
      expect(trades[i - 1].date).toBeGreaterThanOrEqual(trades[i].date);
    }
  });

  it('every asset lands on exactly one side with a named owner', () => {
    for (const t of trades) {
      expect(t.sides.length).toBeGreaterThanOrEqual(2);
      const assets = t.sides.reduce(
        (n, s) => n + s.players.length + s.picks.length + (s.faab ? 1 : 0), 0,
      );
      expect(assets).toBeGreaterThan(0);
      for (const s of t.sides) expect(s.name.length).toBeGreaterThan(0);
    }
  });

  it('resolves pick origins: a 2027 2nd traded in 2025 wk1 from roster 5 to roster 1', () => {
    const t = trades.find((x) => x.id === '1232159530574430209')!;
    const receiver = t.sides.find((s) => s.rosterId === 1)!;
    expect(receiver.picks).toContainEqual(
      expect.objectContaining({ season: '2027', round: 2, originalRosterId: 5 }),
    );
  });
});

describe('filterTrades', () => {
  const trades = normalizeTrades(seasons);

  it('filters by season and by user', () => {
    const s2025 = filterTrades(trades, { season: '2025' });
    expect(s2025.every((t) => t.season === '2025')).toBe(true);
    const someUser = trades[0].sides[0].userId;
    const byUser = filterTrades(trades, { userId: someUser });
    expect(byUser.length).toBeGreaterThan(0);
    expect(byUser.every((t) => t.sides.some((s) => s.userId === someUser))).toBe(true);
  });
});
```

- [ ] **Step 2: Run test, verify failure**

Run: `npx vitest run tests/trades.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement**

`lib/trades.ts`:
```ts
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
```

- [ ] **Step 4: Run test**

Run: `npx vitest run tests/trades.test.ts` — Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/trades.ts tests/trades.test.ts && git commit -m "Add trade normalization and filters"
```

---

### Task 14: Data assemblers (network layer)

**Files:**
- Create: `lib/data.ts`
- Test: `tests/data.test.ts` (pure helpers only)

Everything network-bound lives here so pages stay one-call thin. Pure helpers (`completedThroughWeek`) get unit tests; fetch assemblers are exercised by the pages and `next build`.

- [ ] **Step 1: Write failing test for the pure helper**

`tests/data.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { completedThroughWeek } from '@/lib/data';

describe('completedThroughWeek', () => {
  const state = (season_type: string, week: number, league_season = '2026') =>
    ({ season_type, week, season: league_season, league_season }) as any;

  it('past seasons are fully complete', () => {
    expect(completedThroughWeek('2025', state('regular', 5))).toBe(18);
  });
  it('current season counts only finished weeks', () => {
    expect(completedThroughWeek('2026', state('regular', 5))).toBe(4);
  });
  it('preseason and offseason have no completed weeks', () => {
    expect(completedThroughWeek('2026', state('pre', 3))).toBe(0);
    expect(completedThroughWeek('2026', state('off', 0))).toBe(0);
  });
  it('postseason means the whole season is complete', () => {
    expect(completedThroughWeek('2026', state('post', 22))).toBe(18);
  });
});
```

Run: `npx vitest run tests/data.test.ts` — Expected: FAIL

- [ ] **Step 2: Implement**

`lib/data.ts`:
```ts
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
```

- [ ] **Step 3: Run tests + typecheck**

Run: `npx vitest run tests/data.test.ts` — Expected: PASS
Run: `npx tsc --noEmit` — Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add lib/data.ts tests/data.test.ts && git commit -m "Add network assemblers and draft context"
```

---

### Task 15: Retro gridiron theme + site layout

**Files:**
- Modify: `app/globals.css`, `app/layout.tsx`

- [ ] **Step 1: Theme tokens and shared classes**

Replace `app/globals.css`:
```css
@import "tailwindcss";

@theme {
  --color-turf-950: #12211a;
  --color-turf-900: #1a2f23;
  --color-turf-800: #243d2e;
  --color-turf-700: #2e4d3a;
  --color-turf-600: #3c5a46;
  --color-cream-100: #f5efdc;
  --color-cream-300: #d6c9a3;
  --color-sage-400: #b5c9b0;
  --color-gold-400: #e8b64c;
  --font-display: Georgia, "Times New Roman", serif;
}

body {
  background: var(--color-turf-900);
  color: var(--color-cream-100);
}

/* Shared building blocks */
.card {
  background: var(--color-turf-800);
  border: 1px solid var(--color-turf-600);
  border-radius: 4px;
  padding: 1rem;
}

.section-title {
  font-family: var(--font-display);
  color: var(--color-gold-400);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  margin-bottom: 0.5rem;
}

.stat-table {
  width: 100%;
  font-size: 0.875rem;
  border-collapse: collapse;
}
.stat-table th {
  color: var(--color-sage-400);
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  text-align: left;
  padding: 0.375rem 0.5rem;
  border-bottom: 1px solid var(--color-turf-600);
}
.stat-table td {
  padding: 0.375rem 0.5rem;
  border-bottom: 1px solid var(--color-turf-700);
}
.stat-table tr:last-child td { border-bottom: none; }
```

- [ ] **Step 2: Layout with nav**

Replace `app/layout.tsx`:
```tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Dynasty', template: '%s · Dynasty' },
  description: '12-team superflex dynasty league — history, draft order, trades, records',
};

const NAV = [
  ['/', 'Home'],
  ['/teams', 'Teams'],
  ['/history', 'History'],
  ['/draft', 'Draft'],
  ['/trades', 'Trades'],
  ['/records', 'Records'],
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <header className="border-b-[3px] border-double border-cream-300">
          <nav className="mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-6 gap-y-1 px-4 py-4">
            <Link
              href="/"
              className="font-display text-2xl font-bold tracking-[0.2em] text-cream-100"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              DYNASTY
            </Link>
            <div className="flex flex-wrap gap-x-4 text-sm uppercase tracking-widest text-sage-400">
              {NAV.map(([href, label]) => (
                <Link key={href} href={href} className="hover:text-gold-400">
                  {label}
                </Link>
              ))}
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 py-8 text-xs text-sage-400">
          Data from the Sleeper API · refreshed automatically
        </footer>
      </body>
    </html>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npm run build` — Expected: compiles.
Run: `npm run dev`, open http://localhost:3000 — Expected: dark turf background, cream DYNASTY wordmark, nav links styled. Stop dev server.

- [ ] **Step 4: Commit**

```bash
git add app && git commit -m "Add retro gridiron theme and site layout"
```

---

### Task 16: Home page

**Files:**
- Modify: `app/page.tsx`

Matchups hero layout (approved mockup): this week's games on top, standings + trades + draft teaser below. Offseason/preseason shows week-1 matchups with projected scores — never an empty state.

- [ ] **Step 1: Implement**

Replace `app/page.tsx`:
```tsx
import Link from 'next/link';
import { getNflState, getMatchups, getProjections, getRosters, getUsers } from '@/lib/sleeper/client';
import { getCurrentLeague, getSeasonTrades, getDraftContext } from '@/lib/data';
import { buildStandings, playoffSeeds } from '@/lib/standings';
import { scoreProjections, teamOptimal } from '@/lib/projections';
import { normalizeTrades } from '@/lib/trades';

export const revalidate = 300;

export default async function Home() {
  const state = await getNflState();
  const league = await getCurrentLeague();
  const [rosters, users] = await Promise.all([
    getRosters(league.league_id),
    getUsers(league.league_id),
  ]);
  const standings = buildStandings(rosters, users);
  const nameOf = (rid: number) => standings.find((t) => t.rosterId === rid)?.name ?? `Roster ${rid}`;
  const seeds = playoffSeeds(standings, league.settings.playoff_teams).map((t) => t.rosterId);

  // Which week to feature
  const inSeason = state.season_type === 'regular' || state.season_type === 'post';
  const week = inSeason ? Math.min(Math.max(state.week, 1), 17) : 1;
  const matchups = await getMatchups(league.league_id, week);

  // Projected scores when the featured week hasn't been played
  const projected = !inSeason || matchups.every((m) => m.points === 0);
  let points = new Map(matchups.map((m) => [m.roster_id, m.points]));
  if (projected) {
    try {
      const proj = scoreProjections(
        await getProjections(league.season, week),
        league.scoring_settings,
      );
      points = new Map(
        rosters.map((r) => [r.roster_id, teamOptimal(r.players, proj, league.roster_positions)]),
      );
    } catch {
      points = new Map(); // projections unavailable — show matchups without scores
    }
  }

  const games = new Map<number, number[]>();
  for (const m of matchups) {
    if (m.matchup_id == null) continue;
    games.set(m.matchup_id, [...(games.get(m.matchup_id) ?? []), m.roster_id]);
  }

  const [trades, draft] = await Promise.all([
    getSeasonTrades([league], state).then(normalizeTrades),
    getDraftContext(),
  ]);

  const divisions = [...new Set(standings.map((t) => t.division))].sort();

  return (
    <div className="space-y-6">
      <section>
        <h2 className="section-title">
          Week {week} {projected ? '· projected' : ''}
        </h2>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
          {[...games.values()].map(([a, b]) => (
            <div key={`${a}-${b}`} className="card text-sm">
              {[a, b].map((rid) => (
                <div key={rid} className="flex justify-between gap-2">
                  <span className="truncate">{nameOf(rid)}</span>
                  <span className={projected ? 'italic text-sage-400' : 'text-gold-400'}>
                    {points.get(rid)?.toFixed(1) ?? '—'}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="section-title">Standings</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {divisions.map((d) => (
              <div key={d} className="card">
                <table className="stat-table">
                  <thead>
                    <tr><th>Div {d}</th><th>W-L</th><th>PF</th></tr>
                  </thead>
                  <tbody>
                    {standings.filter((t) => t.division === d).map((t) => (
                      <tr key={t.rosterId}>
                        <td>
                          <Link href={`/teams/${t.userId}`} className="hover:text-gold-400">
                            {seeds.includes(t.rosterId) ? '★ ' : ''}{t.name}
                          </Link>
                        </td>
                        <td>{t.wins}-{t.losses}{t.ties ? `-${t.ties}` : ''}</td>
                        <td>{t.pf.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
          <p className="mt-1 text-xs text-sage-400">★ = playoff position today</p>
        </section>

        <section className="space-y-6">
          <div>
            <h2 className="section-title">Recent trades</h2>
            <div className="space-y-2">
              {trades.slice(0, 3).map((t) => (
                <div key={t.id} className="card text-xs">
                  {t.sides.map((s) => (
                    <div key={s.rosterId}>
                      <span className="text-gold-400">{s.name}</span> gets{' '}
                      {[
                        ...s.players.map((p) => p.name),
                        ...s.picks.map((p) => `${p.season} R${p.round}`),
                        ...(s.faab ? [`$${s.faab} FAAB`] : []),
                      ].join(', ') || '—'}
                    </div>
                  ))}
                </div>
              ))}
              {trades.length === 0 && <p className="text-sm text-sage-400">No trades yet this season.</p>}
              <Link href="/trades" className="text-xs uppercase tracking-widest text-sage-400 hover:text-gold-400">
                All trades →
              </Link>
            </div>
          </div>
          <div>
            <h2 className="section-title">{draft.targetSeason} pick 1 race</h2>
            <div className="card text-sm">
              {draft.order.slice(0, 4).map((p) => (
                <div key={p.pick} className="flex justify-between">
                  <span>{p.pick}. {p.originalName}</span>
                  <span className="text-sage-400">{p.wins}-{p.losses}</span>
                </div>
              ))}
              <Link href="/draft" className="text-xs uppercase tracking-widest text-sage-400 hover:text-gold-400">
                Full order →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run: `npm run dev`, open http://localhost:3000
Expected: six matchup cards with projected week-1 scores (preseason now), three division tables with ★ markers, recent trades (or the empty message), pick-1 race teaser. Stop dev server.
Run: `npm run build` — Expected: compiles.

- [ ] **Step 3: Commit**

```bash
git add app/page.tsx && git commit -m "Add home page: matchup hero, standings, trades, draft teaser"
```

---

### Task 17: Teams pages

**Files:**
- Create: `app/teams/page.tsx`, `app/teams/[userId]/page.tsx`

- [ ] **Step 1: Team index**

`app/teams/page.tsx`:
```tsx
import Link from 'next/link';
import { getNflState, getRosters, getUsers } from '@/lib/sleeper/client';
import { getCurrentLeague } from '@/lib/data';
import { buildStandings } from '@/lib/standings';

export const revalidate = 300;
export const metadata = { title: 'Teams' };

export default async function Teams() {
  const league = await getCurrentLeague();
  const [rosters, users] = await Promise.all([
    getRosters(league.league_id),
    getUsers(league.league_id),
  ]);
  const standings = buildStandings(rosters, users);
  return (
    <div>
      <h1 className="section-title">Teams</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {standings.map((t) => (
          <Link key={t.userId} href={`/teams/${t.userId}`} className="card hover:border-gold-400">
            <div className="font-bold">{t.name}</div>
            <div className="text-sm text-sage-400">
              {t.wins}-{t.losses}{t.ties ? `-${t.ties}` : ''} · {t.pf.toFixed(1)} PF · Div {t.division}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Team detail**

`app/teams/[userId]/page.tsx`:
```tsx
import { notFound } from 'next/navigation';
import { getRosters, getUsers, getTradedPicks } from '@/lib/sleeper/client';
import { getAllSeasonInputs, getSeasonTrades, getCurrentLeague } from '@/lib/data';
import { careerStats } from '@/lib/history';
import { normalizeTrades, filterTrades } from '@/lib/trades';
import { buildStandings, teamName } from '@/lib/standings';
import { playerInfo } from '@/lib/players';

export const revalidate = 300;

export async function generateStaticParams() {
  const league = await getCurrentLeague();
  const users = await getUsers(league.league_id);
  return users.map((u) => ({ userId: u.user_id }));
}

export default async function TeamPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const { state, current, chain, seasons } = await getAllSeasonInputs();
  const [rosters, users, tradedPicks] = await Promise.all([
    getRosters(current.league_id),
    getUsers(current.league_id),
    getTradedPicks(current.league_id),
  ]);
  const roster = rosters.find((r) => r.owner_id === userId);
  const user = users.find((u) => u.user_id === userId);
  if (!roster || !user) notFound();

  const standings = buildStandings(rosters, users);
  const me = standings.find((t) => t.userId === userId)!;
  const career = careerStats(seasons).find((c) => c.userId === userId)!;
  const trades = filterTrades(
    normalizeTrades(await getSeasonTrades(chain, state)),
    { userId },
  );

  // Picks owned across future seasons: own picks unless traded away, plus acquired
  const nextSeasons = [1, 2, 3].map((i) => String(parseInt(current.season, 10) + i));
  const nameByRoster = new Map(standings.map((t) => [t.rosterId, t.name]));
  const picksOwned: { season: string; round: number; via: string | null }[] = [];
  for (const season of nextSeasons) {
    for (let round = 1; round <= 4; round++) {
      for (const orig of standings) {
        const traded = tradedPicks.find(
          (p) => p.season === season && p.round === round && p.roster_id === orig.rosterId,
        );
        const ownerRoster = traded ? traded.owner_id : orig.rosterId;
        if (ownerRoster === roster.roster_id) {
          picksOwned.push({
            season, round,
            via: orig.rosterId === roster.roster_id ? null : nameByRoster.get(orig.rosterId) ?? null,
          });
        }
      }
    }
  }

  const groups: [string, string[] | null][] = [
    ['Starters', roster.starters],
    ['Bench', (roster.players ?? []).filter(
      (p) => !roster.starters?.includes(p) && !roster.taxi?.includes(p) && !roster.reserve?.includes(p),
    )],
    ['Taxi', roster.taxi],
    ['IR', roster.reserve],
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 style={{ fontFamily: 'var(--font-display)' }} className="text-2xl font-bold">
          {teamName(user, roster.roster_id)}
        </h1>
        <p className="text-sm text-sage-400">
          {me.wins}-{me.losses}{me.ties ? `-${me.ties}` : ''} this season · All-time{' '}
          {career.wins}-{career.losses}{career.ties ? `-${career.ties}` : ''} ({career.winPct}%) ·{' '}
          {career.championships} 🏆 · Playoffs {career.playoffApps}x · High week{' '}
          {career.highWeek.points.toFixed(1)} ({career.highWeek.season} wk {career.highWeek.week})
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="section-title">Roster</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {groups.map(([label, ids]) => (
              <div key={label} className="card">
                <h3 className="section-title">{label}</h3>
                <table className="stat-table">
                  <tbody>
                    {(ids ?? []).map((id, i) => {
                      const p = playerInfo(id);
                      return (
                        <tr key={`${id}-${i}`}>
                          <td className="w-10 text-sage-400">{p.p}</td>
                          <td>{p.n}</td>
                          <td className="text-sage-400">{p.t ?? ''}</td>
                        </tr>
                      );
                    })}
                    {(ids ?? []).length === 0 && (
                      <tr><td className="text-sage-400">Empty</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-6">
          <div className="card">
            <h2 className="section-title">Picks owned</h2>
            <ul className="text-sm">
              {picksOwned.map((p, i) => (
                <li key={i}>
                  {p.season} round {p.round}
                  {p.via ? <span className="text-sage-400"> · via {p.via}</span> : ''}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="section-title">Trade history ({trades.length})</h2>
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {trades.map((t) => (
                <div key={t.id} className="card text-xs">
                  <div className="text-sage-400">{t.season} · week {t.week}</div>
                  {t.sides.map((s) => (
                    <div key={s.rosterId}>
                      <span className="text-gold-400">{s.name}</span> gets{' '}
                      {[
                        ...s.players.map((p) => p.name),
                        ...s.picks.map((p) => `${p.season} R${p.round} (via ${p.originalName})`),
                        ...(s.faab ? [`$${s.faab} FAAB`] : []),
                      ].join(', ') || '—'}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npm run dev`, open http://localhost:3000/teams and click through 2-3 teams.
Expected: 12 team cards; detail pages show grouped rosters with real names, picks owned (including "via" picks), career line, and that team's trades. Stop dev server.
Run: `npm run build` — Expected: compiles; team pages prerendered via generateStaticParams.

- [ ] **Step 4: Commit**

```bash
git add app/teams && git commit -m "Add team index and team detail pages"
```

---

### Task 18: History page

**Files:**
- Create: `app/history/page.tsx`

- [ ] **Step 1: Implement**

`app/history/page.tsx`:
```tsx
import Link from 'next/link';
import { getAllSeasonInputs } from '@/lib/data';
import { careerStats, seasonSummaries, headToHead } from '@/lib/history';

export const revalidate = 3600;
export const metadata = { title: 'History' };

export default async function History() {
  const { seasons } = await getAllSeasonInputs();
  const career = careerStats(seasons);
  const summaries = seasonSummaries(seasons);
  const h2h = headToHead(seasons);
  const owners = career.map((c) => ({ userId: c.userId, name: c.name }));

  return (
    <div className="space-y-8">
      <section>
        <h1 className="section-title">All-time standings</h1>
        <div className="card overflow-x-auto">
          <table className="stat-table">
            <thead>
              <tr>
                <th>Owner</th><th>W-L-T</th><th>Win %</th><th>PF</th><th>PA</th>
                <th>Playoffs</th><th>Titles</th><th>2nd</th><th>Best</th><th>High week</th>
              </tr>
            </thead>
            <tbody>
              {career.map((c) => (
                <tr key={c.userId}>
                  <td><Link href={`/teams/${c.userId}`} className="hover:text-gold-400">{c.name}</Link></td>
                  <td>{c.wins}-{c.losses}-{c.ties}</td>
                  <td>{c.winPct}%</td>
                  <td>{c.pf.toFixed(1)}</td>
                  <td>{c.pa.toFixed(1)}</td>
                  <td>{c.playoffApps}</td>
                  <td>{c.championships ? '🏆'.repeat(c.championships) : '—'}</td>
                  <td>{c.runnerUps || '—'}</td>
                  <td>{c.bestFinish ?? '—'}</td>
                  <td>{c.highWeek.points.toFixed(1)} <span className="text-sage-400">({c.highWeek.season})</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="section-title">Season by season</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {summaries.map((s) => {
            const placeByRoster = s.finishes;
            const champ = s.standings.find((t) => t.userId === s.championUserId);
            return (
              <div key={s.season} className="card">
                <h3 className="mb-1 font-bold" style={{ fontFamily: 'var(--font-display)' }}>
                  {s.season} {champ ? <span className="text-gold-400">🏆 {champ.name}</span> : <span className="text-sage-400">(in progress)</span>}
                </h3>
                <table className="stat-table">
                  <tbody>
                    {s.standings.map((t, i) => (
                      <tr key={t.rosterId}>
                        <td className="w-6 text-sage-400">{i + 1}</td>
                        <td>{t.name}</td>
                        <td>{t.wins}-{t.losses}{t.ties ? `-${t.ties}` : ''}</td>
                        <td>{t.pf.toFixed(1)}</td>
                        <td className="text-sage-400">
                          {placeByRoster[t.rosterId] ? `#${placeByRoster[t.rosterId]} finish` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="section-title">Head to head (all-time, W-L)</h2>
        <div className="card overflow-x-auto">
          <table className="stat-table">
            <thead>
              <tr>
                <th></th>
                {owners.map((o) => (
                  <th key={o.userId} className="max-w-16 truncate">{o.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {owners.map((row) => (
                <tr key={row.userId}>
                  <td className="font-bold">{row.name}</td>
                  {owners.map((col) => {
                    if (row.userId === col.userId) return <td key={col.userId} className="text-turf-600">—</td>;
                    const cell = h2h[row.userId]?.[col.userId] ?? { w: 0, l: 0, t: 0 };
                    const cls = cell.w > cell.l ? 'text-gold-400' : cell.w < cell.l ? 'text-sage-400' : '';
                    return <td key={col.userId} className={cls}>{cell.w}-{cell.l}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run: `npm run dev`, open http://localhost:3000/history
Expected: career table (4 trophies total across owners), five season cards (2026 marked in progress), symmetric 12×12 H2H grid. Stop dev server.
Run: `npm run build` — Expected: compiles.

- [ ] **Step 3: Commit**

```bash
git add app/history && git commit -m "Add history page: career table, seasons, head-to-head"
```

---

### Task 19: Draft page

**Files:**
- Create: `app/draft/page.tsx`

- [ ] **Step 1: Implement**

`app/draft/page.tsx`:
```tsx
import { getDraftContext } from '@/lib/data';
import { winBucket } from '@/lib/draft-order';

export const revalidate = 3600;
export const metadata = { title: 'Draft' };

export default async function Draft() {
  const ctx = await getDraftContext();
  return (
    <div className="space-y-8">
      <header>
        <h1 style={{ fontFamily: 'var(--font-display)' }} className="text-2xl font-bold">
          {ctx.targetSeason} Rookie Draft
        </h1>
        <p className="text-sm text-sage-400">
          {ctx.provisional
            ? 'Provisional order until projections publish — based on last season’s standings.'
            : ctx.fullyLocked
              ? 'Final order.'
              : 'Projected live: actual results so far + Sleeper projections for remaining weeks.'}
        </p>
      </header>

      <section>
        <h2 className="section-title">First round order</h2>
        <div className="card">
          <table className="stat-table">
            <thead>
              <tr>
                <th>Pick</th><th>Team (original slot)</th><th>Owned by</th>
                <th>Record</th><th>Win bucket</th><th>maxPF</th><th></th>
              </tr>
            </thead>
            <tbody>
              {ctx.order.map((p) => (
                <tr key={p.pick}>
                  <td className="font-bold text-gold-400">1.{String(p.pick).padStart(2, '0')}</td>
                  <td>{p.originalName}</td>
                  <td className={p.ownerRosterId !== p.originalRosterId ? 'text-gold-400' : ''}>
                    {p.ownerRosterId !== p.originalRosterId ? p.ownerName : '—'}
                  </td>
                  <td>{p.wins}-{p.losses}</td>
                  <td>{p.pick <= 8 ? `${winBucket(p.wins) * 3}–${winBucket(p.wins) * 3 + 2}` : 'playoff'}</td>
                  <td>{p.maxPf.toFixed(1)}</td>
                  <td className="text-xs uppercase tracking-widest text-sage-400">
                    {p.locked ? 'locked' : 'proj'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="section-title">Full board</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {ctx.board.map((round, ri) => (
            <div key={ri} className="card">
              <h3 className="section-title">Round {ri + 1}</h3>
              <table className="stat-table">
                <tbody>
                  {round.map((p) => (
                    <tr key={p.pick}>
                      <td className="w-12 text-sage-400">{ri + 1}.{String(p.pick).padStart(2, '0')}</td>
                      <td>
                        {p.ownerName}
                        {p.ownerRosterId !== p.originalRosterId && (
                          <span className="text-sage-400"> via {p.originalName}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </section>

      <section className="card text-sm text-sage-400">
        <h2 className="section-title">How the order works</h2>
        <p>
          Picks 1–6 go to the six teams that miss the playoffs, ordered by win bucket
          (0–2, 3–5, 6–8, 9–11, 12–14 wins — lower bucket picks first). Within a bucket, the
          team with the LOWER max points-for (best possible lineup) picks first. Picks 7–8 go
          to the two quarterfinal losers by the same rule. Picks 9–12 go by playoff finish:
          4th place, 3rd place, runner-up, then the champion picks last.
        </p>
      </section>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run: `npm run dev`, open http://localhost:3000/draft
Expected: 2027 order with projected records/maxPF, "proj" badges, board with "via" ownership on traded picks, rule explainer. Stop dev server.
Run: `npm run build` — Expected: compiles.

- [ ] **Step 3: Commit**

```bash
git add app/draft && git commit -m "Add draft page: projected order, full board, rule explainer"
```

---

### Task 20: Trades page

**Files:**
- Create: `app/trades/page.tsx`

- [ ] **Step 1: Implement**

`app/trades/page.tsx`:
```tsx
import Link from 'next/link';
import { getAllSeasonInputs, getSeasonTrades } from '@/lib/data';
import { normalizeTrades, filterTrades } from '@/lib/trades';

export const revalidate = 300;
export const metadata = { title: 'Trades' };

export default async function Trades({
  searchParams,
}: {
  searchParams: Promise<{ season?: string; team?: string }>;
}) {
  const { season, team } = await searchParams;
  const { state, chain, seasons } = await getAllSeasonInputs();
  const all = normalizeTrades(await getSeasonTrades(chain, state));
  const trades = filterTrades(all, { season, userId: team });

  const owners = seasons.at(-1)!.users
    .map((u) => ({ userId: u.user_id, name: u.display_name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const years = chain.map((l) => l.season).reverse();

  const link = (params: { season?: string; team?: string }) => {
    const q = new URLSearchParams();
    if (params.season) q.set('season', params.season);
    if (params.team) q.set('team', params.team);
    const s = q.toString();
    return s ? `/trades?${s}` : '/trades';
  };

  return (
    <div className="space-y-4">
      <h1 className="section-title">Trades ({trades.length})</h1>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs uppercase tracking-widest">
        <Link href={link({ team })} className={!season ? 'text-gold-400' : 'text-sage-400 hover:text-gold-400'}>
          All seasons
        </Link>
        {years.map((y) => (
          <Link key={y} href={link({ season: y, team })}
            className={season === y ? 'text-gold-400' : 'text-sage-400 hover:text-gold-400'}>
            {y}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs uppercase tracking-widest">
        <Link href={link({ season })} className={!team ? 'text-gold-400' : 'text-sage-400 hover:text-gold-400'}>
          All teams
        </Link>
        {owners.map((o) => (
          <Link key={o.userId} href={link({ season, team: o.userId })}
            className={team === o.userId ? 'text-gold-400' : 'text-sage-400 hover:text-gold-400'}>
            {o.name}
          </Link>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {trades.map((t) => (
          <div key={t.id} className="card text-sm">
            <div className="mb-1 text-xs text-sage-400">
              {t.season} · week {t.week} · {new Date(t.date).toLocaleDateString()}
            </div>
            {t.sides.map((s) => (
              <div key={s.rosterId} className="mb-1">
                <Link href={`/teams/${s.userId}`} className="font-bold text-gold-400 hover:underline">
                  {s.name}
                </Link>{' '}
                gets{' '}
                {[
                  ...s.players.map((p) => `${p.name} (${p.position})`),
                  ...s.picks.map((p) => `${p.season} R${p.round} via ${p.originalName}`),
                  ...(s.faab ? [`$${s.faab} FAAB`] : []),
                ].join(', ') || '—'}
              </div>
            ))}
          </div>
        ))}
        {trades.length === 0 && <p className="text-sm text-sage-400">No trades match those filters.</p>}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run: `npm run dev`, open http://localhost:3000/trades, click a season filter and a team filter.
Expected: full league trade feed newest-first; filters narrow the list and highlight in gold. Stop dev server.
Run: `npm run build` — Expected: compiles.

- [ ] **Step 3: Commit**

```bash
git add app/trades && git commit -m "Add trades page with season and team filters"
```

---

### Task 21: Records page

**Files:**
- Create: `app/records/page.tsx`

- [ ] **Step 1: Implement**

`app/records/page.tsx`:
```tsx
import { getAllSeasonInputs } from '@/lib/data';
import { allGames } from '@/lib/history';
import { recordBook, streaks } from '@/lib/records';
import type { GameResult } from '@/lib/history';

export const revalidate = 3600;
export const metadata = { title: 'Records' };

function GameTable({ title, rows, value }: {
  title: string;
  rows: (GameResult & { margin?: number })[];
  value: (g: GameResult & { margin?: number }) => string;
}) {
  return (
    <div className="card">
      <h2 className="section-title">{title}</h2>
      <table className="stat-table">
        <tbody>
          {rows.map((g, i) => (
            <tr key={i}>
              <td className="w-6 text-sage-400">{i + 1}</td>
              <td>{g.name}</td>
              <td className="font-bold text-gold-400">{value(g)}</td>
              <td className="text-sage-400">
                vs {g.oppName} · {g.season} wk {g.week}{g.playoff ? ' (playoffs)' : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function Records() {
  const { seasons } = await getAllSeasonInputs();
  const games = allGames(seasons);
  const book = recordBook(games);
  const s = streaks(games);

  return (
    <div className="space-y-4">
      <h1 className="section-title">Record book</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <GameTable title="Highest single week" rows={book.highWeek} value={(g) => g.points.toFixed(2)} />
        <GameTable title="Lowest single week" rows={book.lowWeek} value={(g) => g.points.toFixed(2)} />
        <GameTable title="Biggest blowouts" rows={book.blowouts} value={(g) => `+${g.margin!.toFixed(2)}`} />
        <GameTable title="Closest wins" rows={book.closest} value={(g) => `+${g.margin!.toFixed(2)}`} />
        <GameTable title="Playoff high scores" rows={book.playoffHigh} value={(g) => g.points.toFixed(2)} />
        <div className="card">
          <h2 className="section-title">Longest streaks</h2>
          <table className="stat-table">
            <tbody>
              {s.win.slice(0, 3).map((x, i) => (
                <tr key={`w${i}`}>
                  <td>{x.name}</td>
                  <td className="font-bold text-gold-400">{x.length}W</td>
                  <td className="text-sage-400">{x.from.season} wk {x.from.week} → {x.to.season} wk {x.to.week}</td>
                </tr>
              ))}
              {s.loss.slice(0, 3).map((x, i) => (
                <tr key={`l${i}`}>
                  <td>{x.name}</td>
                  <td className="font-bold text-sage-400">{x.length}L</td>
                  <td className="text-sage-400">{x.from.season} wk {x.from.week} → {x.to.season} wk {x.to.week}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run: `npm run dev`, open http://localhost:3000/records
Expected: six record cards with real names/numbers; no consolation games appear (spot-check one blowout against Sleeper). Stop dev server.
Run: `npm run build` — Expected: compiles.

- [ ] **Step 3: Commit**

```bash
git add app/records && git commit -m "Add records page"
```

---

### Task 22: Final verification, README, deploy notes

**Files:**
- Create: `README.md`

- [ ] **Step 1: Full test + build**

Run: `npm test` — Expected: all suites pass.
Run: `npx tsc --noEmit` — Expected: clean.
Run: `npm run build` — Expected: all 8 routes build (/, /teams, 12 team pages, /history, /draft, /trades, /records).

- [ ] **Step 2: Manual smoke pass**

Run: `npm run dev` and click through every nav link. Verify against the Sleeper app:
- A 2025 team's record on /history matches Sleeper
- The champion list matches reality (2025: wadeheidel)
- /draft first four picks look sane for 2027
- A recent trade on /trades matches the Sleeper transaction feed
Stop dev server.

- [ ] **Step 3: Write README**

`README.md`:
```markdown
# Dynasty League Site

Read-only website for our 12-team Sleeper superflex dynasty league:
history, live projected rookie draft order, trades, standings, records.

## Develop

    npm install
    npm run dev        # http://localhost:3000
    npm test           # vitest unit suites (fixture-driven, no network)
    npm run build      # production build

## Data

- All league data comes from Sleeper's public API at request time, cached via ISR
  (past seasons ~weekly, current season ~5 min, projections ~6 h).
- `data/players.json` is a trimmed copy of Sleeper's player DB, refreshed weekly
  by `.github/workflows/update-players.yml` (or manually: `npm run update-players`).
- `tests/fixtures/` is real league data captured by `npm run capture-fixtures`.
  Re-run only when adding tests that need fresher data; some tests assert
  season-specific facts and are pinned to the captured seasons.

## Deploy

Vercel: import the repo, framework preset "Next.js", no env vars needed.
The anchor league ID lives in `lib/data.ts` (`ANCHOR_LEAGUE_ID`); season rollover
is automatic from there.
```

- [ ] **Step 4: Commit**

```bash
git add README.md && git commit -m "Add README and final verification"
```

---

## Post-plan checklist for the executor

- Node 22+ required (global fetch, `Array.prototype.at`).
- Tasks 3 and 4 need network access to api.sleeper.app; all later unit tests are offline.
- If any fixture-based assertion fails on freshly captured data, prefer fixing the
  understanding (ask the user) over loosening the test — especially the Task 9
  draft-order regression, which encodes the league's constitution.




