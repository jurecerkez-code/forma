'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { citaj, danas, obujam, pisi, zbrojiHranu, type Hrana, type Log, type Obrok } from '@/lib/store';
import { posalji, useSinkronizacija } from '@/lib/sync';
import { dnevniCiljevi } from '@/lib/profil';
import { Skener } from '@/lib/Skener';
import { nadjiProizvod, spremiNaUredjaj } from '@/lib/proizvodi';
import { spremiMojProizvod } from '@/lib/actions';
import { traziNamirnice, type Namirnica } from '@/src/domain/pretraga';
import { addDays } from '@/src/domain/dates';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Copy, History, PencilLine, Pill, Plus, ScanBarcode, Search, Target, Utensils, X } from 'lucide-react';
import { Brojka, Gumb, Kartica, Prsten, Traka } from '@/lib/ui';
import { imeIGrami, nedavno, nutrijentiDana, obrokIzNamirnice, promijeniKolicinu } from '@/src/domain/obrok';
import { GRAM, mjereZa, opisKolicine, pocetnaKolicina, prikazKolicine, uGrame, type Mjera } from '@/src/domain/mjere';
import { KolicinaPolje } from './KolicinaPolje';

type Izabran = { ime: string; na100: Record<string, number>; izvor?: string; opis?: string; kolicina?: string | null };
type RucniUnos = { ime: string; kcal: string; p: string; u: string; m: string };
type Deklaracija = { naziv: string; kcal: string; p: string; u: string; m: string; secer: string; sol: string };

const PRAZNO: RucniUnos = { ime: '', kcal: '', p: '', u: '', m: '' };
const PRAZNA_DEKLARACIJA: Deklaracija = { naziv: '', kcal: '', p: '', u: '', m: '', secer: '', sol: '' };

const br = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const dec = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const tisuce = (n: number) => Math.round(n).toLocaleString('hr-HR');
const recenica = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);
const iznos = (n: number) => n.toLocaleString('hr-HR', { maximumFractionDigits: n >= 10 ? 0 : n >= 1 ? 1 : 2 });
const makro = (kcal: number, p: number, u: number, m: number) => `${Math.round(kcal)} kcal, P ${dec(p)}, UH ${dec(u)}, M ${dec(m)}`;

