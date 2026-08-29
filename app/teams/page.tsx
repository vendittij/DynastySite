import Link from 'next/link';
import { getRosters, getUsers } from '@/lib/sleeper/client';
import { getCurrentLeague } from '@/lib/data';
import { buildStandings } from '@/lib/standings';

export const revalidate = 300;
export const metadata = { title: 'Teams' };

export default async function Teams() {
  const league = await getCurrentLeague();
  const [rosters, users] = await Promise.all([
    getRosters(league.league_id),
    getUsers(league.league_id),
  ]);
  const standings = buildStandings(rosters, users);
  return (
    <div>
      <h1 className="section-title">Teams</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {standings.map((t) => (
          <Link key={t.userId} href={`/teams/${t.userId}`} className="card hover:border-gold-400">
            <div className="font-bold">{t.name}</div>
            {t.ownerName && t.ownerName !== t.name && (
              <div className="text-xs text-sage-400">@{t.ownerName}</div>
            )}
            <div className="text-sm text-sage-400">
              {t.wins}-{t.losses}{t.ties ? `-${t.ties}` : ''} · {t.pf.toFixed(1)} PF · Div {t.division}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
