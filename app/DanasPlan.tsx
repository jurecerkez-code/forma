'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Dumbbell, FileChartColumn, GlassWater, ListChecks, Minus, PersonStanding, Plus, Utensils } from 'lucide-react';
import { citaj, danas as lokalniDan, obujam, pisi, zbrojiHranu, type Checkini, type Hrana, type Log } from '@/lib/store';
import { posalji } from '@/lib/sync';
import { VODA_KORAK_ML, ciljVodeMl, navikeDana, promijeniVodu, vodaMl, zbrojNavika } from '@/src/domain/navike';
import { useSinkronizacija } from '@/lib/sync';
import { daysBetween, mjesecZaIzvjestaj, prikaziDatum } from '@/src/domain/dates';
import type { Targets } from '@/src/domain/tdee';
import { oblikSerija } from '@/src/domain/izvjestaj';
import { Brojka, GumbVeza, Kartica, Prsten, Traka } from '@/lib/ui';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';
import { lokalizacija } from '@/src/domain/jezik';


type Stanje = {
  dan: string;
  kcal: number;
  protein: number;
  serija: number;
  kg: number;
  voda: number;
  zadnjiCheckin: { datum: string; kg?: string } | null;
  izvjestaj: 'ovaj' | 'prosli' | null;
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
  // Mjesečni izvještaj se nudi samo kad u tom mjesecu ima bar jedan trening.
  const m = mjesecZaIzvjestaj(dan);
  const imaTreninga = m !== null && Object.keys(log).some((d) => d >= m.od && d <= m.do && obujam(log, d).serija > 0);
  return {
    dan,
    kcal: Math.round(zbroj.kcal),
    protein: Math.round(zbroj.p),
    serija: ob.serija,
    kg: ob.kg,
    voda: vodaMl(hrana[dan]),
    zadnjiCheckin: zadnji ? { datum: zadnji, kg: checkini[zadnji]?.kg } : null,
    izvjestaj: imaTreninga ? m.mjesec : null,
  };
}

/**
 * Sto danas treba napraviti, iz zapisa na uredjaju: hrana prema cilju, trening i
 * check-in. Radi bez mreze i bez Fitbita, pa je prva stvar koju novi korisnik vidi.
 */
const SAN_NAVIKA_MIN = 7 * 60;

