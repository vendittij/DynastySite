import { writeFileSync, mkdirSync } from 'node:fs';

const KEEP = new Set(['QB', 'RB', 'WR', 'TE', 'K', 'DEF']);

async function main() {
  const res = await fetch('https://api.sleeper.app/v1/players/nfl');
  if (!res.ok) throw new Error(`players fetch failed: ${res.status}`);
  const all = (await res.json()) as Record<string, any>;

  const trimmed: Record<string, { n: string; p: string; t: string | null }> = {};
  for (const [id, pl] of Object.entries(all)) {
    if (!KEEP.has(pl.position)) continue;
    trimmed[id] = {
      n: pl.full_name ?? `${pl.first_name ?? id} ${pl.last_name ?? ''}`.trim(),
      p: pl.position,
      t: pl.team ?? null,
    };
  }
  mkdirSync('data', { recursive: true });
  writeFileSync('data/players.json', JSON.stringify(trimmed));
  console.log(`wrote ${Object.keys(trimmed).length} players`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
