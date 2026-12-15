'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Nav } from '@/lib/Nav';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  Hourglass,
  Moon,
  PersonStanding,
  Printer,
  TrendingUp,
  Utensils,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Gumb, GumbVeza, IkonaPolje, Kartica, Segment, Zaglavlje, cn, type Kategorija } from '@/lib/ui';

// Svaki blok izvjestaja nosi boju i ikonu svoje kategorije, kao na Danas.
const KATEGORIJA_BLOKA: Record<string, { ikona: LucideIcon; kategorija: Kategorija }> = {
  kalorije: { ikona: Utensils, kategorija: 'hrana' },
  protein: { ikona: Flame, kategorija: 'hrana' },
  trening: { ikona: Dumbbell, kategorija: 'trening' },
  kardio: { ikona: Activity, kategorija: 'srce' },
  tezina: { ikona: PersonStanding, kategorija: 'tijelo' },
  san: { ikona: Moon, kategorija: 'san' },
  koraci: { ikona: Footprints, kategorija: 'trening' },
};

// Ikona i boja stanja vjezbe; rijec uz njih nosi isto znacenje.
const STANJE: Record<StanjeVjezbe, { ikona: LucideIcon; boja: string }> = {
  raste: { ikona: ArrowUpRight, boja: 'text-hrana-tekst' },
  stoji: { ikona: ArrowRight, boja: 'text-trening-tekst' },
  pada: { ikona: ArrowDownRight, boja: 'text-opasno' },
  rano: { ikona: Hourglass, boja: 'text-muted' },
};
import { citaj, danas, obujam, zbrojiHranu, type Checkini, type Hrana, type Log } from '@/lib/store';
import { useSinkronizacija } from '@/lib/sync';
import { addDays, daysBetween, fromISO, monthRange, toISO } from '@/src/domain/dates';
import { hrBroj, sastaviIzvjestaj, type Ciljevi, type UnosDana } from '@/src/domain/izvjestaj';
import { napredakVjezbi, ocijeniRazdoblje, type PlanZa, type SetRada, type StanjeVjezbe } from '@/src/domain/napredak';
import { PROGRAMS } from '@/src/domain/programs';
import type { RegimeId } from '@/src/domain/regimes';
import { vlastitiProgram } from '@/lib/vlastiti';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke, type Poruke } from '@/lib/i18n/poruke';
import { lokalizacija } from '@/src/domain/jezik';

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

const broj = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Raspon i korak kilaze iz programa u kojem je vjezba odradjena ("jurin:jurin_lower"). */
function planIzPrograma(): PlanZa {
  const vlastiti = vlastitiProgram();
  return (kljuc, vjezba) => {
    const [programId, dan] = kljuc.split(':');
    const program = programId === 'custom' ? vlastiti : Object.values(PROGRAMS).find((p) => p.id === programId);
    return program?.days.find((d) => d.key === dan)?.exercises.find((e) => e.name === vjezba) ?? null;
  };
}

function naslovRazdoblja(t: Poruke['izvjestaj'], vrsta: 'tjedan' | 'mjesec', od: string, do_: string) {
  const danUMjesecu = (iso: string) => t.danUMjesecu(fromISO(iso).getUTCDate(), fromISO(iso).getUTCMonth() + 1);
  if (vrsta === 'tjedan') return t.tjedanNaslov(danUMjesecu(od), danUMjesecu(do_));
  const d = fromISO(od);
  return t.mjesecNaslov(t.mjeseci[d.getUTCMonth()], d.getUTCFullYear());
}

