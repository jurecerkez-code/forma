'use client';

import { useCallback, useEffect, useState } from 'react';
import { citaj, danas as lokalniDan, obujam, zbrojiHranu, type Checkini, type Hrana, type Log } from '@/lib/store';
import { useSinkronizacija } from '@/lib/sync';
import { daysBetween, prikaziDatum } from '@/src/domain/dates';
import type { Targets } from '@/src/domain/tdee';
import { oblikSerija } from '@/src/domain/izvjestaj';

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

function Traka({ udio, oznaka }: { udio: number; oznaka: string }) {
  const posto = Math.round(Math.min(1, Math.max(0, udio)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={oznaka}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={posto}
      className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-line"
    >
      <div className="h-full bg-acc" style={{ width: `${posto}%` }} />
    </div>
  );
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

  return (
    <section aria-labelledby="plan-naslov" className="sekcija">
      <h2 id="plan-naslov" className="sr-only">
        Plan za danas
      </h2>

      <div className="grid gap-8 sm:grid-cols-2">
        <div>
          <p className="oznaka">Hrana, cilj za dan {trening ? 'treninga' : 'odmora'}</p>
          <p className="mt-1">
            <span className="text-3xl font-semibold tracking-tight">{broj.format(stanje.kcal)}</span>
            <span className="text-sm text-muted"> od {broj.format(cilj.kcal)} kcal</span>
          </p>
          <Traka udio={stanje.kcal / cilj.kcal} oznaka="Kalorije prema cilju" />
          <p className="mt-2 text-sm text-muted">
            {ostalo >= 0 ? `Još ${broj.format(ostalo)} kcal` : `${broj.format(-ostalo)} kcal preko cilja`}, proteini{' '}
            {stanje.protein} od {cilj.proteinG} g.
          </p>
          <a href="/hrana" className="gumb-sporedni mt-3">
            Upiši obrok
          </a>
        </div>

        <div>
          <p className="oznaka">Trening</p>
          {trening ? (
            <>
              <p className="mt-1">
                <span className="text-3xl font-semibold tracking-tight">{stanje.serija}</span>
                <span className="text-sm text-muted">
                  {' '}
                  {oblikSerija(stanje.serija)}, {broj.format(stanje.kg)} kg obujma
                </span>
              </p>
              <p className="mt-2 text-sm text-muted">Odrađeno danas.</p>
              <a href="/treniraj" className="gumb-sporedni mt-3">
                Otvori trening
              </a>
            </>
          ) : (
            <>
              <p className="mt-1 text-lg">Danas još nema treninga.</p>
              <p className="mt-2 text-sm text-muted">Ako ne treniraš, cilj je za dan odmora.</p>
              <a href="/treniraj" className="gumb-glavni mt-3">
                Počni trening
              </a>
            </>
          )}
        </div>
      </div>

      {danaOdCheckina === null || danaOdCheckina >= 7 ? (
        <p className="mt-6 flex flex-wrap items-center gap-x-3 text-sm">
          <span>
            {stanje.zadnjiCheckin
              ? `Zadnji check-in ${prikaziDatum(stanje.zadnjiCheckin.datum)}, prije ${danaOdCheckina} dana.`
              : 'Još nema check-ina. Težina i mjere jednom tjedno pokazuju napredak.'}
          </span>
          <a href="/checkin" className="veza">
            Napravi check-in
          </a>
        </p>
      ) : null}
    </section>
  );
}
