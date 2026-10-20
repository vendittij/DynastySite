import { getAllSeasonInputs } from '@/lib/data';
import { allGames, careerStats } from '@/lib/history';
import { recordBook, streaks, seasonRecords } from '@/lib/records';
import type { GameResult } from '@/lib/history';
import { TrophyIcon } from '@/app/icons';

export const revalidate = 300; // effective floor anyway: inner fetches use REVAL.live (300s)
export const metadata = { title: 'Record Book' };

function RankCell({ i }: { i: number }) {
  return i < 3 ? (
    <td className="w-6">
      <span className={`medal medal-${i + 1}`}>{i + 1}</span>
    </td>
  ) : (
    <td className="w-6 text-sage-400">{i + 1}</td>
  );
}

function GameTable({ title, rows, value }: {
  title: string;
  rows: (GameResult & { margin?: number })[];
  value: (g: GameResult & { margin?: number }) => string;
}) {
  return (
    <div className="card">
      <h2 className="section-title">{title}</h2>
      <table className="stat-table">
        <tbody>
          {rows.map((g, i) => (
            <tr key={i}>
              <RankCell i={i} />
              <td>{g.name}</td>
              <td className="font-bold text-gold-400">{value(g)}</td>
              <td className="text-sage-400">
                vs {g.oppName} · {g.season} wk {g.week}{g.playoff ? ' (playoffs)' : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function Records() {
  const { seasons } = await getAllSeasonInputs();
  const games = allGames(seasons);
  const book = recordBook(games);
  const s = streaks(games);
  const sr = seasonRecords(seasons);
  const playoff = careerStats(seasons)
    .filter((c) => c.playoffApps > 0)
    .sort((a, b) => b.playoffWins - a.playoffWins || a.playoffLosses - b.playoffLosses);

  return (
    <div className="space-y-4">
      <h1 className="section-title">Record book</h1>
      <div className="stagger grid gap-4 md:grid-cols-2">
        <GameTable title="Highest single week" rows={book.highWeek} value={(g) => g.points.toFixed(2)} />
        <GameTable title="Lowest single week" rows={book.lowWeek} value={(g) => g.points.toFixed(2)} />
        <GameTable title="Biggest blowouts" rows={book.blowouts} value={(g) => `+${g.margin!.toFixed(2)}`} />
        <GameTable title="Closest wins" rows={book.closest} value={(g) => `+${g.margin!.toFixed(2)}`} />
        <GameTable title="Playoff high scores" rows={book.playoffHigh} value={(g) => g.points.toFixed(2)} />
        <div className="card">
          <h2 className="section-title">Longest streaks</h2>
          <table className="stat-table">
            <tbody>
              {s.win.slice(0, 3).map((x, i) => (
                <tr key={`w${i}`}>
                  <td>{x.name}</td>
                  <td className="font-bold text-gold-400">{x.length}W</td>
                  <td className="text-sage-400">{x.from.season} wk {x.from.week} → {x.to.season} wk {x.to.week}</td>
                </tr>
              ))}
              {s.loss.slice(0, 3).map((x, i) => (
                <tr key={`l${i}`}>
                  <td>{x.name}</td>
                  <td className="font-bold text-sage-400">{x.length}L</td>
                  <td className="text-sage-400">{x.from.season} wk {x.from.week} → {x.to.season} wk {x.to.week}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2 className="section-title">Best season records</h2>
          <table className="stat-table">
            <tbody>
              {sr.bestSeasons.map((t, i) => (
                <tr key={`b${i}`}>
                  <RankCell i={i} />
                  <td>{t.name}</td>
                  <td className="num font-bold text-gold-400">{t.wins}-{t.losses}{t.ties ? `-${t.ties}` : ''}</td>
                  <td className="num text-sage-400">{t.season}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2 className="section-title">Worst season records</h2>
          <table className="stat-table">
            <tbody>
              {sr.worstSeasons.map((t, i) => (
                <tr key={`ws${i}`}>
                  <RankCell i={i} />
                  <td>{t.name}</td>
                  <td className="num font-bold text-sage-400">{t.wins}-{t.losses}{t.ties ? `-${t.ties}` : ''}</td>
                  <td className="num text-sage-400">{t.season}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2 className="section-title">Most points in a season</h2>
          <table className="stat-table">
            <tbody>
              {sr.mostPoints.map((t, i) => (
                <tr key={`mp${i}`}>
                  <RankCell i={i} />
                  <td>{t.name}</td>
                  <td className="num font-bold text-gold-400">{t.pf.toFixed(1)}</td>
                  <td className="num text-sage-400">{t.season}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2 className="section-title">Playoff records (all-time)</h2>
          <table className="stat-table">
            <tbody>
              {playoff.map((c) => (
                <tr key={c.userId}>
                  <td>{c.name}</td>
                  <td className="font-bold text-gold-400">{c.playoffWins}-{c.playoffLosses}</td>
                  <td className="text-sage-400">
                    {c.playoffApps} apps · {c.championships}{' '}
                    <TrophyIcon className="inline-block align-[-0.125em] text-gold-400" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
