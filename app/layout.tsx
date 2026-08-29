import type { Metadata } from 'next';
import Link from 'next/link';
import { SpeedInsights } from '@vercel/speed-insights/next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Dynasty', template: '%s · Dynasty' },
  description: '12-team superflex dynasty league — history, draft order, trades, records',
};

const NAV = [
  ['/', 'Home'],
  ['/teams', 'Teams'],
  ['/history', 'History'],
  ['/draft', 'Draft'],
  ['/trades', 'Trades'],
  ['/records', 'Records'],
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <header className="border-b-[3px] border-double border-cream-300">
          <nav className="mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-6 gap-y-1 px-4 py-4">
            <Link
              href="/"
              className="font-display text-2xl font-bold tracking-[0.2em] text-cream-100"
            >
              DYNASTY
            </Link>
            <div className="flex flex-wrap gap-x-4 text-sm uppercase tracking-widest text-sage-400">
              {NAV.map(([href, label]) => (
                <Link key={href} href={href} className="hover:text-gold-400">
                  {label}
                </Link>
              ))}
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 py-8 text-xs text-sage-400">
          Data from the Sleeper API · refreshed automatically
        </footer>
        <SpeedInsights />
      </body>
    </html>
  );
}
