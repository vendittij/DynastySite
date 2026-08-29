import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Dynasty',
  description: '12-team superflex dynasty league — history, draft order, trades, records',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
