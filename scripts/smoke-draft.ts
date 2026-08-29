import { getDraftContext, getCurrentLeague } from '../lib/data';

async function main() {
  const league = await getCurrentLeague();
  console.log('current league:', league.season, league.league_id);
  const ctx = await getDraftContext();
  console.log('target season:', ctx.targetSeason, '| provisional:', ctx.provisional, '| locked:', ctx.fullyLocked);
  for (const p of ctx.order) {
    console.log(
      `1.${String(p.pick).padStart(2, '0')} ${p.originalName}${p.ownerRosterId !== p.originalRosterId ? ` -> owned by ${p.ownerName}` : ''} (${p.wins}-${p.losses}, maxPF ${p.maxPf.toFixed(1)})`,
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
