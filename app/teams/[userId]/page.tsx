import { notFound } from 'next/navigation';
import { getRosters, getUsers, getTradedPicks } from '@/lib/sleeper/client';
import { getAllSeasonInputs, getTrades, getCurrentLeague } from '@/lib/data';
import { careerStats } from '@/lib/history';
import { filterTrades, sideSummary } from '@/lib/trades';
import { buildStandings, teamName } from '@/lib/standings';
import { playerInfo } from '@/lib/players';
import { TrophyIcon } from '@/app/icons';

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
    await getTrades(chain, state),
    { userId },
  );

  // Picks owned across future seasons: own picks unless traded away, plus acquired
  const nextSeasons = [1, 2, 3].map((i) => String(parseInt(current.season, 10) + i));
  const nameByRoster = new Map(standings.map((t) => [t.rosterId, t.name]));
  const picksOwned: { season: string; round: number; via: string | null }[] = [];
  const picksOwed: { season: string; round: number; to: string | null }[] = [];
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
        if (orig.rosterId === roster.roster_id && ownerRoster !== roster.roster_id) {
          picksOwed.push({
            season, round,
            to: nameByRoster.get(ownerRoster) ?? null,
          });
        }
      }
    }
  }

  const groups: [string, string[] | null][] = [
    // Sleeper marks empty starter slots with the literal id "0" — don't render those.
    ['Starters', (roster.starters ?? []).filter((id) => id !== '0')],
    ['Bench', (roster.players ?? []).filter(
      (p) => !roster.starters?.includes(p) && !roster.taxi?.includes(p) && !roster.reserve?.includes(p),
    )],
    ['Taxi', roster.taxi],
    ['IR', roster.reserve],
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold">
          {teamName(user, roster.roster_id)}
        </h1>
        {user.display_name !== teamName(user, roster.roster_id) && (
          <p className="text-xs text-sage-400">{user.display_name}</p>
        )}
        <p className="text-sm text-sage-400">
          {me.wins}-{me.losses}{me.ties ? `-${me.ties}` : ''} this season · All-time{' '}
          {career.wins}-{career.losses}{career.ties ? `-${career.ties}` : ''} ({career.winPct}%) ·{' '}
          {career.championships} <TrophyIcon className="inline-block align-[-0.125em] text-gold-400" /> · Playoffs {career.playoffApps}x · High week{' '}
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
          <div className="card">
            <h2 className="section-title">Picks owed</h2>
            {picksOwed.length === 0 ? (
              <p className="text-sm text-sage-400">None — all own picks in hand.</p>
            ) : (
              <ul className="text-sm">
                {picksOwed.map((p, i) => (
                  <li key={i}>
                    {p.season} round {p.round}
                    {p.to ? <span className="text-sage-400"> · to {p.to}</span> : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h2 className="section-title">Trade history ({trades.length})</h2>
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {trades.map((t) => (
                <div key={t.id} className="card text-xs">
                  <div className="text-sage-400">
                    {t.season} · {t.offseason ? 'Offseason' : `week ${t.week}`}
                  </div>
                  {t.sides.map((s) => (
                    <div key={s.rosterId}>
                      <span className="text-gold-400">{s.name}</span> gets {sideSummary(s)}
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
