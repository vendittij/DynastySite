import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getRosters, getUsers, getTradedPicks, getLosersBracket, REVAL } from '@/lib/sleeper/client';
import Link from 'next/link';
import { getAllSeasonInputs, getTrades, getCurrentLeague, getDraftHistory } from '@/lib/data';
import { careerStats, seasonSummaries, headToHead, franchiseScorers, type CareerStats } from '@/lib/history';
import { playoffFinishes, bracketRosterIds } from '@/lib/bracket';
import { filterTrades, sideSummary } from '@/lib/trades';
import { buildStandings, teamName } from '@/lib/standings';
import { playerInfo } from '@/lib/players';
import { TrophyIcon, ToiletIcon } from '@/app/icons';
import CountUp from '@/app/CountUp';

export const revalidate = 300;

export async function generateStaticParams() {
  const league = await getCurrentLeague();
  const users = await getUsers(league.league_id);
  return users.map((u) => ({ userId: u.user_id }));
}

export async function generateMetadata(
  { params }: { params: Promise<{ userId: string }> },
): Promise<Metadata> {
  const { userId } = await params;
  const league = await getCurrentLeague();
  const [users, rosters] = await Promise.all([
    getUsers(league.league_id),
    getRosters(league.league_id),
  ]);
  const user = users.find((u) => u.user_id === userId);
  const roster = rosters.find((r) => r.owner_id === userId);
  return { title: user ? teamName(user, roster?.roster_id ?? 0) : 'Teams' };
}

/** One season on the team's banner rafter. */
interface TeamSeason {
  season: string;
  wins: number;
  losses: number;
  ties: number;
  finish: number | null;
  champion: boolean;
  sacko: boolean;
  divisionWinner: boolean;
  inProgress: boolean;
}

/** Placement banners hang for the podium only; everything below stays off
    the wall (the Sacko's shame lives on the shelf stamp). Division titles
    always hang, as their own banner, even in a year that also medaled. */
const BANNER_FINISH_CAP = 3;

function Banner({ s, kind }: { s: TeamSeason; kind: 'placement' | 'division' }) {
  const division = kind === 'division';
  const material = division ? 'banner-playoff'
    : s.finish === 1 ? 'banner-brass'
    : s.finish === 2 ? 'banner-silver'
    : s.finish === 3 ? 'banner-bronze'
    : '';
  const label = division ? 'Division winner'
    : s.finish === 1 ? 'Champion'
    : s.finish === 2 ? 'Runner-up'
    : s.finish === 3 ? 'Third place'
    : `#${s.finish}`;
  return (
    <div className={`banner ${material}`}>
      <div className="banner-face">
        <div className="font-display text-sm font-bold">{s.season}</div>
        <div className="banner-sub font-display text-[0.6rem] font-semibold uppercase tracking-[0.12em]">
          {!division && s.finish === 1 && <TrophyIcon className="mx-auto mb-0.5 text-base" />}
          {label}
        </div>
        <div className="mt-auto pb-4 text-xs tabular-nums">
          {s.wins}-{s.losses}{s.ties ? `-${s.ties}` : ''}
        </div>
      </div>
    </div>
  );
}

/** The header plaque carries only the big hardware: titles and Sackos. */
function Shelf({ seasons, bestFinish }: { seasons: TeamSeason[]; bestFinish: number | null }) {
  const items: React.ReactNode[] = [];
  for (const s of seasons) {
    if (s.champion) {
      items.push(
        <span key={`c${s.season}`} className="hw-chip hw-brass"><TrophyIcon /> {s.season} Champion</span>,
      );
    }
    if (s.sacko) {
      items.push(
        <span key={`s${s.season}`} className="stamp inline-flex items-center gap-1.5"><ToiletIcon /> {s.season} Sacko</span>,
      );
    }
  }
  if (items.length === 0) {
    return (
      <p className="text-xs uppercase tracking-[0.1em] text-sage-400">
        The shelf awaits{bestFinish ? ` · best finish #${bestFinish}` : ''}
      </p>
    );
  }
  return <div className="flex flex-wrap items-center gap-2">{items}</div>;
}

