import Link from 'next/link';
import { getAllSeasonInputs } from '@/lib/data';
import { careerStats, seasonSummaries, headToHead } from '@/lib/history';
import SeasonCard from '@/app/SeasonCard';

export const revalidate = 300; // effective floor anyway: inner fetches use REVAL.live (300s)
export const metadata = { title: 'History' };

export default async function History() {
  const { seasons } = await getAllSeasonInputs();
  const career = careerStats(seasons);
  const summaries = seasonSummaries(seasons);
  const h2h = headToHead(seasons);
  const owners = career.map((c) => ({ userId: c.userId, name: c.name }));

  return (
    <div className="space-y-8">
      <section>
        <h1 className="section-title">All-time standings</h1>
        <div className="card overflow-x-auto">
          <table className="stat-table">
            <thead>
              <tr>
                <th>Owner</th><th className="num">W-L-T</th><th className="num">Win %</th><th className="num">PF</th><th className="num">PA</th>
                <th className="num">Playoffs</th><th>Titles</th><th>2nd</th><th>Best</th><th>High week</th>
              </tr>
            </thead>
            <tbody>
              {career.map((c) => (
                <tr key={c.userId}>
                  <td>
                    <Link href={`/teams/${c.userId}`} className="hover:text-gold-400">{c.name}</Link>
                    {c.ownerName && c.ownerName !== c.name && (
                      <div className="text-xs text-sage-400">{c.ownerName}</div>
                    )}
                  </td>
                  <td className="num">{c.wins}-{c.losses}-{c.ties}</td>
                  <td className="num">{c.winPct}%</td>
                  <td className="num">{c.pf.toFixed(1)}</td>
                  <td className="num">{c.pa.toFixed(1)}</td>
                  <td className="num">{c.playoffApps}</td>
                  <td>{c.championships ? '🏆'.repeat(c.championships) : '—'}</td>
                  <td>{c.runnerUps || '—'}</td>
                  <td>{c.bestFinish ?? '—'}</td>
                  <td>{c.highWeek.points.toFixed(1)} <span className="text-sage-400">({c.highWeek.season})</span></td>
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
            <Link href="/history/seasons" className="text-xs uppercase tracking-widest text-sage-400 hover:text-gold-400">
              View all seasons →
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
                  <th key={o.userId} className="max-w-16 truncate" title={o.name}>{o.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {owners.map((row) => (
                <tr key={row.userId}>
                  <td className="font-bold">{row.name}</td>
                  {owners.map((col) => {
                    if (row.userId === col.userId) return <td key={col.userId} className="text-turf-600">—</td>;
                    const cell = h2h[row.userId]?.[col.userId] ?? { w: 0, l: 0, t: 0 };
                    const cls = cell.w > cell.l ? 'text-gold-400' : cell.w < cell.l ? 'text-sage-400' : '';
                    return <td key={col.userId} className={cls}>{cell.w}-{cell.l}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
