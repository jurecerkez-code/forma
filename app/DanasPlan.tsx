'use client';

import { useCallback, useEffect, useState } from 'react';
import { Dumbbell, PersonStanding, Utensils } from 'lucide-react';
import { citaj, danas as lokalniDan, obujam, zbrojiHranu, type Checkini, type Hrana, type Log } from '@/lib/store';
import { useSinkronizacija } from '@/lib/sync';
import { daysBetween, prikaziDatum } from '@/src/domain/dates';
import type { Targets } from '@/src/domain/tdee';
import { oblikSerija } from '@/src/domain/izvjestaj';
import { Brojka, GumbVeza, Kartica, Prsten, Traka } from '@/lib/ui';

const broj = new Intl.NumberFormat('hr-HR');

type Stanje = {
  dan: string;
  kcal: number;
  protein: number;
  serija: number;
  kg: number;
  zadnjiCheckin: { datum: string; kg?: string } | null;
};

function izracunaj(dan: string): Stanje {
  const hrana = citaj<Hrana>('hrana');
  const log = citaj<Log>('log');
  const checkini = citaj<Checkini>('checkin');
  const zbroj = zbrojiHranu(hrana[dan]);
  const ob = obujam(log, dan);
  const zadnji = Object.keys(checkini)
    .filter((d) => d <= dan)
    .sort()
    .pop();
  return {
    dan,
    kcal: Math.round(zbroj.kcal),
    protein: Math.round(zbroj.p),
    serija: ob.serija,
    kg: ob.kg,
    zadnjiCheckin: zadnji ? { datum: zadnji, kg: checkini[zadnji]?.kg } : null,
  };
}

/**
 * Sto danas treba napraviti, iz zapisa na uredjaju: hrana prema cilju, trening i
 * check-in. Radi bez mreze i bez Fitbita, pa je prva stvar koju novi korisnik vidi.
 */
export function DanasPlan({ ciljevi, danas }: { ciljevi: { trening: Targets; odmor: Targets }; danas: string }) {
  const [s, setS] = useState<Stanje | null>(null);

  const ucitaj = useCallback(() => setS(izracunaj(lokalniDan())), []);
  useEffect(() => ucitaj(), [ucitaj]);
  useSinkronizacija(ucitaj);

  const stanje = s ?? { dan: danas, kcal: 0, protein: 0, serija: 0, kg: 0, zadnjiCheckin: null };
  const trening = stanje.serija > 0;
  const cilj = trening ? ciljevi.trening : ciljevi.odmor;
  const ostalo = cilj.kcal - stanje.kcal;
  const danaOdCheckina = stanje.zadnjiCheckin ? daysBetween(stanje.zadnjiCheckin.datum, stanje.dan) : null;
  const udioKcal = cilj.kcal ? stanje.kcal / cilj.kcal : 0;

  return (
    <section aria-labelledby="plan-naslov">
      <h2 id="plan-naslov" className="sr-only">
        Plan za danas
      </h2>

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Kartica id="plan-hrana" naslov="Hrana" kategorija="hrana" ikona={Utensils} desno={`cilj za dan ${trening ? 'treninga' : 'odmora'}`}>
          <div className="flex items-center gap-4">
            <Prsten udio={udioKcal} oznaka="Kalorije prema cilju" kategorija="hrana" velicina={76} debljina={9}>
              <span aria-hidden="true" className="broj text-[0.9375rem]">
                {Math.round(Math.min(udioKcal, 9.99) * 100)}%
              </span>
            </Prsten>
            <div className="min-w-0">
              <Brojka vrijednost={broj.format(stanje.kcal)} jedinica={`od ${broj.format(cilj.kcal)} kcal`} />
              <p className="mt-1 text-[0.9375rem] text-muted">
                {ostalo >= 0 ? `Još ${broj.format(ostalo)} kcal` : `${broj.format(-ostalo)} kcal preko cilja`}
              </p>
            </div>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline justify-between text-[0.9375rem]">
              <span className="text-muted">Proteini</span>
              <span>
                <span className="broj font-semibold">{stanje.protein}</span>
                <span className="text-muted"> od {cilj.proteinG} g</span>
              </span>
            </div>
            <Traka className="mt-1.5" udio={stanje.protein / (cilj.proteinG || 1)} oznaka="Proteini prema cilju" kategorija="hrana" />
          </div>
          <GumbVeza href="/hrana" varijanta="sporedni" sirina="puna" className="mt-4">
            Upiši obrok
          </GumbVeza>
        </Kartica>

        <Kartica id="plan-trening" naslov="Trening" kategorija="trening" ikona={Dumbbell}>
          {trening ? (
            <>
              <Brojka vrijednost={stanje.serija} jedinica={`${oblikSerija(stanje.serija)}, ${broj.format(stanje.kg)} kg obujma`} />
              <p className="mt-1 text-[0.9375rem] text-muted">Odrađeno danas.</p>
              <GumbVeza href="/treniraj" varijanta="sporedni" sirina="puna" className="mt-4">
                Otvori trening
              </GumbVeza>
            </>
          ) : (
            <>
              <p className="text-[1.1875rem] font-semibold">Danas još nema treninga.</p>
              <p className="mt-1 text-[0.9375rem] text-muted">Ako ne treniraš, cilj je za dan odmora.</p>
              <GumbVeza href="/treniraj" sirina="puna" className="mt-4">
                Počni trening
              </GumbVeza>
            </>
          )}
        </Kartica>
      </div>

      {danaOdCheckina === null || danaOdCheckina >= 7 ? (
        <Kartica id="plan-checkin" naslov="Check-in" kategorija="tijelo" ikona={PersonStanding}>
          <p className="text-[0.9375rem]">
            {stanje.zadnjiCheckin
              ? `Zadnji check-in ${prikaziDatum(stanje.zadnjiCheckin.datum)}, prije ${danaOdCheckina} dana.`
              : 'Još nema check-ina. Težina i mjere jednom tjedno pokazuju napredak.'}
          </p>
          <GumbVeza href="/checkin" varijanta="tekst" className="-mb-2">
            Napravi check-in
          </GumbVeza>
        </Kartica>
      ) : null}
    </section>
  );
}