export function DanasPlan({
  ciljevi,
  danas,
  spol,
  koraci,
  sanMin,
  ciljKoraka,
}: {
  ciljevi: { trening: Targets; odmor: Targets };
  danas: string;
  spol?: 'male' | 'female' | null;
  /** S Fitbita za danas; null kad nema veze ili podatka. */
  koraci?: number | null;
  sanMin?: number | null;
  ciljKoraka: number;
}) {
  const j = useJezik();
  const t = poruke(j).plan;
  const broj = new Intl.NumberFormat(lokalizacija(j));
  const [s, setS] = useState<Stanje | null>(null);

  const ucitaj = useCallback(() => setS(izracunaj(lokalniDan())), []);
  useEffect(() => ucitaj(), [ucitaj]);
  useSinkronizacija(ucitaj);

  const stanje = s ?? { dan: danas, kcal: 0, protein: 0, serija: 0, kg: 0, voda: 0, zadnjiCheckin: null, izvjestaj: null };

  /** Voda ide u hranu tog dana kao jedan zapis, pa na racun istim putem kao obroci. */
  function vodaPlus(ml: number) {
    const hrana = citaj<Hrana>('hrana');
    const lista = promijeniVodu(hrana[stanje.dan], ml);
    pisi('hrana', { ...hrana, [stanje.dan]: lista });
    posalji('hrana', stanje.dan, lista);
    ucitaj();
  }
  const trening = stanje.serija > 0;
  const cilj = trening ? ciljevi.trening : ciljevi.odmor;
  const ostalo = cilj.kcal - stanje.kcal;
  const danaOdCheckina = stanje.zadnjiCheckin ? daysBetween(stanje.zadnjiCheckin.datum, stanje.dan) : null;
  const udioKcal = cilj.kcal ? stanje.kcal / cilj.kcal : 0;
  const ciljVode = ciljVodeMl(spol);
  const navike = navikeDana({
    vodaMl: stanje.voda,
    ciljVodeMl: ciljVode,
    proteinG: stanje.protein,
    ciljProteinaG: cilj.proteinG,
    koraci: koraci ?? null,
    ciljKoraka,
    sanMin: sanMin ?? null,
    ciljSnaMin: SAN_NAVIKA_MIN,
  }, j);
  const zbroj = zbrojNavika(navike);

  return (
    <section aria-labelledby="plan-naslov">
      <h2 id="plan-naslov" className="sr-only">
        {t.planZaDanas}
      </h2>

      {stanje.izvjestaj ? (
        <Kartica id="plan-izvjestaj" naslov={t.mjesecniIzvjestaj} kategorija="trening" ikona={FileChartColumn}>
          <p className="text-[0.9375rem]">{t.mjesecniOpis}</p>
          <GumbVeza href={`/izvjestaj?mjesec=${stanje.izvjestaj}`} varijanta="tekst" className="-mb-2">
            {t.otvoriIzvjestaj}
          </GumbVeza>
        </Kartica>
      ) : null}

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Kartica id="plan-hrana" naslov={t.hrana} kategorija="hrana" ikona={Utensils} desno={t.ciljZaDan(trening)}>
          <div className="flex items-center gap-4">
            <Prsten udio={udioKcal} oznaka={t.kalorijePremaCilju} kategorija="hrana" velicina={76} debljina={9}>
              <span aria-hidden="true" className="broj text-[0.9375rem]">
                {Math.round(Math.min(udioKcal, 9.99) * 100)}%
              </span>
            </Prsten>
            <div className="min-w-0">
              <Brojka vrijednost={broj.format(stanje.kcal)} jedinica={t.odKcal(broj.format(cilj.kcal))} />
              <p className="mt-1 text-[0.9375rem] text-muted">
                {ostalo >= 0 ? t.jos(broj.format(ostalo)) : t.preko(broj.format(-ostalo))}
              </p>
            </div>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline justify-between text-[0.9375rem]">
              <span className="text-muted">{t.proteini}</span>
              <span>
                <span className="broj font-semibold">{stanje.protein}</span>
                <span className="text-muted"> {t.od} {cilj.proteinG} g</span>
              </span>
            </div>
            <Traka className="mt-1.5" udio={stanje.protein / (cilj.proteinG || 1)} oznaka={t.proteiniPremaCilju} kategorija="hrana" />
          </div>
          <GumbVeza href="/hrana#dodaj" varijanta="sporedni" sirina="puna" className="mt-4">
            {t.upisiObrok}
          </GumbVeza>
        </Kartica>

        <Kartica id="plan-trening" naslov={t.trening} kategorija="trening" ikona={Dumbbell}>
          {trening ? (
            <>
              <Brojka vrijednost={stanje.serija} jedinica={j === 'en' ? t.serijaObujam(stanje.serija, '', broj.format(stanje.kg)) : `${oblikSerija(stanje.serija)}, ${broj.format(stanje.kg)} kg obujma`} />
              <p className="mt-1 text-[0.9375rem] text-muted">{t.odradeno}</p>
              <GumbVeza href="/treniraj" varijanta="sporedni" sirina="puna" className="mt-4">
                {t.otvoriTrening}
              </GumbVeza>
            </>
          ) : (
            <>
              <p className="text-[1.1875rem] font-semibold">{t.nemaTreninga}</p>
              <p className="mt-1 text-[0.9375rem] text-muted">{t.akoNe}</p>
              <GumbVeza href="/treniraj" sirina="puna" className="mt-4">
                {t.pocniTrening}
              </GumbVeza>
            </>
          )}
        </Kartica>
      </div>

      <Kartica
        id="plan-navike"
        naslov={t.navike}
        kategorija="radnja"
        ikona={ListChecks}
        desno={zbroj.od ? t.odN(zbroj.ispunjeno, zbroj.od) : undefined}
      >
        <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {navike.map((n) => (
            <li key={n.kljuc} className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={
                  n.ispunjeno
                    ? 'grid size-7 shrink-0 place-items-center rounded-full bg-hrana-tekst text-white'
                    : 'grid size-7 shrink-0 place-items-center rounded-full border-2 border-edge'
                }
              >
                {n.ispunjeno ? <Check className="size-4" strokeWidth={3} /> : null}
              </span>
              <span className="min-w-0">
                <span className="block font-medium">
                  {n.naziv}
                  <span className="sr-only">{n.ispunjeno === null ? t.nemaPodatka : n.ispunjeno ? t.ispunjeno : t.nijeJos}</span>
                </span>
                <span className="block text-[0.8125rem] text-muted">{n.opis}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center gap-3 border-t border-line pt-3">
          <GlassWater aria-hidden="true" className="size-5 shrink-0 text-acc" strokeWidth={2.2} />
          <p className="min-w-0 flex-1 text-[0.9375rem]">{t.casaVode}</p>
          <button
            type="button"
            onClick={() => vodaPlus(-VODA_KORAK_ML)}
            disabled={stanje.voda <= 0}
            className="grid size-11 place-items-center rounded-full bg-fill text-acc disabled:text-edge"
            aria-label={t.makniVodu(VODA_KORAK_ML)}
          >
            <Minus aria-hidden="true" className="size-5" strokeWidth={2.4} />
          </button>
          <button
            type="button"
            onClick={() => vodaPlus(VODA_KORAK_ML)}
            className="gumb-glavni h-11 gap-1.5 px-4"
            aria-label={t.dodajVodu(VODA_KORAK_ML)}
          >
            <Plus aria-hidden="true" className="size-5" strokeWidth={2.4} />
            {VODA_KORAK_ML} ml
          </button>
        </div>
      </Kartica>

      {danaOdCheckina === null || danaOdCheckina >= 7 ? (
        <Kartica id="plan-checkin" naslov={t.checkin} kategorija="tijelo" ikona={PersonStanding}>
          <p className="text-[0.9375rem]">
            {stanje.zadnjiCheckin
              ? t.zadnjiCheckin(prikaziDatum(stanje.zadnjiCheckin.datum), danaOdCheckina ?? 0)
              : t.nemaCheckina}
          </p>
          <GumbVeza href="/checkin" varijanta="tekst" className="-mb-2">
            {t.napraviCheckin}
          </GumbVeza>
        </Kartica>
      ) : null}
    </section>
  );
}
