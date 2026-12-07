import type { Metadata } from 'next';
import Link from 'next/link';
import { Dumbbell, HeartPulse, Utensils } from 'lucide-react';
import { IkonaPolje } from '@/lib/ui';
import { GoogleDugme } from './GoogleDugme';
import { GreskaIzHasha, GreskaPrijave } from './GreskaPrijave';

export const metadata: Metadata = { title: 'Prijava · Forma' };

const STO = [
  { ikona: Utensils, kategorija: 'hrana' as const, naslov: 'Hrana', opis: 'Skeniraš barkod ili nađeš namirnicu, vidiš kalorije, makro i vitamine.' },
  { ikona: Dumbbell, kategorija: 'trening' as const, naslov: 'Trening', opis: 'Program po danima, prijedlog težine i odmor između setova. Radi bez mreže.' },
  { ikona: HeartPulse, kategorija: 'srce' as const, naslov: 'Oporavak', opis: 'S Fitbitom spremnost iz sna, HRV-a i pulsa, plus kardio zone.' },
];

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ dalje?: string; greska?: string; obrisano?: string }>;
}) {
  const { dalje, greska, obrisano } = await searchParams;

  return (
    <main className="stranica max-w-md justify-between">
      <div className="pt-[8dvh]">
        <img src="/ikone/192.png" alt="" width={72} height={72} className="size-[4.5rem] rounded-[1.125rem]" />
        <h1 className="naslov mt-5">Forma</h1>
        <p className="mt-2 text-[1.0625rem] text-muted">Hrana, trening i oporavak na jednom mjestu. Tvoje podatke vidiš samo ti.</p>

        <ul className="mt-8 space-y-5">
          {STO.map((s) => (
            <li key={s.naslov} className="flex items-start gap-3.5">
              <IkonaPolje ikona={s.ikona} kategorija={s.kategorija} />
              <div>
                <p className="font-semibold">{s.naslov}</p>
                <p className="text-[0.9375rem] text-muted">{s.opis}</p>
              </div>
            </li>
          ))}
        </ul>

        {obrisano ? (
          <p role="status" className="kartica mt-6 text-[0.9375rem]">
            Račun i svi podaci su obrisani.
          </p>
        ) : null}
        {greska ? <GreskaPrijave poruka={greska} /> : null}
        <GreskaIzHasha />
      </div>

      <div className="pt-10">
        <GoogleDugme dalje={dalje ?? '/'} />
        <p className="mt-4 text-center text-[0.8125rem] text-muted">
          Od Googlea uzimamo samo ime i e-mail. Ništa se ne objavljuje i nitko drugi ne vidi tvoje podatke.{' '}
          <Link href="/privatnost" className="veza">
            Privatnost
          </Link>
        </p>
      </div>
    </main>
  );
}
