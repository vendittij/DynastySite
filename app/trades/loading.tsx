/** Shown while /trades renders on the server (it's dynamic, so every click
 *  waits for that render). Mirrors the page's layout so the swap doesn't jump:
 *  title, filter rows, the leaderboard card, then trade cards. */
export default function TradesLoading() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading trades">
      <h1 className="section-title">Trades</h1>

      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <div className="h-3 w-20 rounded bg-turf-700 motion-safe:animate-pulse" />
        <div className="h-3 w-12 rounded bg-turf-700 motion-safe:animate-pulse" />
        <div className="h-3 w-12 rounded bg-turf-700 motion-safe:animate-pulse" />
      </div>
      <div className="h-8 w-64 rounded bg-turf-700 motion-safe:animate-pulse" />

      <div className="card card-tight">
        <div className="mb-3 h-3 w-40 rounded bg-turf-700 motion-safe:animate-pulse" />
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-4 rounded bg-turf-700 motion-safe:animate-pulse" />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="card card-tight space-y-2">
            <div className="h-3 w-3/4 rounded bg-turf-700 motion-safe:animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-turf-700 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
