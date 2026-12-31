# Dynasty League Site — Design Spec

**Date:** 2026-08-28
**League:** Sleeper "Dynasty" — league ID `1334414791476801536` (2026 season)
**History chain:** 2022 → 2026 via `previous_league_id` (5 seasons, same 12 owners throughout)

## Purpose

A public website for a 12-team superflex dynasty league that shows league history,
a live projected rookie draft order, and trade history — data the Sleeper app
doesn't surface well. Read-only; Sleeper remains the source of truth.

## League facts (from Sleeper API)

- 12 teams, 3 divisions, 6 playoff teams, playoffs start week 15 (regular season = weeks 1–14)
- Superflex lineup: QB, 2 RB, 2 WR, TE, 4 FLEX, SUPER_FLEX, DEF
- Custom scoring: 0.25 PPR, 0.5 TE reception bonus, first-down bonuses, 4pt pass TD, etc.
  (always read from `scoring_settings`, never hardcode)
- 4-round rookie drafts, pick trading enabled, taxi squads, FAAB waivers
- Same 12 owners all 5 seasons — career stats key on Sleeper `user_id`, no
  franchise-continuity mapping needed

## Architecture

- **Stack:** Next.js (App Router) + TypeScript + Tailwind CSS, deployed on Vercel free tier
- **No database, no auth.** All data from Sleeper's public API + one committed JSON file
- **ISR caching** per data class:
  - Past seasons (matchups, transactions, brackets, drafts): revalidate weekly
  - Current season (rosters, standings, current-week matchups, transactions, traded picks): revalidate ~5 min
  - Weekly projections (`api.sleeper.app/projections/nfl/{season}/{week}` — undocumented but stable, returns raw stat lines): revalidate 6 h
  - NFL player DB: too large for Vercel's cache (~15 MB) → `scripts/update-players.ts`
    trims to `{id: {name, position, team}}` (~1 MB), committed as `data/players.json`,
    refreshed by a weekly GitHub Action
- On a failed revalidation, Next serves the last good cached page (stale-but-alive)

### Season rollover (automatic)

Config stores one anchor league ID forever. At runtime, find the newest league in the
chain by querying a member's leagues for the current NFL season
(`/v1/user/{user_id}/leagues/nfl/{season}`) and matching `previous_league_id` links.
No annual config edits.

## Pages

Top nav: **Home · Teams · History · Draft · Trades · Records**

Layout choice: "Matchups hero" — this week's games across the top of Home.
Visual style: **Retro gridiron** — turf green + cream palette, gold accents,
serif display headers, vintage trophy-room feel.

1. **Home** — current-week matchup strip with scores (live-ish via 5-min ISR),
   standings by division with playoff cutline, recent trades, top of projected
   draft order. **Offseason:** matchup strip shows upcoming week 1 matchups with
   projected scores — never an empty state.
2. **Teams** (12 pages) — roster grouped starters/bench/taxi/IR, draft picks owned
   and owed, all-time record + finishes, full trade history for that team (filterable).
3. **History** — all-time owner table (W-L-T, win %, PF/PA, championships,
   runner-ups, playoff appearances, best finish, highest single week);
   season-by-season final standings with champions; all-time head-to-head grid.
4. **Draft** — projected next rookie draft order (see algorithm), full 4-round board
   with traded-pick ownership ("1.03 — via jditti, owned by wonny2000"),
   plain-English explanation of the order rule.
5. **Trades** — league-wide feed newest-first across all seasons; each trade shows
   players + picks + FAAB both ways; filters: season, team, player.
6. **Records** — single-week high/low, biggest blowout, closest game, longest
   win/loss streaks, best/worst season records, most season points, playoff records.

## Draft order algorithm (league rule)

Which draft is shown: the **next undrafted class**. The 2027 order displays until the
2027 rookie draft's Sleeper status is `complete` (~May 2027), then the page flips to
projecting 2028. If the flip happens before Sleeper publishes next season's weekly
projections, show a provisional order from the prior season's final standings,
labeled "provisional until projections publish."

Order rule (12 picks):

- **Picks 1–6:** the 6 non-playoff teams, sorted by **win bucket ascending**
  (0–2, 3–5, 6–8, 9–11, 12–14 wins), then by **lower maxPF first** within a
  bucket. maxPF = maximum possible points for (optimal lineup), NOT actual
  points scored. Exact maxPF ties (rare with decimal scoring): fewer wins
  picks earlier.
- **Picks 7–8:** the two quarterfinal losers (5th/6th), ordered by the same
  bucket/maxPF rule as picks 1–6, always after them. (The Aug 2026 "purely by
  finish" version of this rule was reverted.)
- **Picks 9–12:** by finish, worst first — 4th → pick 9, 3rd → 10,
  runner-up → 11, champion → 12.
- Validated against reality: this rule applied to final 2025 results reproduces
  the actual 2026 rookie draft order 12-for-12 (kept as a regression test —
  the 2026 order is identical under the old and new 7–8 rule).

Projection blend: for each team, season totals = **actual results for completed
weeks + projected results for remaining weeks (through week 14)**. Preseason it's
all projection; by season end it converges to the real order.

- Actual wins/maxPF: Sleeper roster `settings` (`wins`, `ppts`)
- Projected weekly score & maxPF: score each player's projected stat line with the
  league's `scoring_settings`, then run the optimal-lineup solver
- Projected W/L: compare projected starter totals vs the scheduled opponent that week
- Projected playoff results: better seed advances; real bracket results replace
  projections as they happen
- Each pick shows a **projected** vs **locked** badge
- Traded picks from `/traded_picks` overlay the board

## Computation modules (pure, unit-tested)

| Module | Responsibility |
|---|---|
| `lib/sleeper/` | Typed API client, per-endpoint ISR lifetimes, league-chain walker |
| `lib/projections` | Score projected stat lines with league scoring; optimal-lineup solver (exact for superflex — evaluates QB-in-superflex vs skill-player cases); projected W/L per remaining week |
| `lib/draft-order` | The bucket/maxPF rule; actual+projected blend; traded-pick overlay; which-draft-year selection |
| `lib/history` | Walk chain; per-owner career aggregates; season summaries; head-to-head grid |
| `lib/standings` | Divisions, playoff seeding, cutlines |
| `lib/records` | Scan all matchups for record book |
| `lib/trades` | Normalize `type: trade` transactions → players/picks/FAAB, owner names |

## Playoff & consolation handling

Champions and finishes come from each season's winners bracket. Weeks 15–17 matchups
that are not part of the winners bracket (consolation games) are **excluded from
records and career W-L entirely** — they count for nothing.

## Error handling

- API failure during revalidation → stale cached page served automatically
- Player ID missing from `data/players.json` → render "Unknown Player", never crash
- Offseason / pre-week-1: explicit states in every module; Home shows week 1
  projected matchups
- 2026 season in progress → champion/finish cells show "TBD" styling, not blanks

## Testing

Vitest unit tests with fixture JSON captured from the real league:

- Draft order: bucket boundaries, maxPF ordering within bucket (lower first),
  QF-losers-in-bottom-8, ties, projected/locked blend
- Optimal lineup: superflex QB-vs-flex decisions, empty/short rosters
- Records: consolation exclusion, playoff vs regular season
- Trades: multi-asset deals with picks and FAAB
- Build-time smoke check: all pages render

## Out of scope (v1)

- Trade block (Sleeper's public API doesn't expose it; dropped)
- Any write features, auth, or user accounts
- Real-time (sub-minute) live scoring
