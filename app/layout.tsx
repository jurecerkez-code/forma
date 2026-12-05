import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const switzer = localFont({
  src: [
    { path: './fonts/switzer-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/switzer-600.woff2', weight: '600', style: 'normal' },
  ],
  variable: '--font-switzer',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Forma',
  description: 'Kalorije, makro i mikro nutrijenti, trening i progresija. Bez trenera i bez pretplate.',
};

export const viewport: Viewport = {
  themeColor: '#f7f5f0',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hr" className={switzer.className}>
      <body className="bg-paper text-ink min-h-dvh">{children}</body>
    </html>
  );
}
