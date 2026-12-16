'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { citaj, danas, obujam, pisi, zbrojiHranu, type Hrana, type Log, type Obrok } from '@/lib/store';
import { posalji, useSinkronizacija } from '@/lib/sync';
import { dnevniCiljevi } from '@/lib/profil';
import { Skener } from '@/lib/Skener';
import { nadjiProizvod, spremiNaUredjaj } from '@/lib/proizvodi';
import { spremiMojProizvod } from '@/lib/actions';
import { nazivNamirnice, traziNamirnice } from '@/src/domain/pretraga';
import { addDays } from '@/src/domain/dates';
import { CalendarDays, ChefHat, ChevronDown, ChevronLeft, ChevronRight, Copy, History, Pencil, PencilLine, Pill, Plus, ScanBarcode, Search, Target, Trash2, Utensils, X } from 'lucide-react';
import { Brojka, Gumb, Kartica, Ploca, Prsten, Traka } from '@/lib/ui';
import { imeIGrami, nedavno, nutrijentiDana, obrokIzNamirnice, promijeniKolicinu } from '@/src/domain/obrok';
import { GRAM, mjereZa, opisKolicine, pocetnaKolicina, prikazKolicine, uGrame, type Mjera } from '@/src/domain/mjere';
import { KolicinaPolje } from './KolicinaPolje';
import { useBaza } from './useBaza';
import { citajJela, spremiPopisJela } from '@/lib/jela';
import { Opis } from './Opis';
import { JELO_IZVOR, na100Jela, obrokIzJela, ukupnoGrama, type Jelo } from '@/src/domain/jela';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';
import { cijeliBroj, lokalizacija } from '@/src/domain/jezik';
import { toast } from 'sonner';
import { NUTRIJENT_EN } from '@/src/domain/nutrients';

type Izabran = { ime: string; na100: Record<string, number>; izvor?: string; opis?: string; kolicina?: string | null };
type RucniUnos = { ime: string; kcal: string; p: string; u: string; m: string };
type Deklaracija = { naziv: string; kcal: string; p: string; u: string; m: string; secer: string; sol: string };

const PRAZNO: RucniUnos = { ime: '', kcal: '', p: '', u: '', m: '' };
const PRAZNA_DEKLARACIJA: Deklaracija = { naziv: '', kcal: '', p: '', u: '', m: '', secer: '', sol: '' };

const br = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const decEn = (n: number) => String(Math.round(n * 10) / 10);
const decHr = (n: number) => decEn(n).replace('.', ',');

const recenica = (r: string) => (/[.!?]$/.test(r) ? r : `${r}.`);

