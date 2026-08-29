import Link from 'next/link';
import { getAllSeasonInputs } from '@/lib/data';
import { seasonSummaries } from '@/lib/history';
import SeasonCard from '@/app/SeasonCard';

export const revalidate = 300;
export const metadata = { title: 'All Seasons' };

export default async function AllSeasons() {
  const { seasons } = await getAllSeasonInputs();
  const summaries = seasonSummaries(seasons);
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h1 className="section-title">Season by season — all years</h1>
        <Link href="/history" className="text-xs uppercase tracking-widest text-sage-400 hover:text-gold-400">
          ← Back to history
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {summaries.map((s) => (
          <SeasonCard key={s.season} summary={s} />
        ))}
      </div>
    </div>
  );
}
