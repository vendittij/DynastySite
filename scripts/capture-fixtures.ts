import { writeFileSync, mkdirSync } from 'node:fs';

const V1 = 'https://api.sleeper.app/v1';
const ANCHOR = '1334414791476801536'; // 2026 league
const DIR = 'tests/fixtures';

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json() as Promise<T>;
}

function save(name: string, data: unknown) {
  writeFileSync(`${DIR}/${name}.json`, JSON.stringify(data));
  console.log('saved', name);
}

async function main() {
  mkdirSync(DIR, { recursive: true });

  // Walk the chain newest -> oldest
  const leagues: any[] = [];
  let id: string | null = ANCHOR;
  while (id) {
    const lg: any = await get(`${V1}/league/${id}`);
    leagues.push(lg);
    id = lg.previous_league_id;
  }
  save('leagues', leagues);

  for (const lg of leagues) {
    const s = lg.season;
    save(`users_${s}`, await get(`${V1}/league/${lg.league_id}/users`));
    save(`rosters_${s}`, await get(`${V1}/league/${lg.league_id}/rosters`));
    save(`bracket_${s}`, await get(`${V1}/league/${lg.league_id}/winners_bracket`));

    const matchups: Record<number, unknown> = {};
    for (let w = 1; w <= 17; w++) {
      const m = await get<any[]>(`${V1}/league/${lg.league_id}/matchups/${w}`);
      // Mirror lib/data's MatchupCell trim, including sp (starter points).
      matchups[w] = m.map((c) => {
        const sp: Record<string, number> = {};
        (c.starters ?? []).forEach((id: string, i: number) => {
          if (id === '0') return;
          sp[id] = c.starters_points?.[i] ?? c.players_points?.[id] ?? 0;
        });
        return { roster_id: c.roster_id, matchup_id: c.matchup_id, points: c.points, sp };
      });
    }
    save(`matchups_${s}`, matchups);

    const trades: unknown[] = [];
    for (let w = 1; w <= 18; w++) {
      const tx = await get<any[]>(`${V1}/league/${lg.league_id}/transactions/${w}`);
      trades.push(...tx.filter((t) => t.type === 'trade' && t.status === 'complete'));
    }
    save(`trades_${s}`, trades);
  }

  save('traded_picks_2026', await get(`${V1}/league/${ANCHOR}/traded_picks`));
  const drafts = await get<any[]>(`${V1}/league/${ANCHOR}/drafts`);
  save('draft_2026', await get(`${V1}/draft/${drafts[0].draft_id}`));

  // Week-1 projections trimmed to rostered players
  const rosters = await get<any[]>(`${V1}/league/${ANCHOR}/rosters`);
  const rostered = new Set(rosters.flatMap((r) => r.players ?? []));
  const proj = await get<any[]>(
    `https://api.sleeper.app/projections/nfl/2026/1?season_type=regular` +
      `&position[]=QB&position[]=RB&position[]=WR&position[]=TE&position[]=DEF`,
  );
  save(
    'projections_2026_wk1',
    proj
      .filter((p) => rostered.has(p.player_id))
      .map(({ player_id, stats }) => ({ player_id, stats })),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
