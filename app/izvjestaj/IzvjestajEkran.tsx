'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Nav } from '@/lib/Nav';
import { citaj, danas, obujam, zbrojiHranu, type Checkini, type Hrana, type Log } from '@/lib/store';
import { useSinkronizacija } from '@/lib/sync';
import { addDays, daysBetween, fromISO, monthRange, toISO, weekStart } from '@/src/domain/dates';
import { hrBroj, sastaviIzvjestaj, type Ciljevi, type UnosDana } from '@/src/domain/izvjestaj';

export type AktivnostRed = {
  datum: string;
  koraci: number | null;
  san_min: number | null;
  san_budan_min: number | null;
  azm_min: number | null;
  tezina_kg: number | string | null;
};

export type DnevnikRed = {
  datum: string;
  kcal: number | null;
  protein_g: number | null;
  ugljik_g: number | null;
  masti_g: number | null;
  volumen_kg: number | null;
  serija: number | null;
  tezina_kg: number | null;
};

export type UredajTrening = {
  datum: string;
  tip: string | null;
  trajanje_s: number | null;
  dist_m: number | null;
  kcal: number | null;
  zona_lako_s: number | null;
  zona_umereno_s: number | null;
  zona_jako_s: number | null;
  zona_vrh_s: number | null;
};

const MJESECI = [
  'Siječanj',
  'Veljača',
  'Ožujak',
  'Travanj',
  'Svibanj',
  'Lipanj',
  'Srpanj',
  'Kolovoz',
  'Rujan',
  'Listopad',
  'Studeni',
  'Prosinac',
];

const broj = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

const danUMjesecu = (iso: string) => `${fromISO(iso).getUTCDate()}. ${fromISO(iso).getUTCMonth() + 1}.`;

function naslovRazdoblja(vrsta: 'tjedan' | 'mjesec', od: string, do_: string) {
  if (vrsta === 'tjedan') return `Tjedan ${danUMjesecu(od)} do ${danUMjesecu(do_)}`;
  const d = fromISO(od);
  return `${MJESECI[d.getUTCMonth()]} ${d.getUTCFullYear()}.`;
}

