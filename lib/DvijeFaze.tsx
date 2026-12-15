'use client';

import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';

/**
 * Izvodjenje vjezbe: gore se pocetni i zavrsni polozaj izmjenjuju kao GIF, ispod
 * stoje obje slike. Tko je iskljucio pokret, vidi samo dvije slike.
 */
export function DvijeFaze({ naziv, slike }: { naziv: string; slike: string[] }) {
  const t = poruke(useJezik()).trening;
  return (
    <figure>
      <div className="dvije-faze relative aspect-4/3 w-full overflow-hidden rounded-md bg-white">
        <img src={slike[0]} alt={t.pocetni(naziv)} className="anim-a absolute inset-0 h-full w-full object-contain" />
        <img src={slike[1]} alt={t.zavrsni(naziv)} className="anim-b absolute inset-0 h-full w-full object-contain" />
      </div>
      <figcaption className="mt-2 grid grid-cols-2 gap-2 text-center text-[0.8125rem] text-muted motion-reduce:hidden">
        {[t.pocetak, t.kraj].map((faza, i) => (
          <span key={faza}>
            <img src={slike[i]} alt="" className="mb-1 aspect-4/3 w-full rounded-sm bg-white object-contain" />
            {faza}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
