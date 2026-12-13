import type { Metadata } from 'next';
import { prijevod } from '@/lib/i18n/server';
import { Nav } from '@/lib/Nav';
import { Zaglavlje } from '@/lib/ui';
import { JelaKlijent } from './JelaKlijent';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await prijevod()).t.jela.naslovStranice };
}

export default async function JelaStranica() {
  const { t } = await prijevod();
  return (
    <main className="stranica">
      <Nav />
      <Zaglavlje naslov={t.jela.naslov} opis={t.jela.opis} />
      <JelaKlijent />
    </main>
  );
}
