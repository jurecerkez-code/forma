'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { citaj, danas, obujam, pisi, zbrojiHranu, type Hrana, type Log, type Obrok } from '@/lib/store';
import { posalji, useSinkronizacija } from '@/lib/sync';
import { dnevniCiljevi } from '@/lib/profil';
import { Skener } from '@/lib/Skener';
import { nadjiProizvod, spremiNaUredjaj } from '@/lib/proizvodi';
import { spremiMojProizvod } from '@/lib/actions';
import { traziNamirnice, type Namirnica } from '@/src/domain/pretraga';
import { imeIGrami, nedavno, nutrijentiDana, obrokIzNamirnice, promijeniKolicinu } from '@/src/domain/obrok';

type Izabran = { ime: string; na100: Record<string, number>; izvor?: string; opis?: string };
type RucniUnos = { ime: string; kcal: string; p: string; u: string; m: string };
type Deklaracija = { naziv: string; kcal: string; p: string; u: string; m: string; secer: string; sol: string };

const PRAZNO: RucniUnos = { ime: '', kcal: '', p: '', u: '', m: '' };
const PRAZNA_DEKLARACIJA: Deklaracija = { naziv: '', kcal: '', p: '', u: '', m: '', secer: '', sol: '' };

const br = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const dec = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const recenica = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);
const iznos = (n: number) => n.toLocaleString('hr-HR', { maximumFractionDigits: n >= 10 ? 0 : n >= 1 ? 1 : 2 });
const makro = (kcal: number, p: number, u: number, m: number) => `${Math.round(kcal)} kcal, P ${dec(p)}, UH ${dec(u)}, M ${dec(m)}`;

