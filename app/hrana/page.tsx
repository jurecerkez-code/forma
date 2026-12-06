import type { Metadata } from 'next';
import { Nav } from '@/lib/Nav';
import { HranaKlijent } from './HranaKlijent';

export const metadata: Metadata = { title: 'Hrana · Forma' };

export default function HranaStranica() {
  return (
    <main className="stranica">
      <Nav />

      <header className="mt-8">
        <h1 className="naslov">Hrana</h1>
        <p className="mt-2 text-sm text-muted">Upiši što si jeo. Zapis ostaje na uređaju i ide na račun kad ima mreže.</p>
      </header>

      <HranaKlijent />
    </main>
  );
}
