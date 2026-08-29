import Link from 'next/link';
import { getNflState, getMatchups, getRosters, getUsers } from '@/lib/sleeper/client';
import { getCurrentLeague, getTrades, getDraftContext, getScoredProjections } from '@/lib/data';
import { buildStandings, playoffSeeds } from '@/lib/standings';
import { teamOptimal, pairings } from '@/lib/projections';
import { sideSummary } from '@/lib/trades';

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
  const played = standings.some((t) => t.wins + t.losses + t.ties > 0);
  const seeds = played ? playoffSeeds(standings, league.settings.playoff_teams).map((t) => t.rosterId) : [];

  // Which week to feature
  const inSeason = state.season_type === 'regular' || state.season_type === 'post';
  const week = inSeason ? Math.min(Math.max(state.week, 1), 17) : 1;
  const matchups = await getMatchups(league.league_id, week);

  // Projected scores when the featured week hasn't been played
  const projected = !inSeason || matchups.every((m) => m.points === 0);
  let points = new Map(matchups.map((m) => [m.roster_id, m.points]));
  if (projected) {
    try {
      const proj = await getScoredProjections(league, week, rosters);
      points = new Map(
        rosters.map((r) => [r.roster_id, teamOptimal(r.players, proj, league.roster_positions)]),
      );
    } catch {
      points = new Map(); // projections unavailable — show matchups without scores
    }
  }

  const games = pairings(matchups);

  // Each side widget degrades on its own — a draft-teaser failure must not 500 the page.
  const [tradesResult, draftResult] = await Promise.allSettled([
    getTrades([league], state),
    getDraftContext(),
  ]);
  const trades = tradesResult.status === 'fulfilled' ? tradesResult.value : [];
  const draft = draftResult.status === 'fulfilled' ? draftResult.value : null;

  const divisions = [...new Set(standings.map((t) => t.division))].sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <section>
        <h2 className="section-title">
          Week {week} {projected ? '· projected' : ''}
        </h2>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
          {games.map(([a, b]) => (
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
                          {t.ownerName && t.ownerName !== t.name && (
                            <div className="text-xs text-sage-400">@{t.ownerName}</div>
                          )}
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
          {played && (
            <p className="mt-1 text-xs text-sage-400">★ = playoff position today</p>
          )}
        </section>

        <section className="space-y-6">
          <div>
            <h2 className="section-title">Recent trades</h2>
            <div className="space-y-2">
              {trades.slice(0, 3).map((t) => (
                <div key={t.id} className="card text-xs">
                  {t.sides.map((s) => (
                    <div key={s.rosterId}>
                      <span className="text-gold-400">{s.name}</span> gets {sideSummary(s)}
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
          {draft && (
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
          )}
        </section>
      </div>
    </div>
  );
}
