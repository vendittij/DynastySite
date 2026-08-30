import type { Metadata } from 'next';
import Link from 'next/link';
import { Zilla_Slab, IBM_Plex_Sans } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import NavLinks from '@/app/NavLinks';
import Footer from '@/app/Footer';
import './globals.css';

const zilla = Zilla_Slab({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-zilla',
});
const plex = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex',
});

export const metadata: Metadata = {
  title: { default: 'Smalbany Dynasty', template: '%s · Smalbany Dynasty' },
  description: '12-team superflex dynasty league — history, draft order, trades, records',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${zilla.variable} ${plex.variable}`}>
      <body className="min-h-screen">
        <header className="masthead">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4">
            <Link href="/" className="flex items-center gap-3">
              <div className="crest">S</div>
              <span className="flex flex-col">
                <span className="brass-text font-display text-2xl font-bold uppercase tracking-[0.08em]">
                  Smalbany Dynasty
                </span>
                <span className="text-[10px] tracking-[0.22em] text-sage-400">
                  EST. 2022 · 12-TEAM SUPERFLEX
                </span>
              </span>
            </Link>
            <div className="md:ml-auto">
              <NavLinks />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        <Footer />
        {/* @vercel/analytics@2's client chunk fails to resolve under `next dev`
            (webpack "reading 'call'" TypeError that kills hydration site-wide);
            it's a no-op outside production anyway, so only mount it there. */}
        {process.env.NODE_ENV === 'production' && <Analytics />}
        <SpeedInsights />
      </body>
    </html>
  );
}
