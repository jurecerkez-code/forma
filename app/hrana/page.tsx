import type { Metadata } from 'next';
import { Nav } from '@/lib/Nav';
import { Zaglavlje } from '@/lib/ui';
import { HranaKlijent } from './HranaKlijent';

export const metadata: Metadata = { title: 'Hrana · Forma' };

export default function HranaStranica() {
  return (
    <main className="stranica">
      <Nav />

      <Zaglavlje naslov="Hrana" opis="Upiši što si jeo. Zapis ostaje na uređaju i ide na račun kad ima mreže." />

      <HranaKlijent />
    </main>
  );
}
