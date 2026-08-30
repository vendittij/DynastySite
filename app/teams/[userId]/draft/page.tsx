import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getRosters, getUsers } from '@/lib/sleeper/client';
import { getAllSeasonInputs, getCurrentLeague, getDraftHistory } from '@/lib/data';
import { buildStandings, teamName } from '@/lib/standings';
import { playerInfo } from '@/lib/players';
import type { DraftedPickRecord } from '@/lib/draft-history';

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
  return { title: user ? `${teamName(user, roster?.roster_id ?? 0)} Draft Picks` : 'Teams' };
}

const pickNum = (r: DraftedPickRecord) =>
  `${r.round}.${String(r.pickInRound).padStart(2, '0')}`;

export default async function TeamDraftPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const { state, current, chain, seasons } = await getAllSeasonInputs();
  const [rosters, users, history] = await Promise.all([
    getRosters(current.league_id),
    getUsers(current.league_id),
    getDraftHistory(chain, state),
  ]);
  const roster = rosters.find((r) => r.owner_id === userId);
  const user = users.find((u) => u.user_id === userId);
  if (!roster || !user) notFound();

  const standings = buildStandings(rosters, users);
  const ownerNames = new Map(standings.map((t) => [t.userId, t.ownerName || t.name]));
  const name = teamName(user, roster.roster_id);
  // Prefer the current username — records carry the name from that season.
  const viaName = (r: DraftedPickRecord) =>
    r.viaUserId ? ownerNames.get(r.viaUserId) ?? r.viaUsername : null;

  // One exhibit per draft the LEAGUE held, newest first — a year this franchise
  // sat out entirely is lore worth mounting, not a gap to hide.
  const picks = history.filter((p) => p.userId === userId);
  // Only drafts held while this owner was in the league — no false lore for
  // years before a later-joining franchise existed.
  const memberSeasons = new Set(
    seasons.filter((s) => s.users.some((u) => u.user_id === userId)).map((s) => s.season),
  );
  const draftSeasons = [...new Set(history.map((p) => p.season))] // already newest first
    .filter((s) => memberSeasons.has(s));
  const bySeason = new Map<string, DraftedPickRecord[]>(draftSeasons.map((s) => [s, []]));
  for (const p of picks) bySeason.get(p.season)!.push(p);

  return (
    <div className="space-y-6">
      <header>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h1 className="font-display text-2xl font-bold">{name} — Draft picks</h1>
          <Link
            href={`/teams/${userId}`}
            className="text-xs uppercase tracking-widest text-sage-400 hover:text-gold-400"
          >
            ← Back to team
          </Link>
        </div>
        <p className="text-sm text-sage-400">
          {user.display_name !== name ? `${user.display_name} · ` : ''}
          every selection this franchise has made, newest first
        </p>
      </header>

      {[...bySeason.entries()].map(([season, rows]) => {
        const firsts = rows.filter((r) => r.round === 1);
        const depth = rows.filter((r) => r.round > 1);
        const startup = rows.some((r) => r.round > 4);
        return (
          <section key={season} className="card">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 className="font-display text-lg font-bold">{season}</h2>
              <span className="text-[0.65rem] uppercase tracking-[0.1em] text-sage-400">
                {rows.length === 0
                  ? 'Rookie draft'
                  : `${startup ? 'Startup draft' : 'Rookie draft'} · ${rows.length} pick${rows.length === 1 ? '' : 's'}`}
              </span>
            </div>

            {rows.length === 0 && (
              <p className="mt-2 text-sm text-sage-400">
                No selections — sat this one out entirely.
              </p>
            )}

            {firsts.length > 0 && (
              <table className="stat-table mt-2">
                <tbody>
                  {firsts.map((r) => {
                    const p = playerInfo(r.playerId);
                    const via = viaName(r);
                    return (
                      <tr key={r.overall}>
                        <td className="w-14"><span className="bib">{pickNum(r)}</span></td>
                        <td>
                          <span className="font-medium">{p.n}</span>
                          <span className="text-sage-400"> · {p.p}</span>
                          {via && (
                            <div className="text-[0.65rem] text-sage-400">via {via}</div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {firsts.length === 0 && rows.length > 0 && (
              <p className="mt-2 text-xs uppercase tracking-[0.1em] text-sage-400">
                No first-rounder — dealt away
              </p>
            )}

            {depth.length > 0 && (
              <div
                className={`mt-3 gap-x-8 border-t border-turf-700 pt-3 sm:columns-2 ${startup ? 'lg:columns-3' : ''}`}
              >
                {depth.map((r) => {
                  const p = playerInfo(r.playerId);
                  const via = viaName(r);
                  return (
                    <div key={r.overall} className="flex break-inside-avoid gap-2 py-0.5 text-sm">
                      <span className="w-10 shrink-0 tabular-nums text-sage-400">{pickNum(r)}</span>
                      <span className="text-cream-300">
                        {p.n}<span className="text-sage-400"> · {p.p}</span>
                        {via && (
                          <span className="text-sage-400"> · via {via}</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
