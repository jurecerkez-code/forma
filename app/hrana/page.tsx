import type { Metadata } from 'next';
import { prijevod } from '@/lib/i18n/server';
import { Nav } from '@/lib/Nav';
import { Zaglavlje } from '@/lib/ui';
import { HranaKlijent } from './HranaKlijent';
import { currentUser } from '@/lib/supabase/server';
import { aiDostupan } from '@/lib/ai';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await prijevod();
  return { title: t.hrana.naslovStranice };
}

export default async function HranaStranica() {
  const { t } = await prijevod();
  const korisnik = await currentUser();
  return (
    <main className="stranica">
      <Nav />

      <Zaglavlje naslov={t.hrana.naslov} opis={t.hrana.opis} />

      <HranaKlijent ai={aiDostupan(korisnik?.email)} />
    </main>
  );
}
