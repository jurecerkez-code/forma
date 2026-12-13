import type { Metadata } from 'next';
import Link from 'next/link';
import { Dumbbell, HeartPulse, Utensils } from 'lucide-react';
import { IkonaPolje } from '@/lib/ui';
import { GoogleDugme } from './GoogleDugme';
import { GreskaIzHasha, GreskaPrijave } from './GreskaPrijave';
import { IzborJezika } from '@/lib/IzborJezika';
import { prijevod } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await prijevod();
  return { title: t.prijava.naslovStranice };
}

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ dalje?: string; greska?: string; obrisano?: string }>;
}) {
  const { dalje, greska, obrisano } = await searchParams;
  const { t: sve } = await prijevod();
  const t = sve.prijava;
  const STO = [
    { ikona: Utensils, kategorija: 'hrana' as const, naslov: t.hranaNaslov, opis: t.hranaOpis },
    { ikona: Dumbbell, kategorija: 'trening' as const, naslov: t.treningNaslov, opis: t.treningOpis },
    { ikona: HeartPulse, kategorija: 'srce' as const, naslov: t.oporavakNaslov, opis: t.oporavakOpis },
  ];

  return (
    <main className="stranica max-w-md justify-between">
      <div className="pt-[6dvh]">
        <IzborJezika className="mb-8 max-w-[14rem]" />
        <img src="/ikone/192.png" alt="" width={72} height={72} className="size-[4.5rem] rounded-[1.125rem]" />
        <h1 className="naslov mt-5">Forma</h1>
        <p className="mt-2 text-[1.0625rem] text-muted">{t.uvod}</p>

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
            {t.obrisano}
          </p>
        ) : null}
        {greska ? <GreskaPrijave poruka={greska} /> : null}
        <GreskaIzHasha />
      </div>

      <div className="pt-10">
        <GoogleDugme dalje={dalje ?? '/'} />
        <p className="mt-4 text-center text-[0.8125rem] text-muted">
          {t.napomena}{' '}
          <Link href="/privatnost" className="veza">
            {t.privatnost}
          </Link>
        </p>
      </div>
    </main>
  );
}
