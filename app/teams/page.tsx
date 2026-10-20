import Link from 'next/link';
import { getRosters, getUsers, getLosersBracket, REVAL } from '@/lib/sleeper/client';
import { getCurrentLeague, getAllSeasonInputs } from '@/lib/data';
import { buildStandings } from '@/lib/standings';
import { careerStats, seasonSummaries } from '@/lib/history';
import { playoffFinishes } from '@/lib/bracket';
import { TrophyIcon, ToiletIcon } from '@/app/icons';

export const revalidate = 300;
export const metadata = { title: 'Teams' };

export default async function Teams() {
  const league = await getCurrentLeague();
  const [rosters, users, { chain, seasons }] = await Promise.all([
    getRosters(league.league_id),
    getUsers(league.league_id),
    getAllSeasonInputs(),
  ]);
  const standings = buildStandings(rosters, users);
  const played = standings.some((t) => t.wins + t.losses + t.ties > 0);
  const divisions = [...new Set(standings.map((t) => t.division))].sort((a, b) => a - b);
  // Sleeper stores custom division names in league metadata when the commish sets them.
  const divisionName = (d: number) => league.metadata?.[`division_${d}`] ?? `Division ${d}`;

  const career = new Map(careerStats(seasons).map((c) => [c.userId, c]));
  // Pre-kickoff, a wall of 0-0s reads as broken — show last season's result instead.
  const lastDone = seasonSummaries(seasons)
    .filter((s) => s.championUserId != null)
    .sort((a, b) => a.season.localeCompare(b.season))
    .at(-1);
  const lastSeasonLine = (userId: string) => {
    const row = lastDone?.standings.find((t) => t.userId === userId);
    if (!lastDone || !row) return 'First season';
    const finish = lastDone.finishes[row.rosterId];
    return `${lastDone.season}: ${row.wins}-${row.losses}${row.ties ? `-${row.ties}` : ''}${finish ? ` · #${finish} finish` : ''}`;
  };

  // Reigning honors from the last completed season: champion, division
  // winners (best record then PF, as in playoffSeeds), and the Sacko.
  const champUserId = lastDone?.championUserId ?? null;
  const divWinnerIds = new Set<string>();
  if (lastDone) {
    const seen = new Set<number>();
    for (const t of lastDone.standings) {
      if (!seen.has(t.division)) {
        seen.add(t.division);
        divWinnerIds.add(t.userId);
      }
    }
  }
  let sackoUserId: string | null = null;
  try {
    const lastLeague = chain.find((l) => l.season === lastDone?.season);
    if (lastDone && lastLeague) {
      const finishes = playoffFinishes(await getLosersBracket(lastLeague.league_id, REVAL.frozen));
      const worst = Object.entries(finishes).sort((a, b) => b[1] - a[1])[0];
      const rid = worst ? Number(worst[0]) : null;
      sackoUserId = lastDone.standings.find((t) => t.rosterId === rid)?.userId ?? null;
    }
  } catch {
    sackoUserId = null;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-baseline gap-2">
        <h1 className="section-title">Teams</h1>
        {!played && <span className="badge">Preseason</span>}
      </div>
      {divisions.map((d) => (
        <section key={d}>
          <h2 className="section-title">{divisionName(d)}</h2>
          <div className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {standings.filter((t) => t.division === d).map((t) => {
              const c = career.get(t.userId);
              const isChamp = t.userId === champUserId;
              const isSacko = t.userId === sackoUserId;
              const isDivWinner = !isChamp && divWinnerIds.has(t.userId);
              return (
                <Link
                  key={t.userId}
                  href={`/teams/${t.userId}`}
                  className={`${isChamp ? 'card-featured' : 'card'} card-hover`}
                >
                  <div className="font-bold">{t.name}</div>
                  {t.ownerName && t.ownerName !== t.name && (
                    <div className="text-xs text-sage-400">{t.ownerName}</div>
                  )}
                  <div className="text-sm text-sage-400">
                    {played
                      ? `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ''} · ${t.pf.toFixed(1)} PF`
                      : lastSeasonLine(t.userId)}
                  </div>
                  {c && (
                    <div className="mt-1 text-xs text-sage-400">
                      All-time {c.wins}-{c.losses}{c.ties ? `-${c.ties}` : ''}
                      {c.championships > 0 && (
                        <span className="text-gold-400">
                          {' · '}
                          {Array.from({ length: c.championships }, (_, i) => (
                            <TrophyIcon key={i} className="inline-block align-[-0.125em]" />
                          ))}
                        </span>
                      )}
                    </div>
                  )}
                  {lastDone && (isChamp || isSacko || isDivWinner) && (
                    <div className="mt-2">
                      {isChamp && (
                        <span className="hw-chip hw-brass"><TrophyIcon /> {lastDone.season} Champion</span>
                      )}
                      {isSacko && (
                        <span className="stamp inline-flex items-center gap-1.5"><ToiletIcon /> {lastDone.season} Sacko</span>
                      )}
                      {isDivWinner && (
                        <span className="badge border-brass-lo text-gold-400">{lastDone.season} Division Winner</span>
                      )}
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
