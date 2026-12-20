import type { Metadata } from 'next';
import { Manrope, Inter, Alexandria } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';

const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const alexandria = Alexandria({ subsets: ['arabic', 'latin'], variable: '--font-alexandria', display: 'swap' });

export const metadata: Metadata = {
  title: 'BookPilot — Bookings for service businesses',
  description: 'A bookable calendar, services, staff hours, customers, deposits and reports — with a public booking page your customers can use without an account.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${inter.variable} ${alexandria.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
