import type { Metadata, Viewport } from 'next';
import { SwRegistar } from './SwRegistar';
import { Obavijesti } from '@/lib/Obavijesti';
import { JezikProvider } from '@/lib/i18n/Jezik';
import { jezik } from '@/lib/i18n/server';
import './globals.css';

export const metadata: Metadata = {
  title: 'Forma',
  description: 'Kalorije, makro i mikro nutrijenti, trening i progresija. Bez trenera i bez pretplate.',
  manifest: '/manifest.webmanifest',
  applicationName: 'Forma',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Forma' },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: '/ikone/192.png', sizes: '192x192', type: 'image/png' },
      { url: '/ikone/512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/ikone/apple-180.png', sizes: '180x180', type: 'image/png' }],
    shortcut: [{ url: '/ikone/192.png', sizes: '192x192', type: 'image/png' }],
  },
};

// Boja trake preglednika prati svijetli i tamni nacin, iste vrijednosti kao --color-paper.
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f2f2f7' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const j = await jezik();
  return (
    <html lang={j}>
      <body className="bg-paper text-ink min-h-dvh">
        <JezikProvider jezik={j}>
          {children}
          <Obavijesti />
        </JezikProvider>
        <SwRegistar />
      </body>
    </html>
  );
}
