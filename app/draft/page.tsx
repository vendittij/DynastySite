import Link from 'next/link';
import { getDraftContext } from '@/lib/data';
import { winBucket } from '@/lib/draft-order';
import { ReorderGroup, ReorderItem, Position } from '@/app/Reorder';

export const revalidate = 300; // effective floor anyway: inner fetches use REVAL.live (300s)
export const metadata = { title: 'Draft' };

export default async function Draft() {
  const ctx = await getDraftContext();
  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-2xl font-bold">
          {ctx.targetSeason} Rookie Draft
        </h1>
        <p className="text-sm text-sage-400">
          {ctx.provisional
            ? 'Provisional order until projections publish — based on last season’s standings.'
            : ctx.fullyLocked
              ? 'Final order.'
              : 'Projected live: actual results so far + Sleeper projections for remaining weeks.'}
        </p>
      </header>

      <section>
        <h2 className="section-title">First round order</h2>
        <div className="card overflow-x-auto">
          <table className="stat-table">
            <thead>
              <tr>
                <th>Pick</th><th>Team (original slot)</th><th>Owned by</th>
                <th className="num">Record</th><th>Win bucket</th><th className="num">maxPF</th><th></th>
              </tr>
            </thead>
            <ReorderGroup storageKey={`draft-${ctx.targetSeason}`} as="tbody">
              {ctx.order.map((p) => (
                <ReorderItem key={p.originalRosterId} id={String(p.originalRosterId)} as="tr" className="tr-link">
                  <td><span className="bib"><Position prefix="1." pad={2} /></span></td>
                  <td>
                    {p.originalName}
                    {p.originalOwner && p.originalOwner !== p.originalName && (
                      <div className="text-xs text-sage-400">{p.originalOwner}</div>
                    )}
                  </td>
                  <td className={p.ownerRosterId !== p.originalRosterId ? 'text-gold-400' : ''}>
                    <Link href={`/teams/${p.ownerUserId}`} className="row-anchor">
                      {p.ownerUser}
                    </Link>
                  </td>
                  <td className="num">{p.wins}-{p.losses}</td>
                  <td>
                    {p.pick <= 8
                      ? `${winBucket(p.wins) * 3}–${Math.min(winBucket(p.wins) * 3 + 2, 10)}`
                      : 'playoff'}
                  </td>
                  <td className="num">{p.maxPf.toFixed(1)}</td>
                  <td className="text-xs uppercase tracking-widest text-sage-400">
                    {p.locked ? 'locked' : 'proj'}
                  </td>
                </ReorderItem>
              ))}
            </ReorderGroup>
          </table>
        </div>
      </section>

      <section>
        <h2 className="section-title">Full board</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {ctx.board.map((round, ri) => (
            <div key={ri} className="card">
              <h3 className="section-title">Round {ri + 1}</h3>
              <table className="stat-table">
                <tbody>
                  {round.map((p) => (
                    <tr key={p.pick}>
                      <td className="w-12 text-sage-400">{ri + 1}.{String(p.pick).padStart(2, '0')}</td>
                      <td>
                        <span className={p.ownerRosterId !== p.originalRosterId ? 'font-medium text-gold-400' : ''}>
                          {p.ownerUser}
                        </span>
                        {p.ownerRosterId !== p.originalRosterId && (
                          <span className="text-sage-400"> via {p.originalOwner}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </section>

      <section className="card text-sm text-sage-400">
        <h2 className="section-title">How the order works</h2>
        <p>
          Picks 1–6 go to the six teams that miss the playoffs, ordered by win bucket
          (0–2, 3–5, 6–8, 9–10 — lower bucket picks first). Within a bucket, the team with
          the LOWER max points-for (best possible lineup) picks first. Picks 7–8 go to
          the two quarterfinal losers in that same order. Picks 9–12 go by playoff finish:
          4th, 3rd place, runner-up, then the champion picks last. Non-playoff teams
          always pick 1–6 ahead of the quarterfinal losers, even when their win buckets
          overlap.
        </p>
      </section>
    </div>
  );
}
