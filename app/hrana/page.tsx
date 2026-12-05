import type { Metadata } from 'next';
import { Nav } from '@/lib/Nav';
import { HranaKlijent } from './HranaKlijent';

export const metadata: Metadata = { title: 'Hrana' };

export default function HranaStranica() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <Nav />

      <header className="mt-8">
        <h1 className="text-3xl font-semibold tracking-tight">Hrana</h1>
        <p className="mt-2 text-sm text-muted">
          Dan se učitava s ovog uređaja. Ako ostane prazan, za taj dan još nema zapisa.
        </p>
      </header>

      <HranaKlijent />
    </main>
  );
}