export function HranaKlijent({ ai = false }: { ai?: boolean }) {
  const j = useJezik();
  const t = poruke(j).hrana;
  const l = lokalizacija(j);
  const tisuce = (n: number) => cijeliBroj(n, j);
  const iznos = (n: number) => n.toLocaleString(l, { maximumFractionDigits: n >= 10 ? 0 : n >= 1 ? 1 : 2 });
  const dec = (n: number) => (j === 'en' ? decEn(n) : decHr(n));
  const makro = (kcal: number, p: number, u: number, m: number) => t.makro(tisuce(kcal), dec(p), dec(u), dec(m));
  const [ciljevi, setCiljevi] = useState<{ trening: ReturnType<typeof dnevniCiljevi>; odmor: ReturnType<typeof dnevniCiljevi> }>({
    trening: null,
    odmor: null,
  });
  const danasnji = danas();
  const [datum, setDatum] = useState(danasnji);
  const [trenirano, setTrenirano] = useState(false);
  const [sve, setSve] = useState<Hrana>({});

  const { baza, greska: bazaGreska } = useBaza();
  const [trazi, setTrazi] = useState('');
  const [izabran, setIzabran] = useState<Izabran | null>(null);
  const [kolicina, setKolicina] = useState('100');
  const [mjera, setMjera] = useState<Mjera>(GRAM);
  const [dodaje, setDodaje] = useState(false);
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

  const [jela, setJela] = useState<Jelo[]>([]);

  const ucitaj = useCallback(() => {
    setSve(citaj<Hrana>('hrana'));
    setJela(citajJela());
    setCiljevi({ trening: dnevniCiljevi('training'), odmor: dnevniCiljevi('rest') });
  }, []);

  useEffect(() => {
    ucitaj();
  }, [ucitaj]);

  useSinkronizacija(ucitaj);

  // S Danas ("Upiši obrok") se ide ravno na upis. Sidro ne ide na server, pa radi i bez mreze.
  useEffect(() => {
    if (window.location.hash !== '#dodaj') return;
    setDodaje(true);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  useEffect(() => {
    if (izabran) gramaPolje.current?.focus();
  }, [izabran]);

  const cilj = trenirano ? ciljevi.trening : ciljevi.odmor;
  const obroci = useMemo(() => sve[datum] ?? [], [sve, datum]);
  const zbroj = useMemo(() => zbrojiHranu(obroci), [obroci]);
  const mikro = useMemo(() => nutrijentiDana(obroci), [obroci]);
  const zadnje = useMemo(() => nedavno(sve, 6), [sve]);
  const rezultati = useMemo(() => (baza ? traziNamirnice(baza, trazi, 8, j) : []), [baza, trazi, j]);
  // Namirnica iz baze se pokaze na jeziku aplikacije, kako god je upisana; ostalo kako je upisano.
  const poId = useMemo(() => new Map((baza ?? []).map((n) => [n.id, n])), [baza]);
  const prikazIme = (ime: string, izvor?: string | null) => {
    const n = izvor?.startsWith('baza:') ? poId.get(izvor.slice(5)) : undefined;
    return n ? nazivNamirnice(n, j) : ime;
  };

  const tj = poruke(j).jela;
  // Jelo ima mjeru porcija (cijelo jelo kako je slozeno) uz grame.
  const mjereObroka = (ime: string, izvor?: string | null, kol?: string | null): Mjera[] => {
    if (izvor?.startsWith(JELO_IZVOR)) {
      const jelo = jela.find((x) => x.id === izvor.slice(JELO_IZVOR.length));
      const g = jelo ? ukupnoGrama(jelo) : 0;
      return g > 0 ? [{ id: 'kom:porcija', naziv: tj.porcijaMjera(dec(g)), g }, GRAM] : [GRAM];
    }
    return mjereZa(ime, izvor, kol, j);
  };

  function spremiDan(lista: Obrok[]) {
    const sljedece = { ...sve, [datum]: lista };
    setSve(sljedece);
    pisi('hrana', sljedece);
    posalji('hrana', datum, lista);
  }

  function zatvoriDodaj() {
    setDodaje(false);
    // Kamera se ne smije vrtjeti iza zatvorene ploce.
    setSkener(false);
  }

  /** Upisano: ploca se makne da se vidi Pojedeno, a potvrda ostane na ekranu. */
  function upisano(tekst: string) {
    setPoruka(null);
    zatvoriDodaj();
    toast(tekst);
  }

  function izaberi(i: Izabran, g?: number) {
    const pocetak = pocetnaKolicina(mjereObroka(i.ime, i.izvor, i.kolicina), g);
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
    upisano(t.dodano(izabran.ime, opisKolicine(br(kolicina), mjera, j)));
    setIzabran(null);
    setTrazi('');
    setKolicina('100');
    setMjera(GRAM);
  }

  async function poBarkodu(kod: string) {
    setSkener(false);
    setPoruka(t.trazim);
    const ishod = await nadjiProizvod(kod, j);
    if (ishod.ok) {
      izaberi({
        ime: ishod.proizvod.ime,
        na100: ishod.proizvod.n,
        izvor: `barkod:${kod}`,
        opis: t.sPakiranja,
        kolicina: ishod.proizvod.kolicina,
      });
      setPoruka(recenica(t.pronadeno(ishod.proizvod.ime)));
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
    izaberi({ ime, na100: n, izvor: `barkod:${kod}`, opis: t.tvojUpis });
    setDeklaracija(PRAZNA_DEKLARACIJA);
    // Na racun ide u pozadini; bez mreze ostaje na uredjaju.
    const r = await spremiMojProizvod(kod, ime, JSON.stringify(n)).catch(() => null);
    setPoruka(r && 'ok' in r ? t.spremljenRacun : t.spremljenUredaj);
  }

  function dodajRucno() {
    if (!novi.ime.trim()) return;
    spremiDan([...obroci, { ime: novi.ime.trim().slice(0, 120), kcal: Math.round(br(novi.kcal)), p: br(novi.p), u: br(novi.u), m: br(novi.m) }]);
    setNovi(PRAZNO);
    setRucno(false);
    upisano(t.obrokDodan);
  }

  function obrisi(i: number) {
    const obrisan = obroci[i];
    const dan = datum;
    spremiDan(obroci.filter((_, k) => k !== i));
    setUredi(null);
    toast(t.obrisano(prikazIme(imeIGrami(obrisan).ime, obrisan.izvor)), {
      action: {
        label: t.vrati,
        onClick: () => {
          // Cita se svjeze: od brisanja se mozda nesto dodalo ili se gleda drugi dan.
          const sada = citaj<Hrana>('hrana');
          const lista = [...(sada[dan] ?? [])];
          lista.splice(Math.min(i, lista.length), 0, obrisan);
          const sljedece = { ...sada, [dan]: lista };
          setSve(sljedece);
          pisi('hrana', sljedece);
          posalji('hrana', dan, lista);
        },
      },
    });
  }

  function spremiKolicinu(i: number) {
    const g = uGrame(br(novaKolicina), novaMjera);
    if (g <= 0) return;
    spremiDan(obroci.map((o, k) => (k === i ? promijeniKolicinu(o, g) : o)));
    setUredi(null);
  }

  function kopirajJucer() {
    const d = new Date(`${datum}T12:00:00`);
    d.setDate(d.getDate() - 1);
    const iz = sve[danas(d)] ?? [];
    if (!iz.length) {
      setPoruka(t.prethodniPrazan);
      return;
    }
    // Dodaje na ono sto je vec upisano, nikad ne brise.
    spremiDan([...obroci, ...iz]);
    upisano(t.kopirano(iz.length));
  }

  const red = (label: string, gotovo: number, ciljano: number) => (
    <div key={label}>
      <div className="flex items-baseline justify-between text-[0.9375rem]">
        <span className="text-muted">{label}</span>
        <span>
          <span className="broj font-semibold">{Math.round(gotovo)}</span>
          <span className="text-muted">{t.odG(ciljano)}</span>
        </span>
      </div>
      <Traka className="mt-1.5" udio={ciljano ? gotovo / ciljano : 0} oznaka={label} kategorija="hrana" />
    </div>
  );

  const mjereIzabrane = izabran ? mjereObroka(izabran.ime, izabran.izvor, izabran.kolicina) : [GRAM];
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
            aria-label={t.prethodniDan}
          >
            <ChevronLeft aria-hidden="true" className="size-6" strokeWidth={2.4} />
          </button>
          <div className="flex min-w-0 flex-1 flex-col items-center">
            <label htmlFor="hrana-datum" className="flex items-center gap-1.5 text-[0.8125rem] text-muted">
              <CalendarDays aria-hidden="true" className="size-4 text-hrana-tekst" strokeWidth={2.2} />
              {datum === danasnji ? t.danas : datum === addDays(danasnji, -1) ? t.jucer : t.dan}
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
            aria-label={t.sljedeciDan}
          >
            <ChevronRight aria-hidden="true" className="size-6" strokeWidth={2.4} />
          </button>
        </div>
        {datum !== danasnji ? (
          <p className="mt-1 flex flex-wrap items-center justify-center gap-x-2 text-[0.8125rem] text-muted">
            {t.prosliDan}
            <button type="button" onClick={() => setDatum(danasnji)} className="veza">
              {t.natragNaDanas}
            </button>
          </p>
        ) : null}
      </div>

      <Kartica
        id="hrana-cilj"
        naslov={cilj ? t.ciljZaDan(trenirano) : t.cilj}
        kategorija="hrana"
        ikona={Target}
      >
        {cilj ? (
          <>
            <div className="flex items-center gap-4">
              <Prsten udio={cilj.kcal ? zbroj.kcal / cilj.kcal : 0} oznaka={t.kalorije} kategorija="hrana" velicina={76} debljina={9}>
                <span aria-hidden="true" className="broj text-[0.9375rem]">
                  {cilj.kcal ? Math.round((zbroj.kcal / cilj.kcal) * 100) : 0}%
                </span>
              </Prsten>
              <div>
                <Brojka vrijednost={tisuce(zbroj.kcal)} jedinica={t.odKcal(tisuce(cilj.kcal))} />
                <p className="mt-1 text-[0.9375rem] text-muted">
                  {cilj.kcal - zbroj.kcal >= 0
                    ? t.jos(tisuce(cilj.kcal - zbroj.kcal))
                    : t.preko(tisuce(zbroj.kcal - cilj.kcal))}
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {red(t.proteini, zbroj.p, cilj.proteinG)}
              {red(t.ugljikohidrati, zbroj.u, cilj.carbsG)}
              {red(t.masti, zbroj.m, cilj.fatG)}
            </div>
          </>
        ) : (
          <p className="text-[0.9375rem] text-muted">
            {t.ciljeviIzProfila}{' '}
            <a href="/profil" className="font-medium text-acc">
              {t.upisiTijelo}
            </a>
            .
          </p>
        )}
      </Kartica>

      <Kartica id="hrana-dan" naslov={t.pojedeno} kategorija="hrana" ikona={Utensils} desno={obroci.length ? `${tisuce(zbroj.kcal)} kcal` : undefined}>
        {obroci.length ? (
          <div className="-mx-1 overflow-x-auto">
            <table className="w-full border-collapse text-[0.9375rem]">
              <caption className="sr-only">{t.tablicaOpis}</caption>
              <thead>
                <tr className="text-[0.8125rem] text-muted">
                  <th scope="col" className="px-1 pb-1.5 text-left font-medium">
                    {t.namirnica}
                  </th>
                  <th scope="col" className="w-12 px-1 pb-1.5 text-right font-medium">
                    kcal
                  </th>
                  <th scope="col" className="w-11 px-1 pb-1.5 text-right font-medium">
                    <abbr title={t.naslovP} className="no-underline">
                      {t.kratkoP}
                    </abbr>
                  </th>
                  <th scope="col" className="w-11 px-1 pb-1.5 text-right font-medium">
                    <abbr title={t.naslovUH} className="no-underline">
                      {t.kratkoUH}
                    </abbr>
                  </th>
                  <th scope="col" className="w-11 px-1 pb-1.5 text-right font-medium">
                    <abbr title={t.naslovM} className="no-underline">
                      {t.kratkoM}
                    </abbr>
                  </th>
                </tr>
              </thead>
              <tbody>
                {obroci.map((o, i) => {
                  const { ime: upisano, g } = imeIGrami(o);
                  const ime = prikazIme(upisano, o.izvor);
                  const mjereStavke = mjereObroka(ime, o.izvor);
                  return (
                    <Fragment key={i}>
                      <tr className="border-t border-line align-top">
                        <th scope="row" className="px-1 py-2.5 text-left font-normal">
                          <span className="block font-medium">{ime}</span>
                          {g ? <span className="block text-[0.8125rem] text-muted">{prikazKolicine(g, ime, o.izvor, j)}</span> : null}
                          <span className="-mb-2 flex gap-x-4">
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
                                className="veza gap-1.5 text-[0.8125rem]"
                              >
                                <Pencil aria-hidden="true" className="size-3.5" strokeWidth={2.4} />
                                {t.kolicina}<span className="sr-only">{t.za(ime)}</span>
                              </button>
                            ) : null}
                            <button type="button" onClick={() => obrisi(i)} className="veza gap-1.5 text-[0.8125rem] text-opasno">
                              <Trash2 aria-hidden="true" className="size-3.5" strokeWidth={2.4} />
                              {t.obrisi}<span className="sr-only"> {ime}</span>
                            </button>
                          </span>
                        </th>
                        <td className="broj px-1 py-2.5 text-right">{tisuce(o.kcal)}</td>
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
                                  oznaka={t.novaKolicina(ime)}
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
                                {t.spremi}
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
                    {t.ukupno}
                  </th>
                  <td className="broj px-1 pt-2.5 text-right">{tisuce(zbroj.kcal)}</td>
                  <td className="broj px-1 pt-2.5 text-right">{dec(zbroj.p)}</td>
                  <td className="broj px-1 pt-2.5 text-right">{dec(zbroj.u)}</td>
                  <td className="broj px-1 pt-2.5 text-right">{dec(zbroj.m)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <p className="text-[0.9375rem] text-muted">{t.nemaObroka}</p>
        )}
      </Kartica>

      {mikro.stavke.length ? (
        <section aria-labelledby="hrana-mikro" className="kartica">
          <details className="group">
            <summary className="-my-2 flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
              <h2 id="hrana-mikro" className="flex items-center gap-1.5 text-[0.9375rem] font-semibold text-hrana-tekst">
                <Pill aria-hidden="true" className="size-[1.125rem]" strokeWidth={2.4} />
                {t.vitamini}
              </h2>
              <ChevronDown aria-hidden="true" className="size-4 text-muted transition-transform group-open:rotate-180" strokeWidth={2.6} />
            </summary>
            <p className="mt-3 text-[0.8125rem] text-muted">
              {t.mikroOpis(mikro.saPodacima, mikro.ukupno)}
            </p>
            <table className="mt-2 w-full text-[0.9375rem]">
              <thead className="sr-only">
                <tr>
                  <th scope="col">{t.nutrijent}</th>
                  <th scope="col">{t.kolicina}</th>
                  <th scope="col">{t.postotak}</th>
                </tr>
              </thead>
              <tbody>
                {mikro.stavke.map((s) => (
                  <tr key={s.kod} className="border-t border-line">
                    <th scope="row" className="py-2 text-left font-normal">
                      {j === 'en' ? (NUTRIJENT_EN[s.kod] ?? s.label) : s.label}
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
        {t.izvori1}{' '}
        <a href="https://ciqual.anses.fr" className="underline" rel="noopener noreferrer" target="_blank">
          ANSES CIQUAL 2020
        </a>
        {t.izvori2}{' '}
        <a href="https://world.openfoodfacts.org" className="underline" rel="noopener noreferrer" target="_blank">
          Open Food Facts
        </a>
        {t.izvori3}
      </p>

      {/* Gumb je uvijek pri ruci, a Pojedeno ostaje odmah ispod cilja. */}
      <div aria-hidden="true" className="h-14" />
      <div className="dodaj-hranu bez-ispisa pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-4 md:bottom-4">
        <div className="mx-auto flex max-w-[39rem] justify-end">
          <Gumb ikona={Plus} onClick={() => setDodaje(true)} aria-haspopup="dialog" className="pointer-events-auto shadow-[0_8px_32px_var(--color-sjena)]">
            {t.dodajHranu}
          </Gumb>
        </div>
      </div>

      <Ploca
        otvoreno={dodaje}
        onZatvori={zatvoriDodaj}
        naslov={t.dodajHranu}
        opis={datum === danasnji ? undefined : t.prosliDan}
        zatvori={t.zatvori}
      >
      <Kartica>
        <Opis
          baza={baza}
          ai={ai}
          onDodaj={(novi, p) => {
            spremiDan([...obroci, ...novi]);
            upisano(p);
          }}
          onJelo={(jelo, p) => {
            const lista = [...jela, jelo];
            setJela(lista);
            void spremiPopisJela(lista);
            spremiDan([...obroci, obrokIzJela(jelo)]);
            upisano(p);
          }}
        />
        <hr className="my-5 border-line" />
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
          {skener ? t.zatvoriSkener : t.skeniraj}
        </Gumb>

        {skener ? <Skener onKod={(kod) => void poBarkodu(kod)} onZatvori={() => setSkener(false)} /> : null}

        <label htmlFor="hrana-trazi" className="oznaka mt-5 block">
          {t.potrazi}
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
            placeholder={t.primjer}
            aria-describedby="hrana-trazi-p"
            className="w-full min-w-0 bg-transparent outline-none"
          />
        </div>
        <p id="hrana-trazi-p" className="mt-1.5 text-[0.8125rem] text-muted">
          {bazaGreska
            ? t.bazaPala
            : baza
              ? t.bazaBroj(baza.length.toLocaleString(l))
              : t.bazaUcitava}
        </p>

        {trazi.trim().length >= 2 && baza && !izabran ? (
          rezultati.length ? (
            <ul className="popis mt-2" aria-label={t.rezultati}>
              {rezultati.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      izaberi({ ime: nazivNamirnice(s, j), na100: s.n, izvor: `baza:${s.id}`, opis: t.na100 });
                      setTrazi(nazivNamirnice(s, j));
                    }}
                    className={redNamirnice}
                  >
                    <span className="min-w-0">{nazivNamirnice(s, j)}</span>
                    <span className="text-[0.8125rem] text-muted">
                      {makro(s.n.kcal ?? 0, s.n.protein_g ?? 0, s.n.carbs_g ?? 0, s.n.fat_g ?? 0)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[0.9375rem] text-muted">{t.nemaNamirnice}</p>
          )
        ) : null}

        {!trazi.trim() && !izabran && !skener ? (
          <div className="mt-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[0.8125rem] font-semibold text-muted">{tj.mojaJela}</h3>
              {jela.length ? (
                <a href="/hrana/jela" className="veza -my-2 text-[0.8125rem]">
                  {tj.urediJela}
                </a>
              ) : null}
            </div>
            <ul className="mt-2 flex flex-wrap gap-2" aria-label={tj.mojaJela}>
              {jela.slice(0, 8).map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    onClick={() =>
                      izaberi({ ime: x.naziv, na100: na100Jela(x), izvor: `${JELO_IZVOR}${x.id}`, opis: tj.sastojaka(x.sastojci.length) })
                    }
                    className="cip max-w-[16rem] gap-1.5"
                  >
                    <ChefHat aria-hidden="true" className="size-4 shrink-0 text-muted" strokeWidth={2.2} />
                    <span className="truncate">{x.naziv}</span>
                  </button>
                </li>
              ))}
              <li>
                <a href="/hrana/jela?novo=1" className="cip gap-1.5">
                  <Plus aria-hidden="true" className="size-4 shrink-0 text-muted" strokeWidth={2.2} />
                  {tj.napravi}
                </a>
              </li>
            </ul>
          </div>
        ) : null}

        {!trazi.trim() && !izabran && !skener && zadnje.length ? (
          <div className="mt-4">
            <h3 className="text-[0.8125rem] font-semibold text-muted">{t.nedavno}</h3>
            <ul className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" aria-label={t.nedavno}>
              {zadnje.map((z) => (
                <li key={z.izvor ?? z.ime} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => izaberi({ ime: prikazIme(z.ime, z.izvor), na100: z.na100, izvor: z.izvor }, z.g)}
                    className="cip max-w-[16rem] gap-1.5"
                    title={t.zadnje(prikazKolicine(z.g, prikazIme(z.ime, z.izvor), z.izvor, j))}
                  >
                    <History aria-hidden="true" className="size-4 shrink-0 text-muted" strokeWidth={2.2} />
                    <span className="truncate">{prikazIme(z.ime, z.izvor)}</span>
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
                oznaka={t.kolicina}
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
                {t.dodajUDan}
              </Gumb>
              <Gumb
                varijanta="sporedni"
                onClick={() => {
                  setIzabran(null);
                  setTrazi('');
                }}
              >
                {t.odustani}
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
              {t.nemaUBazi(nepoznat)}
            </p>
            <div className="col-span-2 sm:col-span-3">
              <label htmlFor="dekl-naziv" className="oznaka">
                {t.naziv}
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
                ['kcal', t.energija],
                ['p', t.bjelancevine],
                ['u', t.ugljikohidratiG],
                ['m', t.mastiG],
                ['secer', t.seceri],
                ['sol', t.sol],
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
                {t.spremiProizvod}
              </Gumb>
              <Gumb varijanta="sporedni" onClick={() => setNepoznat(null)}>
                {t.odustani}
              </Gumb>
            </div>
          </form>
        ) : null}

        <p role="status" className="mt-2 text-[0.9375rem] text-muted">
          {poruka ?? ''}
        </p>

        <div className="mt-2 flex flex-wrap gap-x-5 border-t border-line pt-1">
          <Gumb varijanta="tekst" ikona={PencilLine} onClick={() => setRucno(!rucno)} aria-expanded={rucno}>
            {rucno ? t.zatvoriRucno : t.rucno}
          </Gumb>
          <Gumb varijanta="tekst" ikona={Copy} onClick={kopirajJucer} className="whitespace-nowrap">
            {t.prethodni}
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
                {t.staSiJeo}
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
                ['kcal', t.kalorijeKcal],
                ['p', t.proteiniG],
                ['u', t.ugljikohidratiG],
                ['m', t.mastiG],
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
              {t.dodaj}
            </Gumb>
          </form>
        ) : null}
      </Kartica>
      </Ploca>
    </>
  );
}
