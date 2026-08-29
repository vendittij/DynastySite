import Link from 'next/link';
import { getAllSeasonInputs } from '@/lib/data';
import { careerStats, seasonSummaries, headToHead, allGames, type GameResult } from '@/lib/history';
import SeasonCard from '@/app/SeasonCard';
import Sparkline from '@/app/Sparkline';
import { TrophyIcon } from '@/app/icons';

export const revalidate = 300; // effective floor anyway: inner fetches use REVAL.live (300s)
export const metadata = { title: 'History' };

/** Short deterministic abbreviation for an owner name: initials of its words
 *  (single-word names take their first 6 characters), capped at 6 chars. */
function abbreviate(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return (words[0] ?? '').slice(0, 6).toUpperCase();
  return words.map((w) => w[0]).join('').slice(0, 6).toUpperCase();
}

/** Abbreviations for a set of owners, guaranteed unique: a collision is
 *  resolved by extending the later owner's abbreviation with more characters
 *  from its (space-stripped) name until it no longer collides. */
function abbreviateOwners(owners: { userId: string; name: string }[]): Map<string, string> {
  const used = new Set<string>();
  const out = new Map<string, string>();
  for (const o of owners) {
    const full = o.name.replace(/\s+/g, '').toUpperCase();
    let abbr = abbreviate(o.name);
    let len = abbr.length;
    while (used.has(abbr)) {
      len++;
      abbr = len <= full.length ? full.slice(0, len) : abbr + len;
    }
    used.add(abbr);
    out.set(o.userId, abbr);
  }
  return out;
}

/** Win-rate heat tint for a head-to-head cell: gold favors the row team,
 *  clay the column team; subtler as the record approaches .500. */
function heatColor(w: number, l: number): string | undefined {
  const games = w + l;
  if (!games) return undefined;
  const r = w / games;
  if (r === 0.5) return undefined;
  const a = Math.min(0.08 + 0.44 * Math.abs(r - 0.5), 0.3);
  return r > 0.5 ? `rgba(233, 189, 94, ${a})` : `rgba(178, 84, 58, ${a})`;
}

export default async function History() {
  const { seasons } = await getAllSeasonInputs();
  const career = careerStats(seasons);
  const summaries = seasonSummaries(seasons);
  const h2h = headToHead(seasons);
  // The H2H matrix goes by owner username, not team name — usernames are stable
  // across seasons and abbreviate far more recognizably.
  const owners = career.map((c) => ({ userId: c.userId, name: c.ownerName || c.name }));
  const abbrevs = abbreviateOwners(owners);

  // Per-owner chronological weekly-PF series (regular season + winners-bracket
  // playoffs — same game set `careerStats` uses for `highWeek`), for the
  // Trend sparkline column.
  const gamesByOwner = new Map<string, GameResult[]>();
  for (const g of allGames(seasons)) {
    const arr = gamesByOwner.get(g.userId);
    if (arr) arr.push(g);
    else gamesByOwner.set(g.userId, [g]);
  }
  const weeklyPFByOwner = new Map<string, { values: number[]; label: string }>();
  for (const [userId, games] of gamesByOwner) {
    games.sort((a, b) => a.season.localeCompare(b.season) || a.week - b.week);
    const values = games.map((g) => g.points);
    const firstSeason = games[0].season;
    const lastSeason = games[games.length - 1].season;
    const seasonSpan = firstSeason === lastSeason ? firstSeason : `${firstSeason}–${lastSeason}`;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const label = `Weekly PF trend (5-game avg), ${seasonSpan}, min ${min.toFixed(1)}, max ${max.toFixed(1)}`;
    weeklyPFByOwner.set(userId, { values, label });
  }

  return (
    <div className="space-y-8">
      <section>
        <h1 className="section-title">All-time standings</h1>
        <div className="card overflow-x-auto">
          <table className="stat-table">
            <thead>
              <tr>
                <th>Owner</th><th className="num">W-L-T</th><th className="num">Win %</th><th className="num">PF</th><th className="num">PA</th>
                <th className="num">Playoffs</th><th>Titles</th><th>2nd</th><th>Best</th><th>High week</th><th>Trend</th>
              </tr>
            </thead>
            <tbody>
              {career.map((c) => (
                <tr key={c.userId} className="tr-link">
                  <td>
                    <Link href={`/teams/${c.userId}`} className="row-anchor">{c.name}</Link>
                    {c.ownerName && c.ownerName !== c.name && (
                      <div className="text-xs text-sage-400">{c.ownerName}</div>
                    )}
                  </td>
                  <td className="num">{c.wins}-{c.losses}-{c.ties}</td>
                  <td className="num">{c.winPct}%</td>
                  <td className="num">{c.pf.toFixed(1)}</td>
                  <td className="num">{c.pa.toFixed(1)}</td>
                  <td className="num">{c.playoffApps}</td>
                  <td>
                    {c.championships
                      ? Array.from({ length: c.championships }, (_, i) => (
                          <TrophyIcon key={i} className="inline-block align-[-0.125em] text-gold-400" />
                        ))
                      : '—'}
                  </td>
                  <td>{c.runnerUps || '—'}</td>
                  <td>{c.bestFinish ?? '—'}</td>
                  <td>{c.highWeek.points.toFixed(1)} <span className="text-sage-400">({c.highWeek.season})</span></td>
                  <td>
                    {(() => {
                      const series = weeklyPFByOwner.get(c.userId);
                      return <Sparkline values={series?.values ?? []} label={series?.label} />;
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="section-title">Season by season</h2>
          {summaries.length > 4 && (
            <Link href="/history/seasons" className="more-link">
              View all seasons
            </Link>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {summaries.slice(0, 4).map((s) => (
            <SeasonCard key={s.season} summary={s} />
          ))}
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
                  <th key={o.userId} className="text-center" title={o.name}>{abbrevs.get(o.userId)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {owners.map((row) => (
                <tr key={row.userId}>
                  <td className="font-bold">{row.name}</td>
                  {owners.map((col) => {
                    if (row.userId === col.userId) return <td key={col.userId} className="text-center text-turf-600">—</td>;
                    const cell = h2h[row.userId]?.[col.userId] ?? { w: 0, l: 0, t: 0 };
                    const cls = cell.w > cell.l ? 'text-gold-400' : cell.w < cell.l ? 'text-sage-400' : '';
                    const bg = heatColor(cell.w, cell.l);
                    return (
                      <td key={col.userId} className={`text-center ${cls}`} style={bg ? { backgroundColor: bg } : undefined}>
                        {cell.w}-{cell.l}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-sage-400 mt-1">
          Shaded by win rate — gold favors the row owner&apos;s record vs. the column owner, clay disfavors it.
        </p>
      </section>
    </div>
  );
}
