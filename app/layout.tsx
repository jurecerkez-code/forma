import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { SwRegistar } from './SwRegistar';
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
  manifest: '/manifest.webmanifest',
  applicationName: 'Forma',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Forma' },
  icons: {
    icon: [
      { url: '/ikone/192.png', sizes: '192x192', type: 'image/png' },
      { url: '/ikone/512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/ikone/apple-180.png', sizes: '180x180', type: 'image/png' }],
    shortcut: [{ url: '/ikone/192.png', sizes: '192x192', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#f7f5f0',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hr" className={switzer.className}>
      <body className="bg-paper text-ink min-h-dvh">
        {children}
        <SwRegistar />
      </body>
    </html>
  );
}