export function IzvjestajEkran({
  ime,
  nepotpuno = false,
  ciljevi,
  dnevnik,
  aktivnost,
  treninzi,
  tjedan,
  mjesec,
}: {
  ime: string | null;
  nepotpuno?: boolean;
  ciljevi: Ciljevi | null;
  dnevnik: DnevnikRed[];
  aktivnost: AktivnostRed[];
  treninzi: UredajTrening[];
  tjedan: string;
  mjesec: string;
}) {
  const [vrsta, setVrsta] = useState<'tjedan' | 'mjesec'>('tjedan');
  const [pomak, setPomak] = useState(0);
  const [log, setLog] = useState<Log>({});
  const [hrana, setHrana] = useState<Hrana>({});
  const [checkini, setCheckini] = useState<Checkini>({});
  const [ucitano, setUcitano] = useState(false);

  const ucitaj = useCallback(() => {
    setLog(citaj<Log>('log'));
    setHrana(citaj<Hrana>('hrana'));
    setCheckini(citaj<Checkini>('checkin'));
    setUcitano(true);
  }, []);

  useEffect(ucitaj, [ucitaj]);
  useSinkronizacija(ucitaj);

  const unosi = useMemo<UnosDana[]>(() => {
    const poDanu = new Map<string, UnosDana>();

    const prazan = (datum: string): UnosDana => ({
      datum,
      kcal: null,
      protein_g: null,
      ugljik_g: null,
      masti_g: null,
      volumen_kg: null,
      serija: null,
      tezina_kg: null,
      koraci: null,
      san_min: null,
      san_budan_min: null,
      azm_min: null,
      kardio_broj: 0,
      kardio_min: 0,
      kardio_km: 0,
    });

    const uzmi = (datum: string) => {
      let red = poDanu.get(datum);
      if (!red) {
        red = prazan(datum);
        poDanu.set(datum, red);
      }
      return red;
    };

    // Baza prvo, pa lokalni zapis pregazi. Tako izvještaj ima podatke i na
    // uređaju koji nikad nije vidio te dane.
    for (const d of dnevnik) {
      const red = uzmi(d.datum);
      red.kcal = d.kcal;
      red.protein_g = d.protein_g;
      red.ugljik_g = d.ugljik_g;
      red.masti_g = d.masti_g;
      red.volumen_kg = d.volumen_kg;
      red.serija = d.serija;
      red.tezina_kg = d.tezina_kg;
    }

    for (const [datum, obroci] of Object.entries(hrana)) {
      if (!Array.isArray(obroci) || !obroci.length) continue;
      const z = zbrojiHranu(obroci);
      const red = uzmi(datum);
      red.kcal = Math.round(z.kcal);
      red.protein_g = Math.round(z.p);
      red.ugljik_g = Math.round(z.u);
      red.masti_g = Math.round(z.m);
    }

    for (const [datum, vjezbe] of Object.entries(log)) {
      if (!vjezbe || !Object.keys(vjezbe).length) continue;
      const o = obujam(log, datum);
      if (o.serija === 0) continue;
      const red = uzmi(datum);
      red.volumen_kg = o.kg;
      red.serija = o.serija;
    }

    for (const [datum, c] of Object.entries(checkini)) {
      const kg = broj(c?.kg);
      if (kg === null || kg <= 0) continue;
      uzmi(datum).tezina_kg = kg;
    }

    for (const a of aktivnost) {
      const red = uzmi(a.datum);
      red.koraci = broj(a.koraci);
      red.san_min = broj(a.san_min);
      red.san_budan_min = broj(a.san_budan_min);
      red.azm_min = broj(a.azm_min);
      const tezina = broj(a.tezina_kg);
      if (red.tezina_kg === null && tezina !== null && tezina > 0) red.tezina_kg = tezina;
    }

    for (const t of treninzi) {
      const red = uzmi(t.datum);
      red.kardio_broj += 1;
      red.kardio_min += (broj(t.trajanje_s) ?? 0) / 60;
      red.kardio_km += (broj(t.dist_m) ?? 0) / 1000;
    }

    return [...poDanu.values()].sort((a, b) => a.datum.localeCompare(b.datum));
  }, [log, hrana, checkini, aktivnost, treninzi, dnevnik]);

  const raspon = useMemo(() => {
    if (vrsta === 'tjedan') {
      const start = addDays(tjedan, pomak * 7);
      return { od: start, do: addDays(start, 6) };
    }
    const [g, m] = mjesec.split('-').map(Number);
    const iso = toISO(new Date(Date.UTC(g, m - 1 + pomak, 1)));
    const { start, end } = monthRange(iso);
    return { od: start, do: end };
  }, [vrsta, pomak, tjedan, mjesec]);

  const izvjestaj = useMemo(() => {
    if (!ciljevi) return null;
    const dana = daysBetween(raspon.od, raspon.do) + 1;
    const prijeOd = addDays(raspon.od, -dana);
    const prijeDo = addDays(raspon.od, -1);
    const prijeVolumen = unosi
      .filter((u) => u.datum >= prijeOd && u.datum <= prijeDo)
      .reduce((s, u) => s + (u.volumen_kg ?? 0), 0);
    return sastaviIzvjestaj(unosi, {
      od: raspon.od,
      do: raspon.do,
      ciljevi,
      prethodno: { volumen_kg: prijeVolumen || null, kcal_prosjek: null, tezina_kg: null },
    });
  }, [unosi, raspon, ciljevi]);

  const naslov = naslovRazdoblja(vrsta, raspon.od, raspon.do);
  const danasISO = danas();

  return (
    <main className="stranica">
      <div className="print:hidden">
        <Nav />
      </div>

      <header className="mt-8 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="naslov">{naslov}</h1>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div role="group" aria-label="Razdoblje" className="flex gap-1">
            {(['tjedan', 'mjesec'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={vrsta === v}
                onClick={() => {
                  setVrsta(v);
                  setPomak(0);
                }}
                className={
                  vrsta === v
                    ? 'min-h-11 rounded-sm bg-ink px-3 text-sm font-semibold text-paper'
                    : 'min-h-11 rounded-sm border border-edge px-3 text-sm'
                }
              >
                {v === 'tjedan' ? 'Tjedan' : 'Mjesec'}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setPomak(pomak - 1)} className="gumb-sporedni text-sm">
            Prethodni
          </button>
          <button type="button" onClick={() => setPomak(0)} disabled={pomak === 0} className="gumb-sporedni text-sm">
            Ovaj
          </button>
          <button type="button" onClick={() => setPomak(pomak + 1)} disabled={pomak >= 0} className="gumb-sporedni text-sm">
            Sljedeći
          </button>
          <button type="button" onClick={() => window.print()} className="gumb-sporedni text-sm">
            Spremi PDF
          </button>
        </div>
      </header>

      {nepotpuno ? (
        <p role="alert" className="mt-4 text-sm">
          Dio podataka s računa se nije učitao. Brojevi ispod su samo iz zapisa na ovom uređaju.
        </p>
      ) : null}

      <p className="mt-1 text-sm text-muted">
        {ime ? `${ime}, ` : ''}
        {izvjestaj ? `${izvjestaj.dana} dana u razdoblju` : ''}
        {danasISO
          ? `, ispis ${new Intl.DateTimeFormat('hr-HR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(
              fromISO(danasISO),
            )}`
          : ''}
      </p>

      {!ciljevi ? (
        <section className="mt-8 border-t border-line pt-6">
          <p className="text-lg">Izvještaj traži tvoje brojeve iz profila.</p>
          <p className="mt-2 max-w-prose text-sm text-muted">
            Spol, godine, visina, težina i režim daju ciljeve prema kojima se mjeri svaki tjedan.
          </p>
          <a href="/profil" className="mt-4 inline-block text-sm underline">
            Otvori Profil
          </a>
        </section>
      ) : !ucitano ? (
        <p className="mt-8 border-t border-line pt-6 text-sm text-muted">Učitavam zapis.</p>
      ) : (
        <>
          {izvjestaj && !izvjestaj.dovoljno && vrsta === 'mjesec' ? (
            <p className="mt-6 border-l-2 border-ink/30 pl-3 text-sm text-muted">
              Analiza treba 10 dana unosa hrane. U ovom razdoblju ih je {izvjestaj.dana - izvjestaj.fali_dana}, fali{' '}
              {izvjestaj.fali_dana}. Brojevi iznad stoje i bez analize.
            </p>
          ) : null}

          <section className="mt-8 border-t border-line">
            {izvjestaj?.blokovi.map((b) => (
              <div key={b.kljuc} className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 border-b border-line/70 py-3">
                <div>
                  <p className="text-sm font-medium">{b.naslov}</p>
                  <p className="mt-0.5 max-w-prose text-sm text-muted">{b.recenica}</p>
                </div>
                <div className="text-right">
                  <span className="text-xl font-semibold tracking-tight">{b.broj}</span>
                  <span className="ml-2 text-xs text-muted">{b.jedinica}</span>
                </div>
              </div>
            ))}
          </section>

          {izvjestaj?.analiza ? (
            <section className="mt-10 grid gap-8 border-t border-line pt-6 sm:grid-cols-3">
              {(
                [
                  ['Što se pomaklo', izvjestaj.analiza.pomaklo],
                  ['Što stoji', izvjestaj.analiza.stoji],
                  ['Sljedeće', izvjestaj.analiza.sljedece],
                ] as const
              ).map(([naslovSekcije, recenice]) => (
                <div key={naslovSekcije}>
                  <h2 className="text-sm font-medium">{naslovSekcije}</h2>
                  <ul className="mt-2 space-y-1.5 text-sm text-muted">
                    {recenice.map((r) => (
                      <li key={r} className="leading-snug">
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ) : null}

          <footer className="mt-10 border-t border-line pt-4 text-xs text-muted">
            Brojevi iz zapisa hrane, treninga i check-ina na ovom uređaju, plus Fitbit preko Google Healtha. Nijedan broj
            nije upisan rukom: hrana se zbraja iz obroka, obujam iz serija, a spremnost, san i kardio dolaze s uređaja.
            {izvjestaj && izvjestaj.dovoljno ? '' : ' Analiza se piše tek kad razdoblje ima 10 dana unosa hrane.'}
          </footer>
        </>
      )}
    </main>
  );
}
