# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The 12 owners of the Smalbany Dynasty fantasy football league (Sleeper). Usage is mixed: quick phone checks (scores, standings, pick race) plus deeper desktop sessions (history digging, trade research, record hunting). The commissioner (rguo98) and site owner (jditti) are the heaviest users, but the site is built for the whole league.

## Product Purpose

The league's one-stop hub — everything in one shareable place: live standings and matchups, all-time history and records, the rookie-draft pick race, trade log, rules, dues, and punishments. Success means league mates treat it as the league's homepage instead of digging through the Sleeper app.

## Positioning

Derives and celebrates what Sleeper doesn't: all-time records and head-to-head history across seasons, the Sacko and league lore, and the league's amended draft-order rule computed live from actual results plus Sleeper projections. Sleeper holds the data; this site holds the meaning.

## Operating Context

- 12-team superflex dynasty league, est. 2022, 3 divisions, hosted on Sleeper. Weekly NFL rhythm (in-season) with an offseason centered on the rookie draft and trades.
- Rules and Punishments pages mirror the co-commissioner's Google Docs (~5 min refresh); the docs remain the editable source.
- The rookie draft order follows a league-amended rule (picks 1–6 by win bucket then max-PF, picks 7–8 the same among quarterfinal losers, picks 9–12 by playoff finish); the site is its computed authority and the logic is regression-tested.
- Deployed on Vercel; push to main is production. Data revalidates on ~5-minute windows.

## Capabilities and Constraints

Hard constraints (user-confirmed, must never break):

- **All data derives from the Sleeper API** (plus the mirrored Google Docs for rules/punishments). No manual data entry, ever.
- **Public URL, no login.** Anyone with the link can see everything; no accounts or auth.
- **Usernames over team names.** Owner usernames are the primary identity everywhere; team names are secondary, per-season flavor.
- **Zero-maintenance.** New seasons, trades, drafts, and results must appear without code changes.

## Brand Commitments

- Name: **Smalbany Dynasty**, est. 2022.
- Visual identity: the "Turf & Brass" system (chosen by the owner, Aug 2026) — near-black turf ground, brass-gradient accents, Zilla Slab display + IBM Plex Sans body, trophy-plaque/shame-card card tiers. Tokens live in `app/globals.css`.
- Voice: irreverent league humor is part of the product — the Sacko, "Certified Last", the Punishments page. Celebration and shame are both first-class content.

## Evidence on Hand

- Real league data 2022–present via the Sleeper API (standings, matchups, playoffs, trades, draft picks).
- Champions: 2022–2025 recorded in-app from bracket data; Sacko likewise.
- Rules/dues/punishments: co-commissioner's Google Docs (IDs in `lib/docs.ts`).
- No testimonials, marketing claims, or external benchmarks exist — nothing of that kind may be invented.

## Product Principles

1. **Sleeper is the single source of truth** — the site derives, never hand-maintains.
2. **Usernames are identity**; team names are seasonal color.
3. **Lore is the product** — records, streaks, shame, and history deserve the same craft as live scores.
4. **Runs untouched** season over season; nothing on the site should require an edit when the league moves on.
5. **Both reading modes are first-class** — the 30-second phone check and the 30-minute desktop deep dive.
