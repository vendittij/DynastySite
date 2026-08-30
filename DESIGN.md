---
name: Smalbany Dynasty
description: Trophy-room league hub — near-black turf, brass hardware, engraved records
colors:
  turf-950: "#0a110d"
  turf-900: "#0d1611"
  turf-800: "#16241c"
  turf-750: "#1b2d22"
  turf-700: "#24362b"
  turf-600: "#2c4033"
  cream-100: "#ece5cf"
  cream-300: "#cfc3a2"
  sage-400: "#93a690"
  gold-400: "#e9bd5e"
  brass-hi: "#f0c66a"
  brass-lo: "#b8862f"
  clay: "#b2543a"
  silver-hi: "#d9d9d0"
  silver-lo: "#8f9389"
  bronze-hi: "#d29a6b"
  bronze-lo: "#8a5a34"
  shame-800: "#131a15"
  shame-600: "#3a4636"
  dust-400: "#8f8471"
typography:
  display:
    fontFamily: "Zilla Slab, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 700
    letterSpacing: "0.08em"
  title:
    fontFamily: "Zilla Slab, Georgia, serif"
    fontSize: "0.75rem"
    fontWeight: 600
    letterSpacing: "0.15em"
  body:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  data:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
  label:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "0.7rem"
    fontWeight: 400
    letterSpacing: "0.1em"
  micro:
    fontFamily: "Zilla Slab, Georgia, serif"
    fontSize: "0.6rem"
    fontWeight: 600
    letterSpacing: "0.14em"
  medal-numeral:
    fontFamily: "Zilla Slab, Georgia, serif"
    fontSize: "0.65rem"
    fontWeight: 700
  tagline:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "10px"
    fontWeight: 400
    letterSpacing: "0.22em"
  doc-h1:
    fontFamily: "Zilla Slab, Georgia, serif"
    fontSize: "1.25rem"
    fontWeight: 700
  doc-h2:
    fontFamily: "Zilla Slab, Georgia, serif"
    fontSize: "1.1rem"
    fontWeight: 700
rounded:
  stamp: "2px"
  chip: "3px"
  plaque: "4px"
  card: "6px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  card:
    backgroundColor: "{colors.turf-800}"
    textColor: "{colors.cream-100}"
    rounded: "{rounded.card}"
    padding: "16px"
  card-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.cream-100}"
    rounded: "{rounded.card}"
    padding: "16px"
---

# Design System: Smalbany Dynasty

## Overview

**Creative North Star: "The Trophy Room"**

The site is the league's trophy room: a dark, storied wall where every record, plaque, and shame is mounted and lit. The ground is near-black turf; the hardware is brass. Achievement gets the engraved treatment — gradient-brass plaques, medal chips, race bibs — while everything else recedes so the numbers can speak. The room takes its five-season history absurdly seriously, and that seriousness is the joke: the Sacko hangs on the same wall as the championship, in a deliberately shabbier frame.

The system is storied, irreverent, and engraved. Storied: an institution's voice — EST. 2022, all-time records, career sparklines. Irreverent: shame is first-class content ("Certified Last", the Punishments page); celebration and mockery share the wall. Engraved/premium: brass gradients, a slab-serif display face, plaque borders — quality hardware, never glitz. Components are **clubhouse sturdy**: solid, tactile, a little worn-in; comfort over polish.

**Key Characteristics:**
- Near-black turf ground with a faint brass vignette; flat surfaces, engraved depth
- Brass gradients reserved for earned things: identity, trophies, medals, pick bibs
- Dense, tabular, right-aligned data as the primary content
- Owner usernames as identity everywhere; team names as seasonal flavor
- Humor built into the componentry (shame cards, rotated stamps)

## Colors

A single warm metal on deep greens: turf neutrals carry the room, gold/brass carries the meaning, clay marks defeat.

