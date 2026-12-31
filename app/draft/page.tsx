import Link from 'next/link';
import { getDraftContext } from '@/lib/data';
import { boardModel, bucketLabel } from '@/lib/draft-board';
import DraftBoard from '@/app/draft/DraftBoard';
import { ReorderGroup, ReorderItem, Position } from '@/app/Reorder';

export const revalidate = 300; // effective floor anyway: inner fetches use REVAL.live (300s)
export const metadata = { title: 'Draft' };

export default async function Draft() {
  const ctx = await getDraftContext();
  const model = boardModel(ctx.board);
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
                    {p.pick <= 8 ? bucketLabel(p.wins) : 'playoff'}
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

      <section className="space-y-3">
        <h2 className="section-title">Full board</h2>
        <p className="text-xs text-sage-400">
          Cards wear the color of the team that holds the pick. Outlined cards were traded.
        </p>
        <DraftBoard model={model} />
      </section>

      <section>
        <h2 className="section-title">Picks by team</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {model.managers.map((m) => (
            <div key={m.rosterId} className="card">
              <h3 className="mb-2 flex items-baseline justify-between gap-2 text-sm font-medium">
                <span className="flex min-w-0 items-center gap-2">
                  <i className="inline-block h-2.5 w-2.5 flex-none rounded-full" style={{ background: model.colors[m.rosterId] }} />
                  {m.userId ? (
                    <Link href={`/teams/${m.userId}`} className="row-anchor truncate">{m.name}</Link>
                  ) : (
                    <span className="truncate">{m.name}</span>
                  )}
                </span>
                <span className="num text-sage-400">{m.count}</span>
              </h3>
              <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                {m.picks.map((p) => (
                  <li key={p.code} className="tabular-nums">
                    <span className={p.via ? 'font-medium text-gold-400' : ''}>{p.code}</span>
                    {p.via && <span className="text-xs text-sage-400"> via {p.via}</span>}
                  </li>
                ))}
              </ul>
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
