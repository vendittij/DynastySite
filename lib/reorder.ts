/** Helpers for the client-only motion pieces (ReorderGroup, Sparkline readout).
 *  Kept free of React so they can be unit-tested. */

const PREFIX = 'dynasty:order:';

/** The order a viewer last saw, to animate from — or null when there's nothing
 *  to animate: first visit, same order, or a different set of items (a team
 *  that wasn't there before has no old position to slide from). */
export function priorOrder(current: readonly string[], stored: readonly string[] | null): string[] | null {
  if (!stored || stored.length !== current.length) return null;
  if (stored.every((id, i) => id === current[i])) return null;
  const want = new Set(current);
  const seen = new Set(stored);
  if (seen.size !== stored.length || !stored.every((id) => want.has(id))) return null;
  return [...stored];
}

/** localStorage can be missing or throw (private mode, blocked site data);
 *  the animation is a nicety, so every failure just means "nothing stored". */
export function readOrder(key: string): string[] | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) && parsed.every((x) => typeof x === 'string') ? parsed : null;
  } catch {
    return null;
  }
}

export function writeOrder(key: string, ids: readonly string[]): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(ids));
  } catch {
    // ignore — see readOrder
  }
}

/** Index of the evenly spaced point (n of them across [pad, pad + innerW])
 *  closest to x. */
export function nearestIndex(x: number, n: number, pad: number, innerW: number): number {
  if (n < 2) return 0;
  const i = Math.round(((x - pad) / innerW) * (n - 1));
  return Math.min(n - 1, Math.max(0, i));
}