export function HranaKlijent() {
  const [ciljevi, setCiljevi] = useState<{ trening: ReturnType<typeof dnevniCiljevi>; odmor: ReturnType<typeof dnevniCiljevi> }>({
    trening: null,
    odmor: null,
  });
  const [datum, setDatum] = useState(danas());
  const [trenirano, setTrenirano] = useState(false);
  const [sve, setSve] = useState<Hrana>({});

  const [baza, setBaza] = useState<Namirnica[] | null>(null);
  const [bazaGreska, setBazaGreska] = useState(false);
  const [trazi, setTrazi] = useState('');
  const [izabran, setIzabran] = useState<Izabran | null>(null);
  const [grama, setGrama] = useState('100');
  const [skener, setSkener] = useState(false);
  const [nepoznat, setNepoznat] = useState<string | null>(null);
  const [deklaracija, setDeklaracija] = useState<Deklaracija>(PRAZNA_DEKLARACIJA);
  const [rucno, setRucno] = useState(false);
  const [novi, setNovi] = useState<RucniUnos>(PRAZNO);
  const [uredi, setUredi] = useState<number | null>(null);
  const [novaKolicina, setNovaKolicina] = useState('');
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

  function izaberi(i: Izabran, g = 100) {
    setIzabran(i);
    setGrama(String(g));
    setNepoznat(null);
    setPoruka(null);
  }

  function dodajIzabran() {
    if (!izabran) return;
    const g = br(grama);
    if (g <= 0) return;
    spremiDan([...obroci, obrokIzNamirnice(izabran.ime, izabran.na100, g, izabran.izvor)]);
    setPoruka(`${izabran.ime}, ${dec(g)} g dodano.`);
    setIzabran(null);
    setTrazi('');
    setGrama('100');
  }

  async function poBarkodu(kod: string) {
    setSkener(false);
    setPoruka('Tražim proizvod.');
    const ishod = await nadjiProizvod(kod);
    if (ishod.ok) {
      izaberi({ ime: ishod.proizvod.ime, na100: ishod.proizvod.n, izvor: `barkod:${kod}`, opis: 'Vrijednosti s pakiranja, na 100 g.' });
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
    const g = br(novaKolicina);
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

  const red = (label: string, gotovo: number, ciljano: number, jedinica = 'g') => {
    const postotak = ciljano ? Math.min(100, Math.round((gotovo / ciljano) * 100)) : 0;
    return (
      <div key={label}>
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-muted">{label}</span>
          <span>
            {Math.round(gotovo)}
            <span className="text-muted">
              {' '}
              od {ciljano} {jedinica}
            </span>
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={postotak}
          className="mt-1 h-2 w-full overflow-hidden rounded-sm bg-line"
        >
          <div className="h-full bg-acc" style={{ width: `${postotak}%` }} />
        </div>
      </div>
    );
  };

  const izabranG = br(grama);
  const pregled = izabran ? obrokIzNamirnice(izabran.ime, izabran.na100, izabranG) : null;

  return (
    <>
      <div className="mt-6 max-w-xs">
        <label htmlFor="hrana-datum" className="oznaka">
          Dan
        </label>
        <input
          id="hrana-datum"
          type="date"
          value={datum}
          onChange={(e) => e.target.value && setDatum(e.target.value)}
          className="polje mt-1"
        />
      </div>

      <section aria-labelledby="hrana-cilj" className="sekcija">
        <h2 id="hrana-cilj" className="text-base font-semibold">
          {cilj ? `Cilj za dan ${trenirano ? 'treninga' : 'odmora'}` : 'Cilj'}
        </h2>
        <div className="mt-3 space-y-3">
          {cilj ? (
            <>
              {red('Kalorije', zbroj.kcal, cilj.kcal, 'kcal')}
              {red('Proteini', zbroj.p, cilj.proteinG)}
              {red('Ugljikohidrati', zbroj.u, cilj.carbsG)}
              {red('Masti', zbroj.m, cilj.fatG)}
            </>
          ) : (
            <p className="text-sm text-muted">
              Ciljevi se računaju iz profila.{' '}
              <a href="/profil" className="underline">
                Upiši tijelo i cilj u Profilu
              </a>
              .
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="hrana-dodaj" className="sekcija">
        <h2 id="hrana-dodaj" className="text-base font-semibold">
          Dodaj
        </h2>

        <button
          type="button"
          onClick={() => {
            setSkener(!skener);
            setIzabran(null);
            setNepoznat(null);
          }}
          aria-expanded={skener}
          className="gumb-glavni mt-3 w-full sm:w-auto"
        >
          {skener ? 'Zatvori skener' : 'Skeniraj barkod'}
        </button>

        {skener ? <Skener onKod={(kod) => void poBarkodu(kod)} onZatvori={() => setSkener(false)} /> : null}

        <label htmlFor="hrana-trazi" className="oznaka mt-5 block">
          Ili potraži namirnicu
        </label>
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
          className="polje mt-1"
        />
        <p id="hrana-trazi-p" className="mt-1 text-xs text-muted">
          {bazaGreska
            ? 'Baza namirnica se nije učitala. Otvori stranicu jednom s mrežom.'
            : baza
              ? `${baza.length.toLocaleString('hr-HR')} namirnica s vitaminima i mineralima, radi i bez mreže.`
              : 'Učitavam bazu namirnica.'}
        </p>

        {trazi.trim().length >= 2 && baza && !izabran ? (
          rezultati.length ? (
            <ul className="mt-2 border-t border-line" aria-label="Rezultati pretrage">
              {rezultati.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      izaberi({ ime: s.i, na100: s.n, izvor: `baza:${s.id}`, opis: 'Vrijednosti na 100 g.' });
                      setTrazi(s.i);
                    }}
                    className="flex min-h-11 w-full flex-wrap items-baseline justify-between gap-x-3 border-b border-line py-2 text-left text-sm hover:bg-card"
                  >
                    <span>{s.i}</span>
                    <span className="text-muted">{makro(s.n.kcal ?? 0, s.n.protein_g ?? 0, s.n.carbs_g ?? 0, s.n.fat_g ?? 0)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">Nema te namirnice. Probaj drugu riječ ili je upiši ručno.</p>
          )
        ) : null}

        {!trazi.trim() && !izabran && !skener && zadnje.length ? (
          <div className="mt-4">
            <h3 className="oznaka">Nedavno</h3>
            <ul className="mt-1 border-t border-line">
              {zadnje.map((z) => (
                <li key={z.ime}>
                  <button
                    type="button"
                    onClick={() => izaberi({ ime: z.ime, na100: z.na100, izvor: z.izvor }, z.g)}
                    className="flex min-h-11 w-full flex-wrap items-baseline justify-between gap-x-3 border-b border-line py-2 text-left text-sm hover:bg-card"
                  >
                    <span>{z.ime}</span>
                    <span className="text-muted">zadnje {dec(z.g)} g</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {izabran && pregled ? (
          <form
            className="mt-3 rounded-sm border border-edge p-4"
            onSubmit={(e) => {
              e.preventDefault();
              dodajIzabran();
            }}
          >
            <p className="text-sm font-semibold">{izabran.ime}</p>
            {izabran.opis ? <p className="text-xs text-muted">{izabran.opis}</p> : null}
            <div className="mt-2 flex items-center gap-3">
              <label htmlFor="hrana-grama" className="sr-only">
                Količina u gramima
              </label>
              <input
                ref={gramaPolje}
                id="hrana-grama"
                inputMode="decimal"
                value={grama}
                onChange={(e) => setGrama(e.target.value)}
                className="polje w-24 text-lg"
              />
              <span aria-hidden="true" className="text-sm text-muted">
                g
              </span>
              <span className="flex-1 text-right text-sm text-muted" aria-live="polite">
                {makro(pregled.kcal, pregled.p, pregled.u, pregled.m)}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="submit" disabled={izabranG <= 0} className="gumb-glavni flex-1">
                Dodaj u dan
              </button>
              <button
                type="button"
                onClick={() => {
                  setIzabran(null);
                  setTrazi('');
                }}
                className="gumb-sporedni"
              >
                Odustani
              </button>
            </div>
          </form>
        ) : null}

        {nepoznat ? (
          <form
            className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 rounded-sm border border-edge p-4 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              void spremiDeklaraciju();
            }}
          >
            <p className="col-span-2 text-sm sm:col-span-3">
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
                className="polje mt-1"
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
                  className="polje mt-1"
                />
              </div>
            ))}
            <div className="col-span-2 flex flex-wrap gap-3 sm:col-span-3">
              <button
                type="submit"
                disabled={!deklaracija.naziv.trim() || deklaracija.kcal.trim() === ''}
                className="gumb-glavni flex-1"
              >
                Spremi proizvod
              </button>
              <button type="button" onClick={() => setNepoznat(null)} className="gumb-sporedni">
                Odustani
              </button>
            </div>
          </form>
        ) : null}

        <p role="status" className="mt-2 text-sm text-muted">
          {poruka ?? ''}
        </p>

        <div className="mt-2 flex flex-wrap gap-x-5">
          <button type="button" onClick={() => setRucno(!rucno)} aria-expanded={rucno} className="veza text-sm text-muted">
            {rucno ? 'Zatvori ručni unos' : 'Ručni unos'}
          </button>
          <button type="button" onClick={kopirajJucer} className="veza whitespace-nowrap text-sm text-muted">
            Dodaj obroke s prethodnog dana
          </button>
        </div>

        {rucno ? (
          <form
            className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-5"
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
                className="polje mt-1"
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
                  className="polje mt-1"
                />
              </div>
            ))}
            <button type="submit" disabled={!novi.ime.trim()} className="gumb-glavni self-end">
              Dodaj
            </button>
          </form>
        ) : null}
      </section>

      <section aria-labelledby="hrana-dan" className="sekcija">
        <h2 id="hrana-dan" className="text-base font-semibold">
          Pojedeno
        </h2>
        {obroci.length ? (
          <ul className="mt-2 border-t border-line">
            {obroci.map((o, i) => {
              const { ime, g } = imeIGrami(o);
              return (
                <li key={i} className="border-b border-line py-2 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block">{ime}</span>
                      <span className="block text-muted">
                        {g ? `${dec(g)} g, ` : ''}
                        {makro(o.kcal, o.p, o.u, o.m)}
                      </span>
                    </span>
                    <span className="flex shrink-0 gap-x-4">
                      {o.g ? (
                        <button
                          type="button"
                          onClick={() => {
                            setUredi(uredi === i ? null : i);
                            setNovaKolicina(String(o.g));
                          }}
                          aria-expanded={uredi === i}
                          className="veza text-muted"
                        >
                          Količina<span className="sr-only"> za {ime}</span>
                        </button>
                      ) : null}
                      <button type="button" onClick={() => obrisi(i)} className="veza text-muted">
                        Obriši<span className="sr-only"> {ime}</span>
                      </button>
                    </span>
                  </div>
                  {uredi === i ? (
                    <form
                      className="mt-2 flex items-center gap-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        spremiKolicinu(i);
                      }}
                    >
                      <label htmlFor={`kolicina-${i}`} className="sr-only">
                        Nova količina u gramima za {ime}
                      </label>
                      <input
                        id={`kolicina-${i}`}
                        inputMode="decimal"
                        value={novaKolicina}
                        onChange={(e) => setNovaKolicina(e.target.value)}
                        className="polje w-24"
                        autoFocus
                      />
                      <span aria-hidden="true" className="text-muted">
                        g
                      </span>
                      <button type="submit" disabled={br(novaKolicina) <= 0} className="gumb-sporedni">
                        Spremi
                      </button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">Za ovaj dan još nema obroka. Skeniraj barkod ili potraži namirnicu gore.</p>
        )}
      </section>

      {mikro.stavke.length ? (
        <section aria-labelledby="hrana-mikro" className="sekcija">
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center">
              <h2 id="hrana-mikro" className="text-base font-semibold">
                Vitamini i minerali
              </h2>
            </summary>
            <p className="mt-1 text-xs text-muted">
              Zbroj iz {mikro.saPodacima} od {mikro.ukupno} obroka koji imaju podatke. Ručni unos ih nema. Postotak je od EU
              referentne vrijednosti za odrasle.
            </p>
            <table className="mt-3 w-full text-sm">
              <thead className="sr-only">
                <tr>
                  <th scope="col">Nutrijent</th>
                  <th scope="col">Količina</th>
                  <th scope="col">Postotak preporuke</th>
                </tr>
              </thead>
              <tbody>
                {mikro.stavke.map((s) => (
                  <tr key={s.kod} className="border-b border-line">
                    <th scope="row" className="py-2 text-left font-normal text-muted">
                      {s.label}
                    </th>
                    <td className="py-2 text-right">
                      {iznos(s.iznos)} {s.jedinica}
                    </td>
                    <td className="w-16 py-2 text-right">{s.postotak === null ? '' : `${s.postotak} %`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      ) : null}

      <p className="mt-10 text-xs text-muted">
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
