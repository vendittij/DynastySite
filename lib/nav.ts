export const NAV = [
  ['/', 'Home'],
  ['/teams', 'Teams'],
  ['/history', 'History'],
  ['/draft', 'Draft'],
  ['/trades', 'Trades'],
  ['/records', 'Record Book'],
  ['/rules', 'Rules'],
  ['/punishments', 'Punishments'],
] as const;

/**
 * Next names the root route's leaf segment "index" (its prerendered artifact is
 * index.html), so `usePathname()` returns "/index" during the server render on
 * Vercel while the browser reports "/". Unnormalized, nothing in NAV matched on
 * the prerendered home page: the label fell through to "Menu", no nav link was
 * marked active, and hydration hit a text mismatch (React #418) that made React
 * throw away the tree and re-render it. Every other route reports its real path.
 */
export function normalizePathname(pathname: string | null): string {
  if (!pathname) return '/';
  return pathname === '/index' ? '/' : pathname;
}

/** Is `href` the nav section the given pathname belongs to? */
export function isActivePath(pathname: string | null, href: string): boolean {
  const path = normalizePathname(pathname);
  return href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);
}

/** Label for the mobile menu button: the current section, else "Menu". */
export function activeNavLabel(pathname: string | null): string {
  return NAV.find(([href]) => isActivePath(pathname, href))?.[1] ?? 'Menu';
}
