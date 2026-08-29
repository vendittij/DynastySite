import Link from 'next/link';
import { getAllSeasonInputs, getSeasonTrades } from '@/lib/data';
import { normalizeTrades, filterTrades, sideSummary } from '@/lib/trades';
import { teamName } from '@/lib/standings';

// searchParams makes this route dynamic (rendered per request); page-level ISR does
// not apply here. The underlying Sleeper fetches still hit Next's data cache with
// their own revalidate windows, so per-request cost is compute, not network.
export const metadata = { title: 'Trades' };

export default async function Trades({
  searchParams,
}: {
  searchParams: Promise<{ season?: string; team?: string }>;
}) {
  const { season, team } = await searchParams;
  const { state, chain, seasons } = await getAllSeasonInputs();
  const all = normalizeTrades(await getSeasonTrades(chain, state));
  const trades = filterTrades(all, { season, userId: team });

  const latest = seasons.at(-1)!;
  const owners = latest.users
    .map((u) => ({
      userId: u.user_id,
      name: teamName(u, latest.rosters.find((r) => r.owner_id === u.user_id)?.roster_id ?? 0),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const years = chain.map((l) => l.season).reverse();

  const link = (params: { season?: string; team?: string }) => {
    const q = new URLSearchParams();
    if (params.season) q.set('season', params.season);
    if (params.team) q.set('team', params.team);
    const s = q.toString();
    return s ? `/trades?${s}` : '/trades';
  };

  return (
    <div className="space-y-4">
      <h1 className="section-title">Trades ({trades.length})</h1>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs uppercase tracking-widest">
        <Link href={link({ team })} className={!season ? 'text-gold-400' : 'text-sage-400 hover:text-gold-400'}>
          All seasons
        </Link>
        {years.map((y) => (
          <Link key={y} href={link({ season: y, team })}
            className={season === y ? 'text-gold-400' : 'text-sage-400 hover:text-gold-400'}>
            {y}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs uppercase tracking-widest">
        <Link href={link({ season })} className={!team ? 'text-gold-400' : 'text-sage-400 hover:text-gold-400'}>
          All teams
        </Link>
        {owners.map((o) => (
          <Link key={o.userId} href={link({ season, team: o.userId })}
            className={team === o.userId ? 'text-gold-400' : 'text-sage-400 hover:text-gold-400'}>
            {o.name}
          </Link>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {trades.map((t) => (
          <div key={t.id} className="card text-sm">
            <div className="mb-1 text-xs text-sage-400">
              {t.season} · week {t.week} ·{' '}
              {new Date(t.date).toLocaleDateString('en-US', { timeZone: 'America/New_York' })}
            </div>
            {t.sides.map((s) => (
              <div key={s.rosterId} className="mb-1">
                <Link href={`/teams/${s.userId}`} className="font-bold text-gold-400 hover:underline">
                  {s.name}
                </Link>{' '}
                gets {sideSummary(s)}
              </div>
            ))}
          </div>
        ))}
        {trades.length === 0 && <p className="text-sm text-sage-400">No trades match those filters.</p>}
      </div>
    </div>
  );
}
