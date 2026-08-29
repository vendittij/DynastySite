# Dynasty League Site

Read-only website for our 12-team Sleeper superflex dynasty league:
history, live projected rookie draft order, trades, standings, records.

## Develop

    npm install
    npm run dev        # http://localhost:3000
    npm test           # vitest unit suites (fixture-driven, no network)
    npm run build      # production build (fetches live Sleeper data)
    npm run lint       # eslint (next/core-web-vitals)
    npm run smoke-draft # print the live projected draft order to the terminal

## Data

- All league data comes from Sleeper's public API at request time, cached via ISR
  (past seasons ~weekly, current season ~5 min, projections ~6 h). No database.
- `data/players.json` is a trimmed copy of Sleeper's player DB, refreshed weekly
  by `.github/workflows/update-players.yml` (or manually: `npm run update-players`).
- `tests/fixtures/` is real league data captured by `npm run capture-fixtures`.
  Re-run only when adding tests that need fresher data; some tests assert
  season-specific facts and are pinned to the captured seasons.
- Weekly projection payloads exceed Next's 2MB data-cache limit; the build logs
  benign "Failed to set Next.js data cache" warnings for them. A per-instance memo
  (`getScoredProjections`) keeps refetches bounded.

## Credits

Favicon: football emoji from [Twemoji](https://github.com/twitter/twemoji)
(Copyright Twitter, Inc. and other contributors, licensed CC-BY 4.0).

## Deploy

Vercel: import the repo, framework preset "Next.js", no env vars needed.
The anchor league ID lives in `lib/data.ts` (`ANCHOR_LEAGUE_ID`); season rollover
is automatic from there.

Note: the FIRST build has no cached fallback — if Sleeper's API is unreachable
during the initial deploy, the build fails; just redeploy. After that, a failed
revalidation serves the last good page (stale-but-alive).

## League rules encoded here

Rookie draft order (see `lib/draft-order.ts`, regression-tested against the real
2026 draft): picks 1–6 = non-playoff teams by win bucket (0–2/3–5/6–8/9–10,
lower bucket first), then LOWER max-points-for first within a bucket;
picks 7–12 = playoff teams purely by finish, worst first (6th → 7 ... champion → 12).
Consolation-week games count for nothing anywhere on the site.
