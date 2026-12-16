'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ListChecks, Play, Timer, Trash2 } from 'lucide-react';
import { Gumb, Kartica, Prsten, Zaglavlje, cn } from '@/lib/ui';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';
import { lokalizacija, type Jezik } from '@/src/domain/jezik';
import type { ExerciseMedia } from '@/lib/exercises';
import { Nav } from '@/lib/Nav';
import { citaj as citajSpremljeno, danas, obujam, pisi, type Log as StoreLog } from '@/lib/store';
import { posalji, useSinkronizacija } from '@/lib/sync';
import { rekord, sazetak, zadnji } from '@/lib/povijest';
import { citajVlastiti, spremiSlike, vlastitiProgram } from '@/lib/vlastiti';
import { useBazaVjezbi } from '@/lib/useBazaVjezbi';
import { DvijeFaze } from '@/lib/DvijeFaze';
import { obrisiTreningSVremenske, zapisiTreningNaVremensku } from '@/lib/actions';
import { minuteIzmedju, minuteVjezbi, noviRekordi, obujamKljuca, stoNedostaje, type VrijemeTreninga } from '@/src/domain/sesija';
import { prikaziDatum } from '@/src/domain/dates';
import { nazivMisica } from '@/src/domain/programs';
import { oblikSerija } from '@/src/domain/izvjestaj';
import { odmorSekundi, prijedlog, sljedeciDan, zatvoriZaboravljene, type Prijedlog } from '@/src/domain/plan';

export type Vjezba = {
  name: string;
  muscle: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  rirTarget: number;
  incrementKg: number;
  media: ExerciseMedia | null;
};

export type Dan = { key: string; name: string; focus: string[]; exercises: Vjezba[] };
export type Program = { id: string; name: string; summary: string; daysPerWeek: number; days: Dan[] };

type SetLog = { kg: string; reps: string; gotov: boolean };
type Log = Record<string, Record<string, Record<string, SetLog[]>>>;

const VRIJEME = 'forma:vrijeme';

type Vrijeme = VrijemeTreninga;
type SvaVremena = Record<string, Record<string, Vrijeme>>;

function citajVremena(): SvaVremena {
  try {
    return JSON.parse(localStorage.getItem(VRIJEME) ?? '{}') as SvaVremena;
  } catch {
    return {};
  }
}

// Trening zavrsi pa salje na vremensku. Ako mreze nema, salje se pri prvom
// sljedecem otvaranju, jer se u localStorage pamti sto je vec poslano.
const VREMENSKA = 'forma:vremenska';

function posaljiNaVremensku(datum: string, kljuc: string, v: Vrijeme) {
  if (!v.do) return;
  const oznaka = `${datum}:${kljuc}:${v.do}`;
  if (localStorage.getItem(VREMENSKA) === oznaka) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const vjezbe = Object.entries(v.vjezbe ?? {})
    .filter(([, t]) => t.od && t.do)
    .map(([ime, t]) => ({ ime, od: t.od, do: t.do as string }));

  zapisiTreningNaVremensku({ datum, kljuc, od: v.od, do: v.do, vjezbe })
    .then((r) => {
      if ('ok' in r && r.ok) localStorage.setItem(VREMENSKA, oznaka);
    })
    .catch(() => {
      // Bez mreze, probaj opet sljedeci put.
    });
}

// Obrisani treninzi koje treba maknuti i s vremenske crte kad mreza dopusti.
const BRISANJA = 'forma:brisanja-treninga';

function citajBrisanja(): { datum: string; kljuc: string }[] {
  try {
    return JSON.parse(localStorage.getItem(BRISANJA) ?? '[]') as { datum: string; kljuc: string }[];
  } catch {
    return [];
  }
}

async function obrisiNaServeru(datum: string, kljuc: string) {
  const ostalo = citajBrisanja().filter((b) => !(b.datum === datum && b.kljuc === kljuc));
  try {
    const r = await obrisiTreningSVremenske(datum, kljuc);
    if ('ok' in r && r.ok) {
      localStorage.setItem(BRISANJA, JSON.stringify(ostalo));
      return;
    }
  } catch {
    // Bez mreze: ostaje na popisu za sljedeci put.
  }
  localStorage.setItem(BRISANJA, JSON.stringify([...ostalo, { datum, kljuc }]));
}

function pisiVremena(v: SvaVremena) {
  localStorage.setItem(VRIJEME, JSON.stringify(v));
}

