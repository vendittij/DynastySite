import type { CSSProperties } from 'react';
import Link from 'next/link';
import { getAllSeasonInputs, getTrades } from '@/lib/data';
import { filterTrades, tradeLeaderboard } from '@/lib/trades';
import { ReorderGroup, ReorderItem, Position } from '@/app/Reorder';
import type { TradeSide } from '@/lib/trades';
import { playerInfo } from '@/lib/players';
import TeamSelect from '@/app/trades/TeamSelect';

// searchParams makes this route dynamic (rendered per request); page-level ISR does
// not apply here. The underlying Sleeper fetches still hit Next's data cache with
// their own revalidate windows, so per-request cost is compute, not network.
export const metadata = { title: 'Trades' };

export default async function Trades({
  searchParams,
}: {
  searchParams: Promise<{ season?: string; team?: string; player?: string }>;
}) {
  const { season, team, player } = await searchParams;
  const { state, current, chain, seasons } = await getAllSeasonInputs();
  const all = await getTrades(chain, state);
  const trades = filterTrades(all, { season, userId: team, playerId: player });

  const latest = seasons.at(-1)!;
  const owners = latest.users
    .map((u) => ({ userId: u.user_id, name: u.display_name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const years = chain.map((l) => l.season).reverse();
  // Leaderboard ignores the season/team/player filters on purpose: it answers
  // "who trades most" across the whole league.
  const board = tradeLeaderboard(all, owners, current.season);
  const maxTrades = Math.max(1, ...board.map((r) => r.allTime));

  const link = (params: { season?: string; team?: string; player?: string }) => {
    const q = new URLSearchParams();
    if (params.season) q.set('season', params.season);
    if (params.team) q.set('team', params.team);
    if (params.player) q.set('player', params.player);
    const s = q.toString();
    return s ? `/trades?${s}` : '/trades';
  };

  return (
    <div className="space-y-4">
      <h1 className="section-title">Trades ({trades.length})</h1>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs uppercase tracking-widest">
        <Link href={link({ team, player })} className={!season ? 'text-gold-400' : 'text-sage-400 hover:text-gold-400'}>
          All seasons
        </Link>
        {years.map((y) => (
          <Link key={y} href={link({ season: y, team, player })}
            className={season === y ? 'text-gold-400' : 'text-sage-400 hover:text-gold-400'}>
            {y}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs uppercase tracking-widest">
        <TeamSelect owners={owners} season={season} team={team} player={player} />
        {player && (
          <span>
            <span className="text-gold-400">Player: {playerInfo(player).n}</span>{' '}
            <Link href={link({ season, team })} className="text-sage-400 hover:text-gold-400">✕ clear</Link>
          </span>
        )}
        {(season || team || player) && (
          <Link href="/trades" className="text-sage-400 hover:text-gold-400">
            ✕ Reset filters
          </Link>
        )}
      </div>

      <div className="card card-tight">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <h2 className="section-title">Trade leaderboard</h2>
          <span className="text-[0.65rem] uppercase tracking-[0.1em] text-sage-400">
            All-time ({current.season})
          </span>
        </div>
        {/* Column dividers are each item's left border; the list is pulled left
            by one gutter so the first column's border falls outside the clip. */}
        <div className="overflow-hidden">
          <ReorderGroup storageKey="trades-leaderboard" as="ol" className="-ml-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {board.map((r, i) => (
              <ReorderItem key={r.userId} id={r.userId} as="li" className="border-l border-turf-700 px-3">
                <Link
                  href={link({ team: r.userId })}
                  className="group flex items-baseline gap-1.5 py-0.5 text-sm"
                >
                  <span className="w-4 text-right text-xs tabular-nums text-sage-400"><Position /></span>
                  <span className="min-w-0 flex-1 truncate font-bold group-hover:underline">{r.name}</span>
                  <span className="font-bold tabular-nums text-gold-400">{r.allTime}</span>
                  <span className="w-5 text-xs tabular-nums text-sage-400">({r.season})</span>
                </Link>
                <div className="meter" style={{ '--v': r.allTime / maxTrades, '--i': i } as CSSProperties} />
              </ReorderItem>
            ))}
          </ReorderGroup>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {trades.map((t) => (
          <div key={t.id} className="card text-sm">
            <div className="mb-1 text-xs text-sage-400">
              {t.season} · {t.offseason ? 'Offseason' : `week ${t.week}`} ·{' '}
              {new Date(t.date).toLocaleDateString('en-US', { timeZone: 'America/New_York' })}
            </div>
            {t.sides.map((s) => (
              <div key={s.rosterId} className="mb-1">
                <Link href={`/teams/${s.userId}`} className="font-bold text-gold-400 hover:underline">
                  {s.name}
                </Link>{' '}
                gets <SideAssets s={s} playerLink={(id) => link({ season, team, player: id })} />
              </div>
            ))}
          </div>
        ))}
        {trades.length === 0 && <p className="text-sm text-sage-400">No trades match those filters.</p>}
      </div>
    </div>
  );
}

function SideAssets({ s, playerLink }: {
  s: TradeSide;
  playerLink: (id: string) => string;
}) {
  const parts: React.ReactNode[] = [
    ...s.players.map((p) => (
      <Link key={p.id} href={playerLink(p.id)} className="hover:text-gold-400 hover:underline">
        {p.name} ({p.position})
      </Link>
    )),
    ...s.picks.map((p, i) => {
      // Once the draft happened, say who the pick became.
      const became = p.selectedId ? playerInfo(p.selectedId).n : null;
      return (
        <span key={`pk${i}`}>
          {p.originalRosterId === s.rosterId
            ? `${p.season} R${p.round} (own pick back${became ? `: ${became}` : ''})`
            : `${p.season} R${p.round} via ${p.originalName}${became ? ` (${became})` : ''}`}
        </span>
      );
    }),
    ...(s.faab ? [<span key="faab">${s.faab} FAAB</span>] : []),
  ];
  if (parts.length === 0) {
    return <>{s.faabSent ? `nothing (sent $${s.faabSent} FAAB)` : '—'}</>;
  }
  return (
    <>
      {parts.map((el, i) => (
        <span key={i}>
          {i > 0 && ', '}
          {el}
        </span>
      ))}
    </>
  );
}
