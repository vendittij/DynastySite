'use client';

import { useRouter } from 'next/navigation';

/** Team filter as a select — 12 owners as chips exceeded any scannable choice
 *  count; the select shows the active owner and collapses the rest. */
export default function TeamSelect({
  owners,
  season,
  team,
  player,
}: {
  owners: { userId: string; name: string }[];
  season?: string;
  team?: string;
  player?: string;
}) {
  const router = useRouter();
  const nav = (value: string) => {
    const q = new URLSearchParams();
    if (season) q.set('season', season);
    if (value) q.set('team', value);
    if (player) q.set('player', player);
    const s = q.toString();
    router.push(s ? `/trades?${s}` : '/trades');
  };
  return (
    <select
      value={team ?? ''}
      onChange={(e) => nav(e.target.value)}
      className="select"
      aria-label="Filter trades by team"
    >
      <option value="">All teams</option>
      {owners.map((o) => (
        <option key={o.userId} value={o.userId}>
          {o.name}
        </option>
      ))}
    </select>
  );
}