export function HranaKlijent() {
  const [ciljevi, setCiljevi] = useState<{ trening: ReturnType<typeof dnevniCiljevi>; odmor: ReturnType<typeof dnevniCiljevi> }>({
    trening: null,
    odmor: null,
  });
  const danasnji = danas();
  const [datum, setDatum] = useState(danasnji);
  const [trenirano, setTrenirano] = useState(false);
  const [sve, setSve] = useState<Hrana>({});

  const [baza, setBaza] = useState<Namirnica[] | null>(null);
  const [bazaGreska, setBazaGreska] = useState(false);
  const [trazi, setTrazi] = useState('');
  const [izabran, setIzabran] = useState<Izabran | null>(null);
  const [kolicina, setKolicina] = useState('100');
  const [mjera, setMjera] = useState<Mjera>(GRAM);
  const [skener, setSkener] = useState(false);
  const [nepoznat, setNepoznat] = useState<string | null>(null);
  const [deklaracija, setDeklaracija] = useState<Deklaracija>(PRAZNA_DEKLARACIJA);
  const [rucno, setRucno] = useState(false);
  const [novi, setNovi] = useState<RucniUnos>(PRAZNO);
  const [uredi, setUredi] = useState<number | null>(null);
  const [novaKolicina, setNovaKolicina] = useState('');
  const [novaMjera, setNovaMjera] = useState<Mjera>(GRAM);
  const [poruka, setPoruka] = useState<string | null>(null);
  const gramaPolje = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTrenirano(obujam(citaj<Log>('log'), datum).serija > 0);
  }, [datum]);

  const ucitaj = useCallback(() => {
    setSve(citaj<Hrana>('hrana'));
    setCiljevi({ trening: dnevniCiljevi('training'), odmor: dnevniCiljevi('rest') });
  }, []);

  useEffect(() => {
    ucitaj();
  }, [ucitaj]);

  useSinkronizacija(ucitaj);

  // Baza namirnica je staticna datoteka; servisni radnik je cuva za rad bez mreze.
  useEffect(() => {
    let ziv = true;
    fetch('/podaci/namirnice.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { namirnice: Namirnica[] }) => ziv && setBaza(d.namirnice))
      .catch(() => ziv && setBazaGreska(true));
    return () => {
      ziv = false;
    };
  }, []);

  useEffect(() => {
    if (izabran) gramaPolje.current?.focus();
  }, [izabran]);

  const cilj = trenirano ? ciljevi.trening : ciljevi.odmor;
  const obroci = useMemo(() => sve[datum] ?? [], [sve, datum]);
  const zbroj = useMemo(() => zbrojiHranu(obroci), [obroci]);
  const mikro = useMemo(() => nutrijentiDana(obroci), [obroci]);
  const zadnje = useMemo(() => nedavno(sve, 8), [sve]);
  const rezultati = useMemo(() => (baza ? traziNamirnice(baza, trazi, 8) : []), [baza, trazi]);

  function spremiDan(lista: Obrok[]) {
    const sljedece = { ...sve, [datum]: lista };
    setSve(sljedece);
    pisi('hrana', sljedece);
    posalji('hrana', datum, lista);
  }

  function izaberi(i: Izabran, g?: number) {
    const pocetak = pocetnaKolicina(mjereZa(i.ime, i.izvor, i.kolicina), g);
    setIzabran(i);
    setKolicina(dec(pocetak.kolicina));
    setMjera(pocetak.mjera);
    setNepoznat(null);
    setPoruka(null);
  }

  function dodajIzabran() {
    if (!izabran) return;
    const g = uGrame(br(kolicina), mjera);
    if (g <= 0) return;
    spremiDan([...obroci, obrokIzNamirnice(izabran.ime, izabran.na100, g, izabran.izvor)]);
    setPoruka(`${izabran.ime}, ${opisKolicine(br(kolicina), mjera)} dodano.`);
    setIzabran(null);
    setTrazi('');
    setKolicina('100');
    setMjera(GRAM);
  }

  async function poBarkodu(kod: string) {
    setSkener(false);
    setPoruka('Tražim proizvod.');
    const ishod = await nadjiProizvod(kod);
    if (ishod.ok) {
      izaberi({
        ime: ishod.proizvod.ime,
        na100: ishod.proizvod.n,
        izvor: `barkod:${kod}`,
        opis: 'Vrijednosti s pakiranja, na 100 g ili 100 ml.',
        kolicina: ishod.proizvod.kolicina,
      });
      setPoruka(recenica(`Pronađeno: ${ishod.proizvod.ime}`));
      return;
    }
    setPoruka(ishod.poruka);
    if (ishod.nepoznat) {
      setNepoznat(kod);
      setDeklaracija({ ...PRAZNA_DEKLARACIJA, naziv: ishod.ime ?? '' });
    }
  }

  async function spremiDeklaraciju() {
    if (!nepoznat || !deklaracija.naziv.trim() || deklaracija.kcal.trim() === '') return;
    const n: Record<string, number> = {
      kcal: Math.round(br(deklaracija.kcal)),
      protein_g: br(deklaracija.p),
      carbs_g: br(deklaracija.u),
      fat_g: br(deklaracija.m),
    };
    if (deklaracija.secer.trim()) n.sugar_g = br(deklaracija.secer);
    if (deklaracija.sol.trim()) n.salt_g = br(deklaracija.sol);
    const ime = deklaracija.naziv.trim().slice(0, 200);
    const kod = nepoznat;
    spremiNaUredjaj({ barkod: kod, ime, n, izvor: 'moj' });
    izaberi({ ime, na100: n, izvor: `barkod:${kod}`, opis: 'Tvoj upis s deklaracije, na 100 g.' });
    setDeklaracija(PRAZNA_DEKLARACIJA);
    // Na racun ide u pozadini; bez mreze ostaje na uredjaju.
    const r = await spremiMojProizvod(kod, ime, JSON.stringify(n)).catch(() => null);
    setPoruka(r && 'ok' in r ? 'Proizvod je spremljen. Sljedeći put se nađe sam.' : 'Proizvod je spremljen na ovom uređaju.');
  }

  function dodajRucno() {
    if (!novi.ime.trim()) return;
    spremiDan([...obroci, { ime: novi.ime.trim().slice(0, 120), kcal: Math.round(br(novi.kcal)), p: br(novi.p), u: br(novi.u), m: br(novi.m) }]);
    setNovi(PRAZNO);
    setPoruka('Obrok je dodan.');
  }

  function obrisi(i: number) {
    spremiDan(obroci.filter((_, j) => j !== i));
    setUredi(null);
  }

  function spremiKolicinu(i: number) {
    const g = uGrame(br(novaKolicina), novaMjera);
    if (g <= 0) return;
    spremiDan(obroci.map((o, j) => (j === i ? promijeniKolicinu(o, g) : o)));
    setUredi(null);
  }

  function kopirajJucer() {
    const d = new Date(`${datum}T12:00:00`);
    d.setDate(d.getDate() - 1);
    const iz = sve[danas(d)] ?? [];
    if (!iz.length) {
      setPoruka('Prethodni dan nema zapisa.');
      return;
    }
    // Dodaje na ono sto je vec upisano, nikad ne brise.
    spremiDan([...obroci, ...iz]);
    setPoruka(`Dodano ${iz.length} ${iz.length === 1 ? 'obrok' : 'obroka'} s prethodnog dana.`);
  }

  const red = (label: string, gotovo: number, ciljano: number) => (
    <div key={label}>
      <div className="flex items-baseline justify-between text-[0.9375rem]">
        <span className="text-muted">{label}</span>
        <span>
          <span className="broj font-semibold">{Math.round(gotovo)}</span>
          <span className="text-muted"> od {ciljano} g</span>
        </span>
      </div>
      <Traka className="mt-1.5" udio={ciljano ? gotovo / ciljano : 0} oznaka={label} kategorija="hrana" />
    </div>
  );

  const mjereIzabrane = izabran ? mjereZa(izabran.ime, izabran.izvor, izabran.kolicina) : [GRAM];
  const izabranG = uGrame(br(kolicina), mjera);
  const pregled = izabran ? obrokIzNamirnice(izabran.ime, izabran.na100, izabranG) : null;
  const redNamirnice = 'red w-full flex-wrap gap-x-3 text-left active:opacity-60';

  return (
    <>
      <div className="kartica py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDatum(addDays(datum, -1))}
            className="grid size-11 shrink-0 place-items-center rounded-full text-acc active:bg-fill"
            aria-label="Prethodni dan"
          >
            <ChevronLeft aria-hidden="true" className="size-6" strokeWidth={2.4} />
          </button>
          <div className="flex min-w-0 flex-1 flex-col items-center">
            <label htmlFor="hrana-datum" className="flex items-center gap-1.5 text-[0.8125rem] text-muted">
              <CalendarDays aria-hidden="true" className="size-4 text-hrana-tekst" strokeWidth={2.2} />
              {datum === danasnji ? 'Danas' : datum === addDays(danasnji, -1) ? 'Jučer' : 'Dan'}
            </label>
            <input
              id="hrana-datum"
              type="date"
              value={datum}
              max={danasnji}
              onChange={(e) => e.target.value && setDatum(e.target.value > danasnji ? danasnji : e.target.value)}
              className="min-w-0 bg-transparent text-center text-[1.0625rem] font-semibold text-ink"
            />
          </div>
          <button
            type="button"
            onClick={() => setDatum(addDays(datum, 1))}
            disabled={datum >= danasnji}
            className="grid size-11 shrink-0 place-items-center rounded-full text-acc active:bg-fill disabled:text-edge"
            aria-label="Sljedeći dan"
          >
            <ChevronRight aria-hidden="true" className="size-6" strokeWidth={2.4} />
          </button>
        </div>
        {datum !== danasnji ? (
          <p className="mt-1 flex flex-wrap items-center justify-center gap-x-2 text-[0.8125rem] text-muted">
            Upisuješ za prošli dan.
            <button type="button" onClick={() => setDatum(danasnji)} className="veza min-h-8">
              Natrag na danas
            </button>
          </p>
        ) : null}
      </div>

      <Kartica
        id="hrana-cilj"
        naslov={cilj ? `Cilj za dan ${trenirano ? 'treninga' : 'odmora'}` : 'Cilj'}
        kategorija="hrana"
        ikona={Target}
      >
        {cilj ? (
          <>
            <div className="flex items-center gap-4">
              <Prsten udio={cilj.kcal ? zbroj.kcal / cilj.kcal : 0} oznaka="Kalorije" kategorija="hrana" velicina={76} debljina={9}>
                <span aria-hidden="true" className="broj text-[0.9375rem]">
                  {cilj.kcal ? Math.round((zbroj.kcal / cilj.kcal) * 100) : 0}%
                </span>
              </Prsten>
              <div>
                <Brojka vrijednost={tisuce(zbroj.kcal)} jedinica={`od ${tisuce(cilj.kcal)} kcal`} />
                <p className="mt-1 text-[0.9375rem] text-muted">
                  {cilj.kcal - zbroj.kcal >= 0
                    ? `Još ${tisuce(cilj.kcal - zbroj.kcal)} kcal`
                    : `${tisuce(zbroj.kcal - cilj.kcal)} kcal preko cilja`}
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {red('Proteini', zbroj.p, cilj.proteinG)}
              {red('Ugljikohidrati', zbroj.u, cilj.carbsG)}
              {red('Masti', zbroj.m, cilj.fatG)}
            </div>
          </>
        ) : (
          <p className="text-[0.9375rem] text-muted">
            Ciljevi se računaju iz profila.{' '}
            <a href="/profil" className="font-medium text-acc">
              Upiši tijelo i cilj u Profilu
            </a>
            .
          </p>
        )}
      </Kartica>

      <Kartica id="hrana-dodaj" naslov="Dodaj" kategorija="hrana" ikona={Plus}>
        <Gumb
          onClick={() => {
            setSkener(!skener);
            setIzabran(null);
            setNepoznat(null);
          }}
          aria-expanded={skener}
          ikona={skener ? X : ScanBarcode}
          sirina="puna"
        >
          {skener ? 'Zatvori skener' : 'Skeniraj barkod'}
        </Gumb>

        {skener ? <Skener onKod={(kod) => void poBarkodu(kod)} onZatvori={() => setSkener(false)} /> : null}

        <label htmlFor="hrana-trazi" className="oznaka mt-5 block">
          Ili potraži namirnicu
        </label>
        <div className="polje mt-1 flex items-center gap-2 focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-acc">
          <Search aria-hidden="true" className="size-[1.125rem] shrink-0 text-muted" strokeWidth={2.4} />
          <input
            id="hrana-trazi"
            type="search"
            value={trazi}
            autoComplete="off"
            onChange={(e) => {
              setTrazi(e.target.value);
              setIzabran(null);
            }}
            placeholder="npr. piletina, zobene, jogurt"
            aria-describedby="hrana-trazi-p"
            className="w-full min-w-0 bg-transparent outline-none"
          />
        </div>
        <p id="hrana-trazi-p" className="mt-1.5 text-[0.8125rem] text-muted">
          {bazaGreska
            ? 'Baza namirnica se nije učitala. Otvori stranicu jednom s mrežom.'
            : baza
              ? `${baza.length.toLocaleString('hr-HR')} namirnica s vitaminima i mineralima, radi i bez mreže.`
              : 'Učitavam bazu namirnica.'}
        </p>

        {trazi.trim().length >= 2 && baza && !izabran ? (
          rezultati.length ? (
            <ul className="popis mt-2" aria-label="Rezultati pretrage">
              {rezultati.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      izaberi({ ime: s.i, na100: s.n, izvor: `baza:${s.id}`, opis: 'Vrijednosti na 100 g.' });
                      setTrazi(s.i);
                    }}
                    className={redNamirnice}
                  >
                    <span className="min-w-0">{s.i}</span>
                    <span className="text-[0.8125rem] text-muted">
                      {makro(s.n.kcal ?? 0, s.n.protein_g ?? 0, s.n.carbs_g ?? 0, s.n.fat_g ?? 0)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[0.9375rem] text-muted">Nema te namirnice. Probaj drugu riječ ili je upiši ručno.</p>
          )
        ) : null}

        {!trazi.trim() && !izabran && !skener && zadnje.length ? (
          <div className="mt-4">
            <h3 className="text-[0.8125rem] font-semibold text-muted">Nedavno</h3>
            <ul className="popis mt-1">
              {zadnje.map((z) => (
                <li key={z.ime}>
                  <button
                    type="button"
                    onClick={() => izaberi({ ime: z.ime, na100: z.na100, izvor: z.izvor }, z.g)}
                    className={redNamirnice}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <History aria-hidden="true" className="size-4 shrink-0 text-muted" strokeWidth={2.2} />
                      {z.ime}
                    </span>
                    <span className="text-[0.8125rem] text-muted">zadnje {prikazKolicine(z.g, z.ime, z.izvor)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {izabran && pregled ? (
          <form
            className="panel mt-3"
            onSubmit={(e) => {
              e.preventDefault();
              dodajIzabran();
            }}
          >
            <p className="font-semibold">{izabran.ime}</p>
            {izabran.opis ? <p className="text-[0.8125rem] text-muted">{izabran.opis}</p> : null}
            <div className="mt-3">
              <KolicinaPolje
                id="hrana-grama"
                oznaka="Količina"
                kolicina={kolicina}
                mjera={mjera}
                mjere={mjereIzabrane}
                grama={izabranG}
                onKolicina={setKolicina}
                onMjera={(m) => {
                  // Promjena mjere zadrzi istu kolicinu hrane, samo je drukcije izrazi.
                  const g = uGrame(br(kolicina), mjera);
                  setMjera(m);
                  setKolicina(g > 0 ? dec(m.id === 'g' || m.id === 'ml' ? g / m.g : Math.max(1, Math.round((g / m.g) * 2) / 2)) : '1');
                }}
                ulaz={gramaPolje}
              />
              <p className="mt-2 text-[0.9375rem]" aria-live="polite">
                {makro(pregled.kcal, pregled.p, pregled.u, pregled.m)}
              </p>
            </div>
            <div className="mt-3 flex flex-wrap gap-3">
              <Gumb type="submit" disabled={izabranG <= 0} className="flex-1">
                Dodaj u dan
              </Gumb>
              <Gumb
                varijanta="sporedni"
                onClick={() => {
                  setIzabran(null);
                  setTrazi('');
                }}
              >
                Odustani
              </Gumb>
            </div>
          </form>
        ) : null}

        {nepoznat ? (
          <form
            className="panel mt-3 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              void spremiDeklaraciju();
            }}
          >
            <p className="col-span-2 text-[0.9375rem] sm:col-span-3">
              Proizvoda {nepoznat} nema u bazi. Prepiši vrijednosti na 100 g s deklaracije; sljedeći put se nađe sam.
            </p>
            <div className="col-span-2 sm:col-span-3">
              <label htmlFor="dekl-naziv" className="oznaka">
                Naziv
              </label>
              <input
                id="dekl-naziv"
                value={deklaracija.naziv}
                onChange={(e) => setDeklaracija({ ...deklaracija, naziv: e.target.value })}
                className="polje mt-1 bg-card"
              />
            </div>
            {(
              [
                ['kcal', 'Energija, kcal'],
                ['p', 'Bjelančevine, g'],
                ['u', 'Ugljikohidrati, g'],
                ['m', 'Masti, g'],
                ['secer', 'Od toga šećeri, g'],
                ['sol', 'Sol, g'],
              ] as const
            ).map(([k, label]) => (
              <div key={k}>
                <label htmlFor={`dekl-${k}`} className="oznaka">
                  {label}
                </label>
                <input
                  id={`dekl-${k}`}
                  inputMode="decimal"
                  value={deklaracija[k]}
                  onChange={(e) => setDeklaracija({ ...deklaracija, [k]: e.target.value })}
                  className="polje mt-1 bg-card"
                />
              </div>
            ))}
            <div className="col-span-2 flex flex-wrap gap-3 sm:col-span-3">
              <Gumb type="submit" disabled={!deklaracija.naziv.trim() || deklaracija.kcal.trim() === ''} className="flex-1">
                Spremi proizvod
              </Gumb>
              <Gumb varijanta="sporedni" onClick={() => setNepoznat(null)}>
                Odustani
              </Gumb>
            </div>
          </form>
        ) : null}

        <p role="status" className="mt-2 text-[0.9375rem] text-muted">
          {poruka ?? ''}
        </p>

        <div className="mt-2 flex flex-wrap gap-x-5 border-t border-line pt-1">
          <Gumb varijanta="tekst" ikona={PencilLine} onClick={() => setRucno(!rucno)} aria-expanded={rucno}>
            {rucno ? 'Zatvori ručni unos' : 'Ručni unos'}
          </Gumb>
          <Gumb varijanta="tekst" ikona={Copy} onClick={kopirajJucer} className="whitespace-nowrap">
            Dodaj obroke s prethodnog dana
          </Gumb>
        </div>

        {rucno ? (
          <form
            className="panel mt-2 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-5"
            onSubmit={(e) => {
              e.preventDefault();
              dodajRucno();
            }}
          >
            <div className="col-span-2 sm:col-span-5">
              <label htmlFor="rucno-ime" className="oznaka">
                Što si jeo
              </label>
              <input
                id="rucno-ime"
                value={novi.ime}
                onChange={(e) => setNovi({ ...novi, ime: e.target.value })}
                className="polje mt-1 bg-card"
              />
            </div>
            {(
              [
                ['kcal', 'Kalorije, kcal'],
                ['p', 'Proteini, g'],
                ['u', 'Ugljikohidrati, g'],
                ['m', 'Masti, g'],
              ] as const
            ).map(([k, label]) => (
              <div key={k}>
                <label htmlFor={`rucno-${k}`} className="oznaka">
                  {label}
                </label>
                <input
                  id={`rucno-${k}`}
                  inputMode="decimal"
                  value={novi[k]}
                  onChange={(e) => setNovi({ ...novi, [k]: e.target.value })}
                  className="polje mt-1 bg-card"
                />
              </div>
            ))}
            <Gumb type="submit" disabled={!novi.ime.trim()} className="col-span-2 sm:col-span-1 sm:self-end">
              Dodaj
            </Gumb>
          </form>
        ) : null}
      </Kartica>

      <Kartica id="hrana-dan" naslov="Pojedeno" kategorija="hrana" ikona={Utensils} desno={obroci.length ? `${Math.round(zbroj.kcal)} kcal` : undefined}>
        {obroci.length ? (
          <div className="-mx-1 overflow-x-auto">
            <table className="w-full border-collapse text-[0.9375rem]">
              <caption className="sr-only">Pojedeno s proteinima, ugljikohidratima i mastima, i ukupno za dan</caption>
              <thead>
                <tr className="text-[0.8125rem] text-muted">
                  <th scope="col" className="px-1 pb-1.5 text-left font-medium">
                    Namirnica
                  </th>
                  <th scope="col" className="w-12 px-1 pb-1.5 text-right font-medium">
                    kcal
                  </th>
                  <th scope="col" className="w-11 px-1 pb-1.5 text-right font-medium">
                    <abbr title="proteini, g" className="no-underline">
                      P
                    </abbr>
                  </th>
                  <th scope="col" className="w-11 px-1 pb-1.5 text-right font-medium">
                    <abbr title="ugljikohidrati, g" className="no-underline">
                      UH
                    </abbr>
                  </th>
                  <th scope="col" className="w-11 px-1 pb-1.5 text-right font-medium">
                    <abbr title="masti, g" className="no-underline">
                      M
                    </abbr>
                  </th>
                </tr>
              </thead>
              <tbody>
                {obroci.map((o, i) => {
                  const { ime, g } = imeIGrami(o);
                  const mjereStavke = mjereZa(ime, o.izvor);
                  return (
                    <Fragment key={i}>
                      <tr className="border-t border-line align-top">
                        <th scope="row" className="px-1 py-2.5 text-left font-normal">
                          <span className="block font-medium">{ime}</span>
                          {g ? <span className="block text-[0.8125rem] text-muted">{prikazKolicine(g, ime, o.izvor)}</span> : null}
                          <span className="mt-0.5 flex gap-x-3">
                            {o.g ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const pocetak = pocetnaKolicina(mjereStavke, o.g);
                                  setUredi(uredi === i ? null : i);
                                  setNovaKolicina(dec(pocetak.kolicina));
                                  setNovaMjera(pocetak.mjera);
                                }}
                                aria-expanded={uredi === i}
                                className="veza min-h-8 text-[0.8125rem]"
                              >
                                Količina<span className="sr-only"> za {ime}</span>
                              </button>
                            ) : null}
                            <button type="button" onClick={() => obrisi(i)} className="veza min-h-8 text-[0.8125rem] text-opasno">
                              Obriši<span className="sr-only"> {ime}</span>
                            </button>
                          </span>
                        </th>
                        <td className="broj px-1 py-2.5 text-right">{Math.round(o.kcal)}</td>
                        <td className="broj px-1 py-2.5 text-right">{dec(o.p)}</td>
                        <td className="broj px-1 py-2.5 text-right">{dec(o.u)}</td>
                        <td className="broj px-1 py-2.5 text-right">{dec(o.m)}</td>
                      </tr>
                      {uredi === i ? (
                        <tr>
                          <td colSpan={5} className="px-1 pb-3">
                            <form
                              className="grid gap-2"
                              onSubmit={(e) => {
                                e.preventDefault();
                                spremiKolicinu(i);
                              }}
                            >
                              <div className="min-w-0">
                                <KolicinaPolje
                                  id={`kolicina-${i}`}
                                  oznaka={`Nova količina za ${ime}`}
                                  kolicina={novaKolicina}
                                  mjera={novaMjera}
                                  mjere={mjereStavke}
                                  grama={uGrame(br(novaKolicina), novaMjera)}
                                  onKolicina={setNovaKolicina}
                                  onMjera={(m) => {
                                    const gr = uGrame(br(novaKolicina), novaMjera);
                                    setNovaMjera(m);
                                    setNovaKolicina(
                                      gr > 0 ? dec(m.id === 'g' || m.id === 'ml' ? gr / m.g : Math.max(1, Math.round((gr / m.g) * 2) / 2)) : '1',
                                    );
                                  }}
                                  autoFocus
                                />
                              </div>
                              <Gumb type="submit" varijanta="sporedni" className="justify-self-start" disabled={uGrame(br(novaKolicina), novaMjera) <= 0}>
                                Spremi
                              </Gumb>
                            </form>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-edge font-semibold">
                  <th scope="row" className="px-1 pt-2.5 text-left">
                    Ukupno
                  </th>
                  <td className="broj px-1 pt-2.5 text-right">{Math.round(zbroj.kcal)}</td>
                  <td className="broj px-1 pt-2.5 text-right">{dec(zbroj.p)}</td>
                  <td className="broj px-1 pt-2.5 text-right">{dec(zbroj.u)}</td>
                  <td className="broj px-1 pt-2.5 text-right">{dec(zbroj.m)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <p className="text-[0.9375rem] text-muted">Za ovaj dan još nema obroka. Skeniraj barkod ili potraži namirnicu gore.</p>
        )}
      </Kartica>

      {mikro.stavke.length ? (
        <section aria-labelledby="hrana-mikro" className="kartica">
          <details className="group">
            <summary className="-my-2 flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
              <h2 id="hrana-mikro" className="flex items-center gap-1.5 text-[0.9375rem] font-semibold text-hrana-tekst">
                <Pill aria-hidden="true" className="size-[1.125rem]" strokeWidth={2.4} />
                Vitamini i minerali
              </h2>
              <ChevronDown aria-hidden="true" className="size-4 text-muted transition-transform group-open:rotate-180" strokeWidth={2.6} />
            </summary>
            <p className="mt-3 text-[0.8125rem] text-muted">
              Zbroj iz {mikro.saPodacima} od {mikro.ukupno} obroka koji imaju podatke. Ručni unos ih nema. Postotak je od EU
              referentne vrijednosti za odrasle.
            </p>
            <table className="mt-2 w-full text-[0.9375rem]">
              <thead className="sr-only">
                <tr>
                  <th scope="col">Nutrijent</th>
                  <th scope="col">Količina</th>
                  <th scope="col">Postotak preporuke</th>
                </tr>
              </thead>
              <tbody>
                {mikro.stavke.map((s) => (
                  <tr key={s.kod} className="border-t border-line">
                    <th scope="row" className="py-2 text-left font-normal">
                      {s.label}
                    </th>
                    <td className="py-2 text-right text-muted">
                      {iznos(s.iznos)} {s.jedinica}
                    </td>
                    <td className="w-24 py-2 pl-3">
                      {s.postotak === null ? null : (
                        <span className="flex items-center justify-end gap-2">
                          <span className="broj text-[0.8125rem]">{s.postotak} %</span>
                          <span aria-hidden="true" className="traka h-1.5 w-8">
                            <span className="block h-full rounded-full bg-hrana" style={{ width: `${Math.min(100, s.postotak)}%` }} />
                          </span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      ) : null}

      <p className="mt-6 px-1 text-[0.8125rem] text-muted">
        Namirnice:{' '}
        <a href="https://ciqual.anses.fr" className="underline" rel="noopener noreferrer" target="_blank">
          ANSES CIQUAL 2020
        </a>
        , licenca CC BY 4.0, uz domaća jela. Proizvodi s barkodom:{' '}
        <a href="https://world.openfoodfacts.org" className="underline" rel="noopener noreferrer" target="_blank">
          Open Food Facts
        </a>
        , licenca ODbL.
      </p>
    </>
  );
}