// Trajanje treninga za prikaz: m:ss do jednog sata, dalje h:mm:ss.
function trajanje(od: string, do_: string | null) {
  const sek = Math.max(0, Math.round(((do_ ? new Date(do_).getTime() : Date.now()) - new Date(od).getTime()) / 1000));
  const h = Math.floor(sek / 3600);
  const m = Math.floor((sek % 3600) / 60);
  const s = sek % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

const velikoSlovo = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// Decimalni zarez za hrvatski, tocka za engleski; jezik se postavi pri prikazu.
let jezikPrikaza: Jezik = 'hr';
const brojTekst = (n: number) => (jezikPrikaza === 'en' ? String(n) : String(n).replace('.', ','));

const minTekst = (m: number) => (m > 0 ? `${m} min` : poruke(jezikPrikaza).trening.manjeOdMinute);

// Rucno izabran dan vrijedi samo taj dan; sutra Forma opet nudi sljedeci po redu.
const IZABRAN_DAN = 'forma:dan';

function izabranDanas(programId: string, datum: string): string | null {
  try {
    const z = JSON.parse(localStorage.getItem(IZABRAN_DAN) ?? 'null') as { datum?: string; program?: string; dan?: string } | null;
    return z && z.datum === datum && z.program === programId && z.dan ? z.dan : null;
  } catch {
    return null;
  }
}

const oznakaVjezbe = (v: { name: string }) => v.name.replace(/\W+/g, '-');
const poljeSeta = (v: { name: string }, i: number, polje: 'kg' | 'reps') => `set-${oznakaVjezbe(v)}-${i}-${polje}`;

const mmss = (sek: number) => `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, '0')}`;

const citaj = () => citajSpremljeno<Log>('log');

export function Sesija({ programi: ugradjeni }: { programi: Program[] }) {
  const j = useJezik();
  jezikPrikaza = j;
  const t = poruke(j).trening;
  const [custom, setCustom] = useState<Program | null>(null);
  const programi = useMemo(
    () => [...ugradjeni.filter((p) => p.id !== 'custom'), custom].filter(Boolean) as Program[],
    [ugradjeni, custom],
  );

  const [programId, setProgramId] = useState(programi[0]?.id ?? 'ppl');
  const [danKey, setDanKey] = useState(programi[0]?.days[0]?.key ?? 'push');
  const [log, setLog] = useState<Log>({});
  const [vremena, setVremena] = useState<SvaVremena>({});
  const [otvorena, setOtvorena] = useState<string | null>(null);
  const [poRedu, setPoRedu] = useState(false);
  const [odmor, setOdmor] = useState<{ kraj: number; ukupno: number } | null>(null);
  const [sada, setSada] = useState(() => Date.now());
  const datum = useMemo(danas, []);
  const kasnije = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vremenaRef = useRef<SvaVremena>({});

  const ucitaj = useCallback(() => {
    setLog(citaj());
    setVremena(citajVremena());
    // Novi objekt samo kad se program stvarno promijenio, inace bi se popis
    // programa i izbor dana vrtjeli ukrug na svakom ucitavanju.
    const c = vlastitiProgram(j);
    setCustom((prije) => (JSON.stringify(prije) === JSON.stringify(c) ? prije : c));
  }, [j]);

  useEffect(() => {
    ucitaj();
  }, [ucitaj]);

  // Dan za danas: rucno izabran danas, inace sljedeci po redu iza zadnjeg treninga.
  const danZa = useCallback(
    (p: Program) => {
      const keys = p.days.map((d) => d.key);
      const rucno = izabranDanas(p.id, datum);
      if (rucno && keys.includes(rucno)) return { dan: rucno, poRedu: false };
      return { dan: sljedeciDan(citaj(), p.id, keys, datum) || keys[0], poRedu: true };
    },
    [datum],
  );

  useEffect(() => {
    const p = localStorage.getItem('forma:program');
    const izabran = programi.find((x) => x.id === p) ?? programi[0];
    if (!izabran) return;
    const z = danZa(izabran);
    setProgramId(izabran.id);
    setDanKey(z.dan);
    setPoRedu(z.poRedu);
  }, [programi, danZa]);

  // Trening ostavljen upaljen zatvara se sam nakon 90 minuta bez aktivnosti,
  // ili kad je s prethodnog dana. Kraj je zadnja aktivnost.
  useEffect(() => {
    const provjeri = () => {
      const zatvoreno = zatvoriZaboravljene(citajVremena(), new Date(), datum);
      if (!zatvoreno) return;
      pisiVremena(zatvoreno);
      setVremena(zatvoreno);
      for (const [d, treninzi] of Object.entries(zatvoreno)) {
        for (const [k, v] of Object.entries(treninzi)) if (v.do) posaljiNaVremensku(d, k, v);
      }
    };
    provjeri();
    const t = setInterval(provjeri, 60_000);
    document.addEventListener('visibilitychange', provjeri);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', provjeri);
    };
  }, [datum]);

  // Odmor izmedju serija broji od kraja, pa radi i kad mobitel stisa timere u pozadini.
  useEffect(() => {
    if (!odmor) return;
    const t = setInterval(() => setSada(Date.now()), 250);
    return () => clearInterval(t);
  }, [odmor]);

  // Zadnji odmor ostaje prikazan dok traka klizi van, da ne ostane prazna.
  const zadnjiOdmor = useRef(odmor);
  if (odmor) zadnjiOdmor.current = odmor;
  const trakaOdmora = odmor ?? zadnjiOdmor.current;
  const ostaloOdmora = trakaOdmora ? Math.max(0, Math.ceil((trakaOdmora.kraj - sada) / 1000)) : 0;
  const odmorGotov = odmor !== null && ostaloOdmora === 0;

  useEffect(() => {
    if (!odmorGotov) return;
    navigator.vibrate?.([200, 100, 200]);
    const t = setTimeout(() => setOdmor(null), 8000);
    return () => clearTimeout(t);
  }, [odmorGotov]);

  useSinkronizacija(ucitaj);

  const program = programi.find((p) => p.id === programId) ?? programi[0];
  const dan = program.days.find((d) => d.key === danKey) ?? program.days[0];
  const kljuc = `${program.id}:${dan.key}`;

  // Vlastiti program nosi samo oznaku vjezbe; upute su u bazi vjezbi.
  const { baza: bazaVjezbi } = useBazaVjezbi(program.id === 'custom');
  const upute = (v: Vjezba) => (v.media?.cues.length ? v.media.cues : (bazaVjezbi?.find((x) => x.id === v.media?.id)?.u ?? []));

  // Slike vlastitog programa spreme se unaprijed, i na uredjaju na koji je stigao s racuna.
  useEffect(() => {
    if (custom && navigator.onLine) void spremiSlike(citajVlastiti());
  }, [custom]);

  vremenaRef.current = vremena;
  const vrijeme = vremena[datum]?.[kljuc] ?? null;

  function postaviVrijeme(novo: Vrijeme | null) {
    const sva = { ...citajVremena() };
    const zaDan = { ...(sva[datum] ?? {}) };
    if (novo) zaDan[kljuc] = novo;
    else delete zaDan[kljuc];
    sva[datum] = zaDan;
    pisiVremena(sva);
    setVremena(sva);
  }

  /** Zadnja aktivnost na upaljenom treningu, za samozatvaranje. */
  function oznaciAktivnost() {
    const sva = citajVremena();
    const ses = sva[datum]?.[kljuc];
    if (!ses || ses.do) return;
    sva[datum] = { ...sva[datum], [kljuc]: { ...ses, akt: new Date().toISOString() } };
    pisiVremena(sva);
    vremenaRef.current = sva;
  }

  function nastaviTrening() {
    if (!vrijeme) return;
    postaviVrijeme({ ...vrijeme, do: null });
  }

  // Otvaranje vjezbe upravlja satom: nova vjezba zatvara prethodnu.
  function otvoriVjezbu(v: Vjezba) {
    const zatvori = otvorena === v.name;
    setOtvorena(zatvori ? null : v.name);
    setNedostaje(null);
    const sva = citajVremena();
    const ses = sva[datum]?.[kljuc];
    const sada = new Date().toISOString();
    if (!ses) {
      // Prvi dodir s vjezbom pokrece i trening i sat te vjezbe.
      if (zatvori) return;
      postaviVrijeme({ od: sada, do: null, vjezbe: { [v.name]: { od: sada, do: null } } });
      return;
    }
    if (ses.do) return;
    const vj = { ...(ses.vjezbe ?? {}) };
    ses.akt = sada;
    if (zatvori) {
      if (vj[v.name] && !vj[v.name].do) vj[v.name] = { ...vj[v.name], do: sada };
    } else {
      for (const [ime, t] of Object.entries(vj)) if (!t.do) vj[ime] = { ...t, do: sada };
      if (!vj[v.name]) vj[v.name] = { od: sada, do: null };
    }
    postaviVrijeme({ ...ses, vjezbe: vj });
  }

  const [potvrdaBrisanja, setPotvrdaBrisanja] = useState(false);
  const [nedostaje, setNedostaje] = useState<{ vjezba: string; set: number; sto: ('kg' | 'reps')[] } | null>(null);

  /** Brise trening ovog dana: sat, serije i zapis na vremenskoj crti. */
  function obrisiTrening() {
    postaviVrijeme(null);
    const noviLog = { ...log, [datum]: { ...(log[datum] ?? {}) } };
    delete noviLog[datum][kljuc];
    setLog(noviLog);
    pisi('log', noviLog);
    if (kasnije.current) clearTimeout(kasnije.current);
    posalji('log', datum, noviLog[datum]);
    if (localStorage.getItem(VREMENSKA)?.startsWith(`${datum}:${kljuc}:`)) localStorage.removeItem(VREMENSKA);
    setOtvorena(null);
    setOdmor(null);
    setPotvrdaBrisanja(false);
    void obrisiNaServeru(datum, kljuc);
  }

  // Brisanja koja nisu stigla do servera salju se kad se mreza vrati.
  useEffect(() => {
    const ponovi = () => {
      for (const b of citajBrisanja()) void obrisiNaServeru(b.datum, b.kljuc);
    };
    ponovi();
    window.addEventListener('online', ponovi);
    return () => window.removeEventListener('online', ponovi);
  }, []);

  function zavrsiTrening() {
    const sva = citajVremena();
    const ses = sva[datum]?.[kljuc];
    if (!ses || ses.do) return;
    const sada = new Date().toISOString();
    const vj = { ...(ses.vjezbe ?? {}) };
    for (const [ime, t] of Object.entries(vj)) if (!t.do) vj[ime] = { ...t, do: sada };
    const novo = { ...ses, do: sada, vjezbe: vj };
    postaviVrijeme(novo);
    setOtvorena(null);
    setOdmor(null);
    posaljiNaVremensku(datum, kljuc, novo);
  }

  // Zavrsen trening koji nije otisao na vremensku salje se kad se mreza vrati.
  useEffect(() => {
    const posalji = () => {
      const sva = citajVremena();
      const ses = sva[datum]?.[kljuc];
      if (ses?.do) posaljiNaVremensku(datum, kljuc, ses);
    };
    if (vrijeme?.do) posalji();
    window.addEventListener('online', posalji);
    return () => window.removeEventListener('online', posalji);
  }, [datum, kljuc, vrijeme]);

  // Sat kuca samo dok trening traje.
  useEffect(() => {
    if (!vrijeme || vrijeme.do) return;
    const t = setInterval(() => setVremena(citajVremena()), 1000);
    return () => clearInterval(t);
  }, [vrijeme]);

  function spremi(novi: Log) {
    setLog(novi);
    pisi('log', novi);
    if (kasnije.current) clearTimeout(kasnije.current);
    kasnije.current = setTimeout(() => posalji('log', datum, novi[datum] ?? {}), 900);
  }

  function setovi(v: Vjezba): SetLog[] {
    return log[datum]?.[kljuc]?.[v.name] ?? Array.from({ length: v.sets }, () => ({ kg: '', reps: '', gotov: false }));
  }

  // Prijedlog i zadnji put za vjezbu: iz njih su placeholderi i ono sto kvacica upise.
  // Kad zadnjeg puta nema, vrijedi prethodni set od danas, da se iste brojke ne tipkaju triput.
  function zadano(v: Vjezba, i: number, pr: Prijedlog | null, prije: ReturnType<typeof zadnji>, lista: SetLog[]) {
    const prethodni = lista.slice(0, i).reverse();
    const kg = pr?.kg != null ? brojTekst(pr.kg) : (prije?.setovi[i]?.kg || prije?.setovi.at(-1)?.kg || prethodni.find((s) => s.kg)?.kg || '');
    const reps =
      pr && (pr.akcija === 'add_weight' || pr.akcija === 'reduce')
        ? String(pr.reps)
        : (prije?.setovi[i]?.reps || prije?.setovi.at(-1)?.reps || prethodni.find((s) => s.reps)?.reps || '');
    return { kg, reps };
  }

  function promijeni(v: Vjezba, i: number, polje: keyof SetLog, vrijednost: string | boolean) {
    const novi: Log = structuredClone(log);
    const d = (novi[datum] ??= {});
    const s = (d[kljuc] ??= {});
    const lista = (s[v.name] ??= Array.from({ length: v.sets }, () => ({ kg: '', reps: '', gotov: false })));
    lista[i] = { ...lista[i], [polje]: vrijednost };

    // Kvacica na praznom setu upise ono sto pise u sivom: prijedlog ili zadnji put.
    if (polje === 'gotov' && vrijednost === true) {
      const prije = zadnji(log as StoreLog, v.name, datum);
      const z = zadano(v, i, prijedlog(prije?.setovi ?? null, v), prije, lista);
      if (lista[i].kg === '' && z.kg) lista[i].kg = z.kg;
      if (lista[i].reps === '' && z.reps) lista[i].reps = z.reps;

      // Set bez brojki izgledao bi gotov, a izvjestaj ga ne bi vidio: prvo se traze brojke.
      const sto = stoNedostaje(lista[i], v.incrementKg > 0);
      if (sto.length) {
        setNedostaje({ vjezba: v.name, set: i, sto });
        document.getElementById(poljeSeta(v, i, sto[0]))?.focus();
        return;
      }
    }
    setNedostaje(null);
    spremi(novi);

    // Prva kvačica pokreće sat, da ne moraš misliti na gumb.
    if (polje === 'gotov' && vrijednost === true && !vremenaRef.current[datum]?.[kljuc]) {
      const sada = new Date().toISOString();
      postaviVrijeme({ od: sada, do: null, vjezbe: { [v.name]: { od: sada, do: null } }, akt: sada });
    } else {
      oznaciAktivnost();
    }

    // Odmor krece nakon gotovog seta, osim nakon zadnjeg seta treninga.
    if (polje === 'gotov') {
      const sviGotovi = dan.exercises.every((x) => {
        const l = x.name === v.name ? lista : setovi(x);
        return l.every((y) => y.gotov);
      });
      if (vrijednost === true && !sviGotovi) {
        const sek = odmorSekundi(v.repsMax);
        setSada(Date.now());
        setOdmor({ kraj: Date.now() + sek * 1000, ukupno: sek });
      } else if (vrijednost === false) {
        setOdmor(null);
      }
    }
  }

  // Obrisane brojke u gotovom setu: kvacica pada, inace bi set opet bio gotov bez podataka.
  function provjeriSet(v: Vjezba, i: number, s: SetLog) {
    if (!s.gotov) return;
    const sto = stoNedostaje(s, v.incrementKg > 0);
    if (!sto.length) return;
    promijeni(v, i, 'gotov', false);
    setNedostaje({ vjezba: v.name, set: i, sto });
  }

  function upisiPrijedlog(v: Vjezba, kg: number) {
    const novi: Log = structuredClone(log);
    const d = (novi[datum] ??= {});
    const s = (d[kljuc] ??= {});
    const lista = (s[v.name] ??= Array.from({ length: v.sets }, () => ({ kg: '', reps: '', gotov: false })));
    s[v.name] = lista.map((x) => (x.gotov || x.kg !== '' ? x : { ...x, kg: brojTekst(kg) }));
    spremi(novi);
    oznaciAktivnost();
  }

  const ukupno = dan.exercises.reduce((n, v) => n + v.sets, 0);
  const gotovo = dan.exercises.reduce((n, v) => n + setovi(v).filter((s) => s.gotov).length, 0);
  const imaSerija = Object.values(log[datum]?.[kljuc] ?? {}).some((l) => l.some((x) => x.gotov || x.kg || x.reps));
  const vol = useMemo(() => obujam(log as StoreLog, datum), [log, datum]);

  return (
    <main className="stranica">
      <Nav />

      <section aria-labelledby="dan-naslov">
        <Zaglavlje
          naslov={<span id="dan-naslov">{dan.name}</span>}
          opis={
            <>
              {velikoSlovo(dan.focus.map((m) => nazivMisica(m, j)).join(', '))}
              {poRedu ? t.naRedu : ''}
            </>
          }
        />

        <div role="group" aria-label={t.danPrograma} className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {program.days.map((d) => (
            <button
              key={d.key}
              type="button"
              aria-pressed={d.key === dan.key}
              onClick={() => {
                setDanKey(d.key);
                setPoRedu(false);
                setOtvorena(null);
                localStorage.setItem(IZABRAN_DAN, JSON.stringify({ datum, program: program.id, dan: d.key }));
              }}
              className="cip"
            >
              {d.name}
            </button>
          ))}
        </div>

        <div className="kartica flex flex-wrap items-center gap-4">
          <Prsten udio={ukupno ? gotovo / ukupno : 0} oznaka={t.gotovoOd(gotovo, ukupno)} kategorija="trening" velicina={60} debljina={7}>
            <span aria-hidden="true" className="broj text-[0.875rem]">
              {gotovo}/{ukupno}
            </span>
          </Prsten>
          <div className="min-w-0 flex-1">
            <p className="text-[0.9375rem] text-muted">
              {t.datumSerije(prikaziDatum(datum), gotovo, ukupno, oblikSerija(ukupno))}
            </p>
            {vrijeme ? (
              <p className="broj text-[1.5rem] leading-tight" aria-live="off">
                {vrijeme.do ? t.trajanje(trajanje(vrijeme.od, vrijeme.do)) : t.traje(trajanje(vrijeme.od, null))}
              </p>
            ) : (
              <p className="text-[1.0625rem] font-semibold">{t.satKrene}</p>
            )}
          </div>
          <div className="w-full">
            {vrijeme ? (
              vrijeme.do ? (
                <Gumb varijanta="sporedni" sirina="puna" onClick={nastaviTrening}>
                  {t.nastavi}
                </Gumb>
              ) : (
                <Gumb sirina="puna" onClick={zavrsiTrening}>
                  {t.zavrsi}
                </Gumb>
              )
            ) : (
              <Gumb sirina="puna" ikona={Play} onClick={() => postaviVrijeme({ od: new Date().toISOString(), do: null })}>
                {t.pocni}
              </Gumb>
            )}
          </div>
          {vrijeme || imaSerija ? (
            <div className="w-full">
              {potvrdaBrisanja ? (
                <div className="rounded-md border border-line p-3" role="group" aria-labelledby="brisanje-pitanje">
                  <p id="brisanje-pitanje" className="text-[0.9375rem]">
                    {t.obrisatiPitanje(prikaziDatum(datum))}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <Gumb varijanta="opasni" onClick={obrisiTrening} className="flex-1">
                      {t.obrisi}
                    </Gumb>
                    <Gumb varijanta="sporedni" onClick={() => setPotvrdaBrisanja(false)} className="flex-1">
                      {t.odustani}
                    </Gumb>
                  </div>
                </div>
              ) : (
                <Gumb varijanta="tekst" ikona={Trash2} onClick={() => setPotvrdaBrisanja(true)} className="text-opasno">
                  {t.obrisiTrening}
                </Gumb>
              )}
            </div>
          ) : null}
          {vrijeme?.do ? (
            <div className="w-full">
              <Sažetak log={log} datum={datum} kljuc={kljuc} vrijeme={vrijeme} j={j} />
            </div>
          ) : null}
        </div>
      </section>

      <ol className="kartica popis py-0" aria-label={t.vjezbe}>
        {dan.exercises.map((v) => {
          const otv = otvorena === v.name;
          const lista = setovi(v);
          const zavrseno = lista.filter((s) => s.gotov).length;
          const prije = zadnji(log as StoreLog, v.name, datum);
          const pr = rekord(log as StoreLog, v.name);
          const danas = prijedlog(prije?.setovi ?? null, v);
          const vVrijeme = vrijeme?.vjezbe?.[v.name] ?? null;
          const sviGotovi = zavrseno === v.sets;

          return (
            <li key={v.name}>
              <button
                type="button"
                onClick={() => otvoriVjezbu(v)}
                aria-expanded={otv}
                aria-controls={`vjezba-${oznakaVjezbe(v)}`}
                className="flex w-full items-center gap-3.5 py-3 text-left active:opacity-60"
              >
                {v.media ? (
                  <img
                    src={v.media.images[0]}
                    alt=""
                    width={56}
                    height={56}
                    className="size-14 shrink-0 rounded-sm bg-white object-cover"
                  />
                ) : (
                  <span className="size-14 shrink-0 rounded-sm bg-fill" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{v.name}</span>
                  <span className="mt-0.5 block text-[0.875rem] text-muted">
                    {t.opisVjezbe(v.sets, oblikSerija(v.sets), v.repsMin, v.repsMax, nazivMisica(v.muscle, j))}
                  </span>
                  <span className="mt-0.5 block truncate text-[0.875rem] text-muted">
                    {prije ? t.zadnjiPut(prikaziDatum(prije.datum), sazetak(prije)) : t.prviPut}
                    {pr ? t.rekord(brojTekst(pr.kg), pr.reps) : ''}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-right text-[0.875rem]">
                  <span>
                    <span className={cn('block broj', sviGotovi ? 'text-trening-tekst' : 'text-muted')}>
                      <span className="sr-only">{t.gotovo} </span>
                      {zavrseno}/{v.sets}
                    </span>
                    {vVrijeme ? (
                      <span className="mt-0.5 block text-[0.75rem] tabular-nums text-muted">
                        {vVrijeme.do ? minTekst(minuteIzmedju(vVrijeme.od, vVrijeme.do)) : trajanje(vVrijeme.od, null)}
                      </span>
                    ) : null}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn('size-4 text-muted opacity-60 transition-transform', otv && 'rotate-180')}
                    strokeWidth={2.6}
                  />
                </span>
              </button>

              {otv ? (
                <div id={`vjezba-${oznakaVjezbe(v)}`} className="pojava pb-5">
                  {v.media ? (
                    <DvijeFaze naziv={v.name} slike={v.media.images} />
                  ) : null}

                  {upute(v).length ? (
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-[0.9375rem] text-muted">
                      {upute(v).map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  ) : null}

                  {danas ? (
                    <div className="panel mt-4 text-[0.9375rem]">
                      <p>
                        <span className="font-semibold">{t.danas}</span>
                        {danas.kg != null ? `${brojTekst(danas.kg)} kg, ` : ''}
                        {danas.akcija === 'add_weight' || danas.akcija === 'reduce'
                          ? t.ponavljanjaPoSetu(danas.reps)
                          : t.ciljPonavljanja(danas.reps)}
                      </p>
                      <p className="mt-0.5 text-muted">{j === 'en' ? danas.razlogEn : danas.razlog}.</p>
                      {danas.kg != null && lista.some((x) => !x.gotov && x.kg === '') ? (
                        <button type="button" onClick={() => upisiPrijedlog(v, danas.kg!)} className="veza -mb-2 font-medium">
                          {t.upisiSve(brojTekst(danas.kg))}
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  <table className="mt-4 w-full text-[0.9375rem]">
                    <caption className="sr-only">{t.serijeZa(v.name)}</caption>
                    <thead>
                      <tr className="text-[0.8125rem] text-muted">
                        <th scope="col" className="w-10 pb-1 text-left font-normal">
                          {t.set}
                        </th>
                        <th scope="col" className="pb-1 text-left font-normal">
                          kg
                        </th>
                        <th scope="col" className="pb-1 text-left font-normal">
                          {t.ponavljanja}
                        </th>
                        <th scope="col" className="w-14 pb-1 text-right font-normal">
                          {t.gotovo}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {lista.map((s, i) => {
                        const z = zadano(v, i, danas, prije, lista);
                        const fali = nedostaje?.vjezba === v.name && nedostaje.set === i ? nedostaje.sto : [];
                        return (
                          <tr key={i}>
                            <td className="broj py-1.5 text-muted">{i + 1}</td>
                            <td className="py-1.5 pr-2">
                              <input
                                id={poljeSeta(v, i, 'kg')}
                                aria-invalid={fali.includes('kg') || undefined}
                                aria-describedby={fali.includes('kg') ? 'set-nedostaje' : undefined}
                                inputMode="decimal"
                                value={s.kg}
                                onChange={(e) => promijeni(v, i, 'kg', e.target.value)}
                                onBlur={() => provjeriSet(v, i, s)}
                                placeholder={z.kg}
                                aria-label={t.setKg(i + 1)}
                                className={cn('polje w-20 text-center', s.gotov && 'bg-trening/15')}
                              />
                            </td>
                            <td className="py-1.5 pr-2">
                              <input
                                id={poljeSeta(v, i, 'reps')}
                                aria-invalid={fali.includes('reps') || undefined}
                                aria-describedby={fali.includes('reps') ? 'set-nedostaje' : undefined}
                                inputMode="numeric"
                                value={s.reps}
                                onChange={(e) => promijeni(v, i, 'reps', e.target.value)}
                                onBlur={() => provjeriSet(v, i, s)}
                                placeholder={z.reps || `${v.repsMin}-${v.repsMax}`}
                                aria-label={t.setPonavljanja(i + 1)}
                                className={cn('polje w-24 text-center', s.gotov && 'bg-trening/15')}
                              />
                            </td>
                            <td className="py-1.5 text-right">
                              <label className="relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-end">
                                <input
                                  type="checkbox"
                                  checked={s.gotov}
                                  onChange={(e) => promijeni(v, i, 'gotov', e.target.checked)}
                                  className="peer size-8 cursor-pointer appearance-none rounded-full border-2 border-edge transition-colors checked:border-trening checked:bg-trening focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc"
                                />
                                <Check
                                  aria-hidden="true"
                                  className="pointer-events-none absolute right-1.5 hidden size-5 text-white peer-checked:block"
                                  strokeWidth={3}
                                />
                                <span className="sr-only">{t.setGotov(i + 1)}</span>
                              </label>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {nedostaje?.vjezba === v.name ? (
                    <p id="set-nedostaje" role="alert" className="mt-2 text-[0.9375rem] text-opasno">
                      {t.nedostaje(nedostaje.set + 1, nedostaje.sto)}
                    </p>
                  ) : null}

                  <p className="mt-3 text-[0.8125rem] text-muted">
                    {v.incrementKg > 0
                      ? t.rezerva(v.rirTarget, v.repsMax, brojTekst(v.incrementKg))
                      : t.rezervaTijelo(v.rirTarget, v.repsMax)}
                  </p>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      <Kartica id="program-naslov" naslov={t.program} kategorija="trening" ikona={ListChecks} href="/treniraj/vlastiti" hrefOznaka={t.slozi}>
        <label htmlFor="program" className="oznaka">
          {t.programDana(program.daysPerWeek)}
        </label>
        <select
          id="program"
          value={programId}
          onChange={(e) => {
            const p = programi.find((x) => x.id === e.target.value);
            if (!p) return;
            const z = danZa(p);
            setProgramId(p.id);
            setDanKey(z.dan);
            setPoRedu(z.poRedu);
            setOtvorena(null);
            localStorage.setItem('forma:program', p.id);
          }}
          className="polje mt-1"
        >
          {programi.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <p className="mt-2 text-[0.9375rem] text-muted">{program.summary}</p>
      </Kartica>

      {odmor ? <div aria-hidden="true" className="h-24" /> : null}
      {trakaOdmora ? (
          <div data-otvoreno={odmor !== null} className="traka-odmora fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 px-3 md:bottom-4">
            <div
              role="group"
              aria-label={t.odmorIzmedju}
              className="mx-auto flex max-w-[40rem] items-center gap-3 rounded-lg bg-card p-3 shadow-[0_8px_32px_var(--color-sjena)]"
            >
              <Prsten
                udio={odmorGotov ? 1 : ostaloOdmora / Math.max(1, trakaOdmora.ukupno)}
                oznaka={t.preostaliOdmor}
                kategorija="trening"
                velicina={40}
                debljina={5}
              >
                <Timer aria-hidden="true" className="size-4 text-trening-tekst" strokeWidth={2.4} />
              </Prsten>
              <p role="status" className="broj flex-1 text-[1.1875rem]">
                {odmorGotov ? t.odmorGotov : t.odmor(mmss(ostaloOdmora))}
              </p>
              {!odmorGotov ? (
                <Gumb varijanta="sporedni" onClick={() => setOdmor({ kraj: trakaOdmora.kraj + 30_000, ukupno: trakaOdmora.ukupno + 30 })}>
                  +30 s
                </Gumb>
              ) : null}
              <Gumb varijanta="sporedni" onClick={() => setOdmor(null)}>
                {odmorGotov ? t.uRedu : t.preskoci}
              </Gumb>
            </div>
          </div>
      ) : null}

      <p className="mt-6 px-1 text-[0.9375rem] text-muted">
        {t.ukupnoDanas} <span className="font-semibold text-ink">{new Intl.NumberFormat(lokalizacija(j)).format(vol.kg)} kg</span> {t.obujma}{' '}
        {t.serija(vol.serija)}
      </p>
    </main>
  );
}

// Sto je trening napravio: trajanje, obujam, rekordi i minute po vjezbi.
function Sažetak({ log, datum, kljuc, vrijeme, j }: { log: Log; datum: string; kljuc: string; vrijeme: Vrijeme; j: Jezik }) {
  const t = poruke(j).trening;
  const ob = obujamKljuca(log, datum, kljuc);
  const reci = noviRekordi(log, datum, kljuc);
  const vjezbe = minuteVjezbi(vrijeme);
  const min = minuteIzmedju(vrijeme.od, vrijeme.do);
  const nf = new Intl.NumberFormat(lokalizacija(j));

  return (
    <div className="panel">
      <p className="text-[0.8125rem] font-semibold text-trening-tekst">{t.treningGotov}</p>
      <p className="broj mt-0.5 text-[1.75rem] leading-tight">{minTekst(min)}</p>
      <p className="mt-0.5 text-[0.9375rem] text-muted">
        {t.sazetak(nf.format(ob.kg), ob.serija, ob.ponavljanja)}
      </p>

      {reci.length ? (
        <>
          <p className="mt-4 text-[0.8125rem] font-semibold text-muted">{t.rekordi}</p>
          <ul className="mt-1 space-y-1 text-[0.9375rem]">
            {reci.map((r) => (
              <li key={r.vjezba}>
                {r.vjezba} {brojTekst(r.danas.kg)} kg x {r.danas.reps}
                <span className="text-muted">
                  {r.prije ? t.prije(brojTekst(r.prije.kg), r.prije.reps) : t.prviPutMalo}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {vjezbe.length ? (
        <>
          <p className="mt-4 text-[0.8125rem] font-semibold text-muted">{t.poVjezbama}</p>
          <ul className="mt-1 space-y-1 text-[0.9375rem]">
            {vjezbe.map((x) => (
              <li key={x.ime} className="flex justify-between gap-4">
                <span className="truncate">{x.ime}</span>
                <span className="tabular-nums text-muted">{minTekst(x.minuta)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
