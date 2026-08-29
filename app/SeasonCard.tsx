import type { SeasonSummary } from '@/lib/history';
import { TrophyIcon } from '@/app/icons';

/** One season's final standings card, shared by /history and /history/seasons. */
export default function SeasonCard({ summary }: { summary: SeasonSummary }) {
  const champ = summary.standings.find((t) => t.userId === summary.championUserId);
  return (
    <div className="card">
      <h3 className="font-display mb-1 font-bold">
        {summary.season}{' '}
        {champ ? (
          <span className="text-gold-400"><TrophyIcon className="inline-block align-[-0.125em]" /> {champ.name}</span>
        ) : (
          <span className="text-sage-400">(in progress)</span>
        )}
      </h3>
      <table className="stat-table">
        <tbody>
          {summary.standings.map((t, i) => (
            <tr key={t.rosterId}>
              <td className="w-6 text-sage-400">{i + 1}</td>
              <td>{t.name}</td>
              <td className="num">{t.wins}-{t.losses}{t.ties ? `-${t.ties}` : ''}</td>
              <td className="num">{t.pf.toFixed(1)}</td>
              <td className="text-sage-400">
                {summary.finishes[t.rosterId]
                  ? `#${summary.finishes[t.rosterId]} finish`
                  : summary.championUserId == null ? 'TBD' : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
