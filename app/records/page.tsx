import { getAllSeasonInputs } from '@/lib/data';
import { allGames } from '@/lib/history';
import { recordBook, streaks } from '@/lib/records';
import type { GameResult } from '@/lib/history';

export const revalidate = 3600;
export const metadata = { title: 'Records' };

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
              <td className="w-6 text-sage-400">{i + 1}</td>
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

  return (
    <div className="space-y-4">
      <h1 className="section-title">Record book</h1>
      <div className="grid gap-4 md:grid-cols-2">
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
      </div>
    </div>
  );
}