export function IzvjestajEkran({
  ime,
  nepotpuno = false,
  ciljevi,
  rezim,
  dnevnik,
  aktivnost,
  treninzi,
  tjedan,
  mjesec,
  pocetno,
}: {
  ime: string | null;
  nepotpuno?: boolean;
  ciljevi: Ciljevi | null;
  rezim: RegimeId;
  dnevnik: DnevnikRed[];
  aktivnost: AktivnostRed[];
  treninzi: UredajTrening[];
  tjedan: string;
  mjesec: string;
  /** Mjesec koji se otvara odmah, kad se dodje s Danas. */
  pocetno: 'ovaj' | 'prosli' | null;
}) {
  const j = useJezik();
  const t = poruke(j).izvjestaj;
  const [vrsta, setVrsta] = useState<'tjedan' | 'mjesec'>(pocetno ? 'mjesec' : 'tjedan');
  const [pomak, setPomak] = useState(pocetno === 'prosli' ? -1 : 0);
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
      jezik: j,
    });
  }, [unosi, raspon, ciljevi, j]);

  const vjezbe = useMemo(() => napredakVjezbi(log, raspon.od, raspon.do, planIzPrograma()), [log, raspon]);
  const ocjena = useMemo(
    () =>
      ciljevi
        ? ocijeniRazdoblje({ vjezbe, dani: unosi, od: raspon.od, do: raspon.do, danas: danas(), ciljevi, rezim, jezik: j })
        : null,
    [vjezbe, unosi, raspon, ciljevi, rezim, j],
  );
  const raste = vjezbe.filter((v) => v.stanje === 'raste').length;
  const setTekst = (s: SetRada) => (s.kg > 0 ? `${hrBroj(s.kg, Number.isInteger(s.kg) ? 0 : 1, j)} kg x ${s.reps}` : t.ponavljanja(s.reps));

  const naslov = naslovRazdoblja(t, vrsta, raspon.od, raspon.do);
  const danasISO = danas();

  return (
    <main className="stranica">
      <div className="print:hidden">
        <Nav />
      </div>

      <Zaglavlje
        naslov={naslov}
        opis={
          <>
            {ime ? `${ime}, ` : ''}
            {izvjestaj ? t.danaURazdoblju(izvjestaj.dana) : ''}
            {danasISO
              ? t.ispis(
                  new Intl.DateTimeFormat(lokalizacija(j), { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(
                    fromISO(danasISO),
                  ),
                )
              : ''}
          </>
        }
      />

      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-3 print:hidden">
        <Segment
          oznaka={t.razdoblje}
          className="w-full sm:w-56"
          opcije={[
            { vrijednost: 'tjedan', naziv: t.tjedan },
            { vrijednost: 'mjesec', naziv: t.mjesec },
          ]}
          vrijednost={vrsta}
          onChange={(v) => {
            setVrsta(v);
            setPomak(0);
          }}
        />
        <div className="flex w-full items-center justify-between sm:ml-auto sm:w-auto sm:gap-1">
          <div className="flex items-center">
            <button type="button" onClick={() => setPomak(pomak - 1)} className="veza px-2" aria-label={t.prethodni}>
              <ChevronLeft aria-hidden="true" className="size-6" strokeWidth={2.4} />
            </button>
            <button type="button" onClick={() => setPomak(0)} disabled={pomak === 0} className="veza px-2 font-medium disabled:opacity-35">
              {t.ovaj}
            </button>
            <button
              type="button"
              onClick={() => setPomak(pomak + 1)}
              disabled={pomak >= 0}
              className="veza px-2 disabled:opacity-35"
              aria-label={t.sljedeci}
            >
              <ChevronRight aria-hidden="true" className="size-6" strokeWidth={2.4} />
            </button>
          </div>
          <Gumb varijanta="sporedni" ikona={Printer} onClick={() => window.print()}>
            {t.pdf}
          </Gumb>
        </div>
      </div>

      {nepotpuno ? (
        <p role="alert" className="kartica text-[0.9375rem]">
          {t.nepotpuno}
        </p>
      ) : null}

      {!ciljevi ? (
        <Kartica id="izvjestaj-profil" naslov={t.profilNaslov} kategorija="tijelo" ikona={PersonStanding}>
          <p className="text-[0.9375rem] text-muted">{t.profilOpis}</p>
          <GumbVeza href="/profil" varijanta="sporedni" className="mt-4">
            {t.otvoriProfil}
          </GumbVeza>
        </Kartica>
      ) : !ucitano ? (
        <p className="kartica text-[0.9375rem] text-muted">{t.ucitavam}</p>
      ) : (
        <>
          {izvjestaj && !izvjestaj.dovoljno && vrsta === 'mjesec' ? (
            <p className="kartica text-[0.9375rem] text-muted">
              {t.analizaTreba(izvjestaj.dana - izvjestaj.fali_dana, izvjestaj.fali_dana)}
            </p>
          ) : null}

          {ocjena && (ocjena.ispravi.length || ocjena.fali.length || vjezbe.length) ? (
            <Kartica id="izvjestaj-ispravi" naslov={t.ispravi} kategorija="radnja" ikona={Wrench}>
              {ocjena.ispravi.length ? (
                <ol className="space-y-3">
                  {ocjena.ispravi.map((k) => (
                    <li key={k.kljuc}>
                      <p className="font-semibold">{k.naslov}</p>
                      <p className="mt-0.5 text-[0.9375rem] text-muted">{k.tekst}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[0.9375rem]">{ocjena.fali.length ? t.nistaUzRupe : t.nista}</p>
              )}
              {ocjena.fali.length ? (
                <div className="mt-4 border-t border-line pt-3">
                  <p className="text-[0.9375rem] font-semibold">{t.fali}</p>
                  <ul className="mt-1 space-y-1 text-[0.9375rem] text-muted">
                    {ocjena.fali.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Kartica>
          ) : null}

          <section aria-label={t.brojevi} className="kartica popis py-0">
            {izvjestaj?.blokovi.map((b) => {
              const k = KATEGORIJA_BLOKA[b.kljuc];
              return (
                <div key={b.kljuc} className="flex items-start gap-3 py-3.5">
                  <IkonaPolje ikona={k.ikona} kategorija={k.kategorija} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-semibold">{b.naslov}</p>
                      <p className="shrink-0 text-right">
                        <span className="broj text-[1.25rem]">{b.broj}</span>
                        <span className="ml-1.5 text-[0.8125rem] text-muted">{b.jedinica}</span>
                      </p>
                    </div>
                    <p className="mt-0.5 text-[0.9375rem] text-muted">{b.recenica}</p>
                  </div>
                </div>
              );
            })}
          </section>

          <Kartica
            id="izvjestaj-napredak"
            naslov={t.napredak}
            kategorija="trening"
            ikona={TrendingUp}
            desno={vjezbe.length ? t.rasteOd(raste, vjezbe.length) : undefined}
            className={vjezbe.length ? 'print:break-before-page' : undefined}
          >
            {vjezbe.length ? (
              <ul className="popis -my-3">
                {vjezbe.map((v) => {
                  const { ikona: Ikona, boja } = STANJE[v.stanje];
                  return (
                    <li key={v.ime} className="break-inside-avoid py-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="min-w-0 font-semibold">{v.ime}</p>
                        <p className={cn('flex shrink-0 items-center gap-1 text-[0.9375rem] font-semibold', boja)}>
                          <Ikona aria-hidden="true" className="size-4" strokeWidth={2.6} />
                          {t.stanje[v.stanje]}
                          {v.promjenaPct !== null && v.stanje !== 'rano' ? (
                            <span className="broj">{`${v.promjenaPct > 0 ? '+' : ''}${hrBroj(v.promjenaPct, 1, j)} %`}</span>
                          ) : null}
                        </p>
                      </div>
                      <p className="mt-0.5 text-[0.9375rem]">
                        {v.pocetak ? t.odDo(setTekst(v.pocetak), setTekst(v.sada)) : t.zasad(setTekst(v.sada))}
                      </p>
                      <p className="text-[0.8125rem] text-muted">
                        {t.ukupnoVjezba(v.treninga, v.serija, hrBroj(v.obujamKg, 0, j), v.najteze > 0 ? hrBroj(v.najteze, Number.isInteger(v.najteze) ? 0 : 1, j) : null)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[0.9375rem] text-muted">{t.nemaVjezbi}</p>
            )}
            {vjezbe.length ? <p className="mt-6 text-[0.8125rem] text-muted">{t.kakoSeRacuna}</p> : null}
          </Kartica>

          {izvjestaj?.analiza ? (
            <section aria-label={t.analiza} className="grid break-inside-avoid gap-x-4 sm:grid-cols-2">
              {(
                [
                  [t.pomaklo, izvjestaj.analiza.pomaklo],
                  [t.stoji, izvjestaj.analiza.stoji],
                ] as const
              ).map(([naslovSekcije, recenice]) => (
                <div key={naslovSekcije} className="kartica">
                  <h2 className="text-[0.9375rem] font-semibold">{naslovSekcije}</h2>
                  <ul className="mt-2 space-y-1.5 text-[0.9375rem] text-muted">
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

          <footer className="mt-6 px-1 text-[0.8125rem] text-muted">
            {t.podnozje}
            {izvjestaj && izvjestaj.dovoljno ? '' : t.analizaKasnije}
          </footer>
        </>
      )}
    </main>
  );
}
