import { revalidatePath } from 'next/cache';
import type { NextRequest } from 'next/server';

/**
 * Scheduled cache purge. An external cron (cron-job.org, every 5 min) hits this;
 * it renders NOTHING and returns immediately.
 *
 * Why purge instead of warming the pages: Vercel's ISR serves stale indefinitely
 * past `revalidate` — the first visitor after the window gets the old copy and the
 * fresh one lands for the request AFTER. With ~12 sporadic users that is nearly
 * every visit. `revalidatePath` DELETES the entry instead of marking it stale, so
 * the next visitor's request renders in the foreground and gets fresh HTML
 * (measured: `x-vercel-cache: REVALIDATED`, render stamp 3s old after 75s idle).
 *
 * Crucially the render happens at the VISITOR's request, not here — so cost scales
 * with real traffic rather than with the clock. Warming all 33 URLs every 5 min
 * would be 285k renders/month against a 4 CPU-hr Hobby budget; this is ~0.04.
 *
 * An ISR regeneration also forces blocking (not background) reads of the data
 * cache, so the Sleeper payloads behind these pages come back fresh too.
 */
export const dynamic = 'force-dynamic';

/**
 * Prerendered routes. /trades is omitted on purpose: searchParams make it dynamic,
 * so there is no route-cache entry to delete. It stays fresh only indirectly — `/`
 * is prerendered and reads the same three cached values (getAllSeasonInputs,
 * getDraftContext, getTrades), and regenerating it writes fresh ones into the
 * shared data cache. A visitor who lands on /trades first, before anyone has hit a
 * purged page, can still see stale data. Accepted deliberately; closing it would
 * mean tagging the data cache and expiring the tags from here.
 */
const PATHS = [
  '/',
  '/teams',
  '/records',
  '/draft',
  '/history',
  '/history/seasons',
  '/rules',
  '/punishments',
];

/** Dynamic families: purging the pattern covers every generated instance. */
const PATTERNS = ['/teams/[userId]', '/teams/[userId]/draft'];

export async function GET(req: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) {
    return Response.json({ error: 'REVALIDATE_SECRET not configured' }, { status: 500 });
  }
  if (req.nextUrl.searchParams.get('secret') !== secret) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }

  for (const path of PATHS) revalidatePath(path);
  for (const pattern of PATTERNS) revalidatePath(pattern, 'page');

  return Response.json({ purged: PATHS.length + PATTERNS.length });
}