function StatStrip({ c, trades }: {
  c: CareerStats;
  trades: { total: number; season: string; thisSeason: number; href: string };
}) {
  const cells: [string, ReactNode, string?, string?][] = [
    ['All-time', `${c.wins}-${c.losses}${c.ties ? `-${c.ties}` : ''}`],
    ['Win %', `${c.winPct}`],
    ['Trades', <CountUp key="t" value={trades.total} />, `${trades.season}: ${trades.thisSeason}`, trades.href],
    ['Points for', <CountUp key="p" value={Math.round(c.pf)} delay={0.12} />],
    ['Playoffs', c.playoffApps ? `${c.playoffApps}× · ${c.playoffWins}-${c.playoffLosses}` : '—'],
    ['High week', <CountUp key="h" value={c.highWeek.points} decimals={1} delay={0.24} />, `${c.highWeek.season} wk ${c.highWeek.week}`],
  ];
  return (
    <div className="card card-tight grid grid-cols-3 gap-y-3 sm:grid-cols-6">
      {cells.map(([label, value, sub, href], i) => {
        const body = (
          <>
            <div className="text-[0.65rem] uppercase tracking-[0.1em] text-sage-400">{label}</div>
            <div className="font-display text-lg font-bold tabular-nums">{value}</div>
            {sub && <div className="text-[0.65rem] text-sage-400">{sub}</div>}
          </>
        );
        return (
          <div key={label} className={`px-3 ${i > 0 ? 'sm:border-l sm:border-turf-700' : ''}`}>
            {href ? <Link href={href} className="block hover:text-gold-400">{body}</Link> : body}
          </div>
        );
      })}
    </div>
  );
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
  const [allTrades, draftHistory] = await Promise.all([
    getTrades(chain, state),
    getDraftHistory(chain, state),
  ]);
  const trades = filterTrades(allTrades, { userId });

  // Draft résumé: this franchise's selections, newest first. The card shows
  // the five most recent first-rounders; the drill-down page has everything.
  const myPicks = draftHistory.filter((p) => p.userId === userId);
  const firstRounders = myPicks.filter((p) => p.round === 1).slice(0, 5);

  // The trophy case: overall placements and each completed season's Sacko.
  // The losers bracket mirrors the winners bracket, so its place k is overall
  // place (winners-bracket size + k); its worst finisher is the Sacko.
  const sackoSeasons = new Set<string>();
  const loserPlaces = new Map<string, Record<number, number>>(); // season -> rosterId -> overall place
  await Promise.all(seasons.filter((s) => s.throughWeek >= 18).map(async (s) => {
    const league = chain.find((l) => l.season === s.season);
    if (!league) return;
    const finishes = playoffFinishes(await getLosersBracket(league.league_id, REVAL.frozen));
    const winnersCount = bracketRosterIds(s.bracket).size;
    const overall: Record<number, number> = {};
    for (const [rid, p] of Object.entries(finishes)) overall[Number(rid)] = winnersCount + p;
    loserPlaces.set(s.season, overall);
    const worst = Object.entries(finishes).sort((a, b) => b[1] - a[1])[0];
    if (worst && s.rosters.find((r) => r.roster_id === Number(worst[0]))?.owner_id === userId) {
      sackoSeasons.add(s.season);
    }
  }));
  const teamSeasons: TeamSeason[] = seasonSummaries(seasons)
    .sort((a, b) => a.season.localeCompare(b.season))
    .flatMap((sum) => {
      const row = sum.standings.find((t) => t.userId === userId);
      if (!row) return [];
      const input = seasons.find((s) => s.season === sum.season)!;
      const finish = sum.finishes[row.rosterId]
        ?? loserPlaces.get(sum.season)?.[row.rosterId]
        ?? null;
      // Division winner: best record per division (wins then PF) — the same
      // rule playoffSeeds uses, on standings that arrive already sorted so.
      const divisionLeaders = new Map<number, number>();
      for (const t of sum.standings) {
        if (!divisionLeaders.has(t.division)) divisionLeaders.set(t.division, t.rosterId);
      }
      return [{
        season: sum.season,
        wins: row.wins, losses: row.losses, ties: row.ties,
        finish,
        champion: finish === 1,
        sacko: sackoSeasons.has(sum.season),
        divisionWinner: divisionLeaders.get(row.division) === row.rosterId,
        inProgress: input.throughWeek < 18,
      }];
    });

  // Rivalry lore: owners faced at least 3 times, at the extremes of win rate.
  const ownerNames = new Map(standings.map((t) => [t.userId, t.ownerName || t.name]));
  const rivals = Object.entries(headToHead(seasons)[userId] ?? {})
    .flatMap(([oid, r]) => {
      const name = ownerNames.get(oid);
      const games = r.w + r.l + r.t;
      return name && games >= 3 ? [{ name, oid, ...r, pct: r.w / games }] : [];
    })
    .sort((a, b) => a.pct - b.pct || b.l - a.l);
  const nemesis = rivals[0] && rivals[0].pct < 0.5 ? rivals[0] : null;
  const victim = rivals.at(-1) && rivals.at(-1)!.pct > 0.5 ? rivals.at(-1)! : null;

  // Business partner: the owner on the other side of the most trades.
  const partnerCounts = new Map<string, { name: string; count: number }>();
  for (const t of trades) {
    for (const s of t.sides) {
      if (s.userId === userId) continue;
      // Prefer the current username — trade sides carry the name from that season.
      const e = partnerCounts.get(s.userId) ?? { name: ownerNames.get(s.userId) ?? s.name, count: 0 };
      e.count++;
      partnerCounts.set(s.userId, e);
    }
  }
  const partner = [...partnerCounts.values()].sort((a, b) => b.count - a.count)[0] ?? null;

  // Ring of honor: the five players who scored the most in this owner's
  // starting lineup, all time, on the roster today or long gone.
  const legends = franchiseScorers(seasons, userId).slice(0, 5);

  const played = me.wins + me.losses + me.ties > 0;
  const est = teamSeasons[0]?.season ?? current.season;
  const name = teamName(user, roster.roster_id);

  // Past identities: every distinct team name this owner has worn, oldest
  // first, minus the current name and the bare-username fallback.
  const formerNames: string[] = [];
  for (const s of [...seasons].sort((a, b) => a.season.localeCompare(b.season))) {
    const u = s.users.find((x) => x.user_id === userId);
    const r = s.rosters.find((x) => x.owner_id === userId);
    if (!u || !r) continue;
    const n = teamName(u, r.roster_id);
    if (n !== name && n !== user.display_name && !formerNames.includes(n)) formerNames.push(n);
  }

  // Picks owned across future seasons: own picks unless traded away, plus acquired.
  // Pick ownership is an owner-identity context, so via/to name the username.
  const nextSeasons = [1, 2, 3].map((i) => String(parseInt(current.season, 10) + i));
  const nameByRoster = new Map(standings.map((t) => [t.rosterId, t.ownerName || t.name]));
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
      <header className={`space-y-4 ${career.championships > 0 ? 'card-featured' : 'card'}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">{name}</h1>
            <p className="text-sm text-sage-400">
              {user.display_name !== name ? `${user.display_name} · ` : ''}
              EST. {est} · {career.seasons} season{career.seasons === 1 ? '' : 's'}
              {played ? ` · ${me.wins}-${me.losses}${me.ties ? `-${me.ties}` : ''} this season` : ''}
            </p>
            {formerNames.length > 0 && (
              <p className="text-xs text-sage-400">
                Formerly <span className="italic">{formerNames.join(' · ')}</span>
              </p>
            )}
          </div>
          <Shelf seasons={teamSeasons} bestFinish={career.bestFinish} />
        </div>
        <StatStrip
          c={career}
          trades={{
            total: trades.length,
            season: current.season,
            thisSeason: trades.filter((t) => t.season === current.season).length,
            href: `/trades?team=${userId}`,
          }}
        />
      </header>

      {teamSeasons.some((s) => !s.inProgress
        && ((s.finish != null && s.finish <= BANNER_FINISH_CAP) || s.divisionWinner)) && (
        <div className="flex flex-wrap gap-3">
          {teamSeasons.filter((s) => !s.inProgress).flatMap((s) => [
            ...(s.finish != null && s.finish <= BANNER_FINISH_CAP
              ? [<Banner key={`p${s.season}`} s={s} kind="placement" />] : []),
            ...(s.divisionWinner ? [<Banner key={`d${s.season}`} s={s} kind="division" />] : []),
          ])}
        </div>
      )}

      {(nemesis || victim || partner) && (
        // Three columns only when all three cards exist — a two-card row
        // otherwise fills the width instead of leaving a hole.
        <div className={`grid gap-4 sm:grid-cols-2 ${[nemesis, victim, partner].filter(Boolean).length === 3 ? 'lg:grid-cols-3' : ''}`}>
          {nemesis && (
            <div className="card card-tint-clay">
              <h2 className="section-title">Nemesis</h2>
              <div className="font-bold">{nemesis.name}</div>
              <p className="text-sm text-sage-400">
                {nemesis.w}-{nemesis.l}{nemesis.t ? `-${nemesis.t}` : ''} all-time — they own you
              </p>
            </div>
          )}
          {victim && (
            <div className="card card-tint-gold">
              <h2 className="section-title">Favorite victim</h2>
              <div className="font-bold">{victim.name}</div>
              <p className="text-sm text-sage-400">
                {victim.w}-{victim.l}{victim.t ? `-${victim.t}` : ''} all-time — you own them
              </p>
            </div>
          )}
          {partner && (
            <div className="card">
              <h2 className="section-title">Business partner</h2>
              <div className="font-bold">{partner.name}</div>
              <p className="text-sm text-sage-400">
                {partner.count} trade{partner.count === 1 ? '' : 's'} together
              </p>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-6 lg:col-span-2">
          <div className="card">
            <h2 className="section-title">Roster</h2>
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {groups.map(([label, ids]) => {
                // The active lineup wears the working accent; reserves recede.
                const starter = label === 'Starters';
                return (
                  <div key={label}>
                    <h3 className="mb-1 text-[0.7rem] uppercase tracking-[0.1em] text-sage-400">{label}</h3>
                    <table className="stat-table">
                      <tbody>
                        {(ids ?? []).map((id, i) => {
                          const p = playerInfo(id);
                          return (
                            <tr key={`${id}-${i}`}>
                              <td className={`w-10 ${starter ? 'font-semibold text-gold-400' : 'text-sage-400'}`}>{p.p}</td>
                              <td className={starter ? 'font-medium' : 'text-cream-300'}>{p.n}</td>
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
                );
              })}
            </div>
          </div>

          {trades.length > 0 && (
            <div>
              <h2 className="section-title">
                <Link href={`/trades?team=${userId}`} className="hover:text-gold-400 hover:underline">
                  Trade history ({trades.length})
                </Link>
              </h2>
              <div className="scroll-y-quiet grid gap-2 sm:grid-cols-2">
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
          )}
        </section>

        <section className="space-y-6">
          {legends.length > 0 && (
            <div className="card">
              <h2 className="section-title">Ring of honor</h2>
              <table className="stat-table">
                <tbody className="stagger-fade">
                  {legends.map((l, i) => {
                    const p = playerInfo(l.playerId);
                    return (
                      <tr key={l.playerId}>
                        <td className="w-8">
                          {i < 3
                            ? <span className={`medal medal-${i + 1}`}>{i + 1}</span>
                            : <span className="pl-1 text-sage-400">{i + 1}</span>}
                        </td>
                        <td>
                          {p.n}<span className="text-sage-400"> · {p.p}</span>
                          <div className="text-[0.65rem] text-sage-400">
                            {l.firstSeason === l.lastSeason ? l.firstSeason : `${l.firstSeason}–${l.lastSeason}`}
                          </div>
                        </td>
                        <td className="num">{l.points.toFixed(1)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="mt-2 text-[0.65rem] uppercase tracking-[0.1em] text-sage-400">
                Points scored in this owner&apos;s starting lineup
              </p>
            </div>
          )}
          {myPicks.length > 0 && (
            <div className="card">
              <div className="flex items-baseline justify-between">
                <h2 className="section-title">First-round picks</h2>
                <Link href={`/teams/${userId}/draft`} className="more-link">
                  All draft picks
                </Link>
              </div>
              {firstRounders.length === 0 ? (
                <p className="text-sm text-sage-400">None yet — every first traded away.</p>
              ) : (
                <table className="stat-table">
                  <tbody>
                    {firstRounders.map((r) => {
                      const p = playerInfo(r.playerId);
                      // Prefer the current username — records carry the name from that season.
                      const via = r.viaUserId
                        ? ownerNames.get(r.viaUserId) ?? r.viaUsername
                        : null;
                      return (
                        <tr key={`${r.season}-${r.overall}`}>
                          <td className="w-14">
                            <span className="bib">1.{String(r.pickInRound).padStart(2, '0')}</span>
                          </td>
                          <td>
                            <span className="font-medium">{p.n}</span>
                            <span className="text-sage-400"> · {p.p}</span>
                            <div className="text-[0.65rem] text-sage-400">
                              {r.season}{via ? ` · via ${via}` : ''}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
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
        </section>
      </div>
    </div>
  );
}
