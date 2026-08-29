'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  ['/', 'Home'],
  ['/teams', 'Teams'],
  ['/history', 'History'],
  ['/draft', 'Draft'],
  ['/trades', 'Trades'],
  ['/records', 'Record Book'],
  ['/rules', 'Rules'],
  ['/punishments', 'Punishments'],
] as const;

export default function NavLinks() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs uppercase tracking-[0.12em] text-sage-400">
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
          {label}
        </Link>
      ))}
    </div>
  );
}
