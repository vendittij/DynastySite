import Link from 'next/link';
import { TrophyIcon, ToiletIcon } from '@/app/icons';
import { ReorderGroup, ReorderItem, Position } from '@/app/Reorder';
import { getNflState, getMatchups, getRosters, getUsers, getLosersBracket } from '@/lib/sleeper/client';
import { getCurrentLeague, getTrades, getDraftContext, getScoredProjections, getAllSeasonInputs } from '@/lib/data';
import { buildStandings, playoffSeeds } from '@/lib/standings';
import { playoffFinishes } from '@/lib/bracket';
import { teamOptimal, pairings } from '@/lib/projections';
import { sideSummary } from '@/lib/trades';
import { REVAL } from '@/lib/sleeper/client';

interface Honoree {
  season: string;
  name: string;
  ownerName: string;
  userId: string;
}

/** Champion and Sacko (overall last place) of the most recent completed season. */
async function lastSeasonHonors(): Promise<{ champion: Honoree | null; sacko: Honoree | null }> {
  try {
    const { chain, seasons } = await getAllSeasonInputs();
    const last = [...seasons].filter((s) => s.throughWeek >= 18).at(-1);
    const league = chain.find((l) => l.season === last?.season);
    if (!last || !league) return { champion: null, sacko: null };
    const standings = buildStandings(last.rosters, last.users);
    const honoree = (rosterId: number | undefined): Honoree | null => {
      const t = standings.find((s) => s.rosterId === rosterId);
      return t ? { season: last.season, name: t.name, ownerName: t.ownerName, userId: t.userId } : null;
    };
    const champFinishes = playoffFinishes(last.bracket);
    const champRoster = Number(Object.entries(champFinishes).find(([, p]) => p === 1)?.[0]);
    // The losers bracket's placement games mirror the winners bracket; its worst
    // finisher (highest place value) lost the Toilet Bowl — the Sacko.
    const loserFinishes = playoffFinishes(await getLosersBracket(league.league_id, REVAL.frozen));
    const worst = Object.entries(loserFinishes).sort((a, b) => b[1] - a[1])[0];
    return { champion: honoree(champRoster), sacko: honoree(worst ? Number(worst[0]) : undefined) };
  } catch {
    return { champion: null, sacko: null };
  }
}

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
  const [tradesResult, draftResult, honorsResult] = await Promise.allSettled([
    getTrades([league], state),
    getDraftContext(),
    lastSeasonHonors(),
  ]);
  const trades = tradesResult.status === 'fulfilled' ? tradesResult.value : [];
  const draft = draftResult.status === 'fulfilled' ? draftResult.value : null;
  const honors = honorsResult.status === 'fulfilled' ? honorsResult.value : { champion: null, sacko: null };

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
              {[a, b].map((rid) => {
                const t = standings.find((s) => s.rosterId === rid);
                const name = t?.name ?? nameOf(rid);
                return (
                  <div key={rid}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate" title={name}>{name}</span>
                      <span className={projected ? 'italic text-sage-400' : 'text-gold-400'}>
                        {points.get(rid)?.toFixed(2) ?? '—'}
                      </span>
                    </div>
                    {t?.ownerName && t.ownerName !== name && (
                      <div className="truncate text-xs text-sage-400">{t.ownerName}</div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      {(honors.champion || honors.sacko) && (
        <section className="grid grid-cols-2 gap-2">
          {honors.champion && (
            <div className="card-featured flex items-baseline justify-between gap-2">
              <span className="text-sm">
                <TrophyIcon className="inline-block align-[-0.125em] text-gold-400" /> <span className="text-xs uppercase tracking-widest text-sage-400">{honors.champion.season} Champion</span>{' '}
                <Link href={`/teams/${honors.champion.userId}`} className="font-bold text-gold-400 hover:underline">
                  {honors.champion.name}
                </Link>{' '}
                <span className="text-xs text-sage-400">{honors.champion.ownerName}</span>
              </span>
            </div>
          )}
          {honors.sacko && (
            <div className="card-shame flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <span className="text-sm">
                <ToiletIcon className="inline-block align-[-0.125em] text-sage-400" /> <span className="text-xs uppercase tracking-widest text-sage-400">{honors.sacko.season} Sacko</span>{' '}
                <Link href={`/teams/${honors.sacko.userId}`} className="font-bold hover:underline">
                  {honors.sacko.name}
                </Link>{' '}
                <span className="text-xs text-sage-400">{honors.sacko.ownerName}</span>
              </span>
              <span className="stamp ml-auto">Certified Last</span>
            </div>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <div className="flex items-baseline gap-2">
            <h2 className="section-title">Standings</h2>
            {!played && <span className="badge">Preseason</span>}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {divisions.map((d) => (
              <div key={d} className="card">
                <table className="stat-table">
                  <thead>
                    <tr><th>{league.metadata?.[`division_${d}`] ?? `Div ${d}`}</th><th className="num">W-L</th><th className="num">PF</th></tr>
                  </thead>
                  <ReorderGroup storageKey={`standings-${league.season}-div${d}`} as="tbody">
                    {standings.filter((t) => t.division === d).map((t) => (
                      <ReorderItem key={t.rosterId} id={String(t.rosterId)} as="tr" className="tr-link">
                        <td>
                          <Link href={`/teams/${t.userId}`} className="row-anchor">
                            {seeds.includes(t.rosterId) ? '★ ' : ''}{t.name}
                          </Link>
                          {t.ownerName && t.ownerName !== t.name && (
                            <div className="text-xs text-sage-400">{t.ownerName}</div>
                          )}
                        </td>
                        <td className="num">{t.wins}-{t.losses}{t.ties ? `-${t.ties}` : ''}</td>
                        <td className="num">{t.pf.toFixed(1)}</td>
                      </ReorderItem>
                    ))}
                  </ReorderGroup>
                </table>
              </div>
            ))}
          </div>
          {played && (
            <p className="mt-1 text-xs text-sage-400">★ = playoff position today</p>
          )}
        </section>

        <section className="flex flex-col">
          <div className="flex items-baseline justify-between">
            <h2 className="section-title">Recent trades</h2>
            <Link href="/trades" className="more-link">
              All trades
            </Link>
          </div>
          {/* On lg the list is absolutely positioned so it can't grow the grid row —
              the standings column alone sets the height. No scrolling: the few cards
              shown are spaced out (justify-between) to uniformly fill that height. */}
          <div className="relative min-h-0 flex-1">
            <div className="space-y-2 lg:absolute lg:inset-0 lg:flex lg:flex-col lg:justify-between lg:space-y-0 lg:gap-2 lg:overflow-hidden">
              {trades.slice(0, 4).map((t) => (
                <div key={t.id} className="card-quiet card-tight text-xs">
                  {t.sides.map((s) => (
                    <div key={s.rosterId}>
                      <span className="text-gold-400">{s.name}</span> gets {sideSummary(s)}
                    </div>
                  ))}
                </div>
              ))}
              {trades.length === 0 && <p className="text-sm text-sage-400">No trades yet this season.</p>}
            </div>
          </div>
        </section>
      </div>

      {draft && (
        <section>
          <div className="flex items-baseline justify-between">
            <h2 className="section-title">{draft.targetSeason} pick race</h2>
            <Link href="/draft" className="more-link">
              Full order
            </Link>
          </div>
          <ReorderGroup storageKey={`pickrace-${draft.targetSeason}`} as="div" className="stagger-fade grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {draft.order.map((p, i) => {
              // Picks 1.01–1.05 step down in size from 1.08x; 1.06 onward are 1x.
              // The independent `scale` property doesn't fight the hover lift's transform.
              const tier = Math.max(0, 5 - i);
              const size = tier ? { scale: 1 + tier * 0.016, position: 'relative' as const, zIndex: tier } : undefined;
              const ownerUserId = standings.find((t) => t.rosterId === p.ownerRosterId)?.userId;
              const content = (
                <>
                  <div className="bib"><Position prefix="1." pad={2} /></div>
                  <div className="truncate font-bold">{p.originalName}</div>
                  {p.originalOwner && p.originalOwner !== p.originalName && (
                    <div className="truncate text-xs text-sage-400">{p.originalOwner}</div>
                  )}
                  <div className="mt-1 whitespace-nowrap text-xs text-sage-400">
                    proj {p.wins}-{p.losses} · {p.maxPf.toFixed(1)}
                  </div>
                  {p.ownerRosterId !== p.originalRosterId && (
                    <div className="truncate text-xs text-gold-400">→ {p.ownerUser}</div>
                  )}
                </>
              );
              // The wrapper is the grid cell (and the thing that slides); `grid`
              // stretches the card to the row height like before, and
              // grid-cols-1 (minmax(0,1fr)) stops long nowrap names from
              // widening the card past its cell into its neighbor.
              return (
                <ReorderItem key={p.originalRosterId} id={String(p.originalRosterId)} as="div" className="grid grid-cols-1">
                  {ownerUserId ? (
                    <Link href={`/teams/${ownerUserId}`} className="card card-hover text-sm" style={size}>
                      {content}
                    </Link>
                  ) : (
                    <div className="card text-sm" style={size}>{content}</div>
                  )}
                </ReorderItem>
              );
            })}
          </ReorderGroup>
        </section>
      )}
    </div>
  );
}
