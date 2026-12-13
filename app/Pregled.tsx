'use client';

import type { ReactNode } from 'react';
import { Prsten, type Kategorija } from '@/lib/ui';
import { useT } from '@/lib/i18n/Jezik';

type Stavka = {
  naziv: string;
  kategorija: Kategorija;
  udio: number;
  /** Brojka u prstenu; null kad Fitbit nije poslao podatak. */
  broj: string | null;
  /** Kratko ispod naziva, npr. "od 100" ili "cilj 25 do 40 min". */
  ispod: string;
  oznaka: string;
};

/**
 * Tri prstena na vrhu Danas, kao u Bevelu: spremnost, san i opterecenje.
 * Brojke prve, a jedna recenica ispod kaze koliko jako danas.
 */
export function Pregled({ stavke, recenica }: { stavke: Stavka[]; recenica: ReactNode }) {
  const t = useT().danas;
  return (
    <section aria-labelledby="pregled-naslov" className="kartica">
      <h2 id="pregled-naslov" className="sr-only">
        {t.pregledDana}
      </h2>
      <ul className="grid grid-cols-3 gap-2">
        {stavke.map((s) => (
          <li key={s.naziv} className="flex min-w-0 flex-col items-center text-center">
            <Prsten udio={s.udio} oznaka={s.oznaka} kategorija={s.kategorija} velicina={92} debljina={9}>
              <span aria-hidden="true" className="broj text-[1.625rem] leading-none">
                {s.broj ?? t.nema}
              </span>
            </Prsten>
            <p aria-hidden="true" className="mt-2 text-[0.9375rem] font-semibold">
              {s.naziv}
            </p>
            <p aria-hidden="true" className="text-[0.8125rem] leading-snug text-muted">
              {s.ispod}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t border-line pt-3 text-[1.0625rem] leading-snug">{recenica}</p>
    </section>
  );
}
