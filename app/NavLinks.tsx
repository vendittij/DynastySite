'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, useState } from 'react';
import { NAV, activeNavLabel, isActivePath, normalizePathname } from '@/lib/nav';

/** Label that dims while its link is navigating. Uses the pending state rather
 *  than a spinner so nothing shifts; it's only visible when the route wasn't
 *  prefetched (dynamic /trades, or a slow connection). */
function LinkLabel({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  return <span className={`transition-opacity duration-150 ${pending ? 'opacity-40' : ''}`}>{label}</span>;
}

export default function NavLinks() {
  // Normalized because the root route's server render reports "/index" — see lib/nav.
  const pathname = normalizePathname(usePathname());
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const isActive = (href: string) => isActivePath(pathname, href);
  const activeLabel = activeNavLabel(pathname);

  // Close the mobile menu on navigation. Derived during render rather than in an
  // effect so it lands before paint and doesn't trigger a cascading render.
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }

  return (
    <>
      {/* Desktop */}
      <div className="hidden md:flex flex-wrap gap-x-3.5 gap-y-1 text-xs uppercase tracking-[0.12em] text-sage-400">
        {NAV.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className={
              isActive(href)
                ? 'nav-link nav-link-active text-gold-400 underline underline-offset-8 decoration-brass-lo'
                : 'nav-link hover:text-gold-400'
            }
          >
            <LinkLabel label={label} />
          </Link>
        ))}
      </div>

      {/* Mobile */}
      <div
        ref={wrapRef}
        className="relative md:hidden"
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
        onBlur={(e) => {
          if (!wrapRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
        }}
      >
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-1 text-xs uppercase tracking-[0.12em] text-gold-400 focus-visible:outline-2 focus-visible:outline-gold-400 focus-visible:outline-offset-2"
        >
          {activeLabel}
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            className={`h-3 w-3 motion-safe:transition-transform motion-safe:duration-150 ${open ? 'rotate-180' : ''}`}
          >
            <path d="M5 7l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {open && (
          <div
            role="menu"
            className="menu-pop absolute left-0 z-50 mt-2 min-w-[11rem] rounded-[6px] border border-turf-600 bg-turf-800 p-2"
          >
            {NAV.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className={
                  isActive(href)
                    ? 'block px-3 py-2 text-xs uppercase tracking-[0.12em] text-gold-400'
                    : 'block px-3 py-2 text-xs uppercase tracking-[0.12em] text-sage-400 hover:text-gold-400'
                }
              >
                <LinkLabel label={label} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
