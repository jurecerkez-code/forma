import type { Metadata } from 'next';
import { prijevod } from '@/lib/i18n/server';
import { Nav } from '@/lib/Nav';
import { Zaglavlje } from '@/lib/ui';
import { HranaKlijent } from './HranaKlijent';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await prijevod();
  return { title: t.hrana.naslovStranice };
}

export default async function HranaStranica() {
  const { t } = await prijevod();
  return (
    <main className="stranica">
      <Nav />

      <Zaglavlje naslov={t.hrana.naslov} opis={t.hrana.opis} />

      <HranaKlijent />
    </main>
  );
}