### Primary
- **Trophy Gold** (#e9bd5e, `gold-400`): the working accent — section titles, key stat values, links on hover, active nav, win-shading in the H2H matrix. The everyday voice of achievement.
- **Polished Brass** (#f0c66a, `brass-hi`) and **Aged Brass** (#b8862f, `brass-lo`): always used together as a gradient (160°–180°), never alone as flat fills. They render the wordmark, the crest, featured-card borders, medals, and bibs.

### Tertiary
- **Defeat Clay** (#b2543a, `clay`): the semantic loss color — H2H losing-record cell shading (as rgba), and nothing else. Never a decorative accent.
- **Runner's Silver** (#d9d9d0 → #8f9389, `silver-hi`/`silver-lo`) and **Third-Place Bronze** (#d29a6b → #8a5a34, `bronze-hi`/`bronze-lo`): medal-chip gradients only, for ranks 2 and 3. Like brass, always a gradient pair, never flat fills, never generic UI.
- **Shame set**: **Shame Fill** (#131a15, `shame-800`), **Shame Border** (#3a4636, `shame-600`, always dashed), and **Dusty Stamp** (#8f8471, `dust-400`) — the Sacko's materials and nothing else's.

### Neutral
- **Turf scale** (#0a110d → #2c4033, `turf-950/900/800/750/700/600`): the room itself. 900 is the page ground (with a radial brass vignette at 5% alpha), 800 the card fill, 750 the featured-card highlight, 700 soft rules and row borders, 600 card borders.
- **Cream Ink** (#ece5cf, `cream-100`): primary text. **Faded Cream** (#cfc3a2, `cream-300`): secondary chrome accents.
- **Bench Sage** (#93a690, `sage-400`): muted text — owner sublines, table headers, footnotes, secondary values.

### Named Rules
**The Brass Is Earned Rule.** Brass gradients appear only on things that were earned or that name the institution: the wordmark, the crest, the champion's plaque border, medals, pick bibs. Generic UI never wears brass.

**The Shame Palette Rule.** Defeat gets its own materials — dashed borders, #131a15 fill, the dusty #8f8471 stamp, clay shading — and never borrows gold.

## Typography

**Display Font:** Zilla Slab (with Georgia, serif) — weights 500–700, loaded via next/font as `--font-zilla`
**Body Font:** IBM Plex Sans (with system-ui, sans-serif) — weights 400–700, loaded via next/font as `--font-plex`

**Character:** A sturdy slab serif doing the engraving over a plainspoken technical sans doing the bookkeeping. The slab appears small and spaced more often than large — captions on plaques, not billboards.

### Hierarchy
- **Display** (700, 1.5rem, uppercase, 0.08em tracking): the brass wordmark and page titles ("2027 Rookie Draft").
- **Title / section-title** (600, 0.75rem, uppercase, 0.15em tracking, Trophy Gold): every section heading sitewide. Deliberately small — an engraved plate above each exhibit.
- **Body** (400, 1rem, 1.5): running text.
- **Data** (400, 0.875rem, `tabular-nums`): stat tables — the site's dominant text.
- **Label** (400, 0.7rem, uppercase, 0.1em tracking, Bench Sage): table headers, the footer, "proj/locked" markers.
- **Micro** (600, 0.6rem display / 0.65rem medal numerals / 10px tagline): the hardware sizes — stamps, badges, medal digits, the masthead tagline. Never for readable prose.
- **Doc headings** (700, 1.25rem / 1.1rem): mirrored Google-Docs content only (`.doc-content`).

### Named Rules
**The Tabular Rule.** Every numeric column is `font-variant-numeric: tabular-nums` and right-aligned under a right-aligned header (`.num`). Digits align or they don't ship.

**The Small Caps Voice Rule.** Uppercase + letter-spacing is the system's labeling voice (titles, nav, labels, stamps). Never letterspace body or data text.

## Layout

A single `max-w-6xl` centered column with `px-4` gutters; sections stack on a 24–32px rhythm (`space-y-6`/`space-y-8`). Content lives in cards on the turf ground; dense collections use responsive grids (2 → 3 → 6 columns for matchups; 2 → 4 for team/pick cards) with 8–16px gaps. Wide tables sit inside `card overflow-x-auto` containers — the page body never scrolls horizontally. Heights are always natural: no fixed heights, no inner scrollbars. On mobile the grids collapse to one or two columns and the nav wraps to at most two tight rows.

## Elevation & Depth

Flat by default — the wall doesn't float. Depth is conveyed by engraving, not shadow: gradient borders on featured plaques, a 1px inset brass sheen (`inset 0 1px 0 rgba(240,198,106,0.15)`), the page's radial brass vignette, and tone steps within the turf scale. The single true drop shadow in the system belongs to the crest (`0 2px 10px rgba(0,0,0,0.5)`), which reads as an object mounted proud of the wall.

### Named Rules
**The Flat Wall Rule.** Surfaces are flat at rest and stay flat. Hover may lift a clickable card 2px (reduced-motion guarded), but no resting element carries a drop shadow except the crest.

## Shapes

Soft-cornered rectangles at hardware scale: cards 6px, plaque-ish elements (crest) 4px, small chips (bibs) 3px, stamps 2px, badges full-pill, medals circular. Borders are 1px solid turf tones — except shame, which is 1px *dashed*, and the featured tier, whose border is the brass gradient itself (via layered `background-clip`). The one rotation in the system is the −3° "Certified Last" stamp; nothing else tilts.

## Components

### Cards (four tiers)
- **Character:** clubhouse sturdy — solid fills, honest borders, natural height.
- **Standard `.card`:** turf-800 fill, 1px turf-600 border, 6px radius, 16px padding (`.card-tight`: 8px).
- **Featured `.card-featured`:** the trophy plaque — turf-750→800 vertical gradient fill, brass gradient border, inset brass sheen. **One per page maximum**, on the page's single most important element (e.g. the champion banner).
- **Quiet `.card-quiet`:** transparent fill, 1px turf-700 border — dense secondary lists (trade log).
- **Shame `.card-shame`:** #131a15 fill, dashed #3a4636 border, paired with `.stamp` (−3° rotated, dusty #8f8471, uppercase display type).
- **Hover `.card-hover`:** clickable cards only — border shifts to Aged Brass and lifts 2px (`display: block`; transform guarded by `prefers-reduced-motion`).

### Tables
- **`.stat-table`:** 0.875rem, tabular-nums, sage uppercase headers (nowrap), turf-700 row rules, no outer border (the card provides it), `.num` cells right-aligned.
- **Scroll affordance:** `card overflow-x-auto` wrappers carry edge scrolling-shadows (dark 16px gradients under `local` cover layers) so clipped columns announce themselves; the shadow at an end disappears once that end is fully in view.
- **Clickable rows `.tr-link` + `.row-anchor`:** the name cell's link stretches over the whole row (::after inset 0, z-index 1 so it paints above sibling cells); hover paints a 6%-alpha gold row tint, a 2px inset brass bar on the left edge, and turns the name gold. Focus-visible draws a gold outline plus the same tint across the full row (keyboard-verified, not screenshot-approved).
- **Heat cells (H2H):** win-rate shading — gold rgba for winning records, clay rgba for losing, alpha 0.08–0.30 scaled by distance from .500; text color never changes.

### Navigation
- **Masthead `.masthead`:** brass-gradient wordmark + crest ("S" on brass, the system's one drop shadow), tagline in label voice, 1px turf-600 bottom rule overlaid by a 2px brass gradient line.
- **Links `.nav-link`:** 0.75rem uppercase sage; hover grows a 1px brass underline from the left (0.18s, motion-guarded); the active page carries a static gold underline (`underline-offset-8`) instead.

### Achievement hardware
- **Bib `.bib`:** brass-gradient chip, 3px radius, dark display-font numeral — draft pick numbers (round 1 only).
- **Medals `.medal-1/2/3`:** 1.15rem circular chips — brass, silver (#d9d9d0→#8f9389), bronze (#d29a6b→#8a5a34) — ranks 1–3 in record tables; ranks 4+ stay plain sage numerals.
- **Badge `.badge`:** pill outline chip in label voice (e.g. "Preseason").
- **Icons:** inline SVG, `currentColor`, 1em (`TrophyIcon`, `ToiletIcon`) — no emoji for core iconography.

### Trophy case (team pages)
- **Hardware chips `.hw-chip` + `.hw-brass`:** the header shelf carries only the big hardware — brass championship year plates ("2024 CHAMPION": 3px radius, display font, uppercase, dark text) and `.stamp` Sacko years. Placements and division titles live in the rafters, not on the plaque. An empty shelf says so in the label voice ("The shelf awaits · best finish #4") — never blank.
- **Season banners `.banner` + `.banner-face`:** podium and titles only — a placement banner for finishes 1–3, plus a separate division-winner banner for every division title, even in a year that also medaled. Nothing below third hangs (the Sacko's shame is the shelf stamp), and the in-progress season hangs nothing. Notched via clip-path; the 1px edge is its own layer since clip-path swallows borders. Materials: `.banner-brass` champion, `.banner-silver` runner-up, `.banner-bronze` third, `.banner-playoff` (brass-lo edge on turf-750) division winner. Banners wrap; they never scroll.
- **Lore tints `.card-tint-gold/.card-tint-clay`:** the H2H heat semantics laid over a standard card — gold for the "Favorite victim" card, clay for the "Nemesis" card. Same rule as heat cells: the tint carries the meaning, text color never changes.
- **Featured header:** a champion's team page wears `.card-featured` on its header plaque (still the one-per-page maximum); everyone else gets a standard card. Shame stays on the year's hardware, never on the team's identity.

### Sparkline (signature)
110×26 inline SVG in table rows: a 5-game rolling average drawn as a Catmull-Rom spline — 2px Trophy Gold line, 10%-alpha gold area fill, endpoint dot ringed in the card color. No axes, no grids, no labels; the numbers live in neighboring columns. `role="img"` with an honest label naming the smoothing.

### More-links `.more-link`
Small uppercase sage links whose "→" is generated (::after) and nudges 3px right on hover (motion-guarded). Callers pass text only.

### Filter select `.select`
Themed native `<select>` for filters with more options than a chip row can carry (≥5): turf-800 fill, turf-600 border, 4px plaque radius, `color-scheme: dark` so the option popup stays dark, gold focus outline. Chip-link rows are for ≤6 options (seasons); anything larger collapses into a select.

## Do's and Don'ts

### Do:
- **Do** put owner usernames first everywhere; team names are secondary flavor in sage sublines.
- **Do** right-align every numeric column with `.num` under a right-aligned header (The Tabular Rule).
- **Do** guard every transform/motion effect with `@media (prefers-reduced-motion: no-preference)`; color transitions may run unguarded.
- **Do** keep one `.card-featured` per page, on the single most important element.
- **Do** let content set height — cards and lists grow naturally.
- **Do** give shame its own deliberate materials (dashed border, stamp, clay) — the joke is in the craft.

### Don't:
- **Don't** add fixed heights or inner scrollbars; the page scrolls, containers don't. Two sanctioned exceptions: horizontal table overflow inside its own card, and `.scroll-y-quiet` (capped height, hidden scrollbar) on the team page's trade history so an unbounded feed can't stretch the page.
- **Don't** put brass gradients on generic UI — brass is earned (The Brass Is Earned Rule).
- **Don't** add drop shadows to resting surfaces; the crest is the only mounted object (The Flat Wall Rule).
- **Don't** introduce a second accent hue; gold/brass vs. clay is the entire emotional range.
- **Don't** use emoji as designed iconography in chrome or banners — inline SVG with `currentColor` (legacy emoji in data cells, e.g. History titles, are tolerated until replaced).
- **Don't** letterspace body or data text; tracking belongs to the uppercase label voice only.
