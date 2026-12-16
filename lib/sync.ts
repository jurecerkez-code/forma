'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { gurniDan, posaljiSliku, povuciPromjene, spremiVlastiti, type Kursor } from '@/lib/actions';
import { jeLokalnaSlika, ocistiPaket, type Vrsta } from '@/src/domain/paket';
import { spoji, zaPrijenos, type DanPromjena, type Lokalno } from '@/src/domain/spajanje';
import { imaPodatkeZaCiljeve } from '@/src/domain/profile';
import { poruke } from '@/lib/i18n/poruke';
import { uskladiJela } from '@/lib/jela';

export type { Vrsta };

const IZMJENE = 'forma:izmjena';
const RED = 'forma:red';
const VLASNIK = 'forma:vlasnik';
const RACUN = 'forma:racun';
const KURSOR = 'forma:kursor';
const VLASTITI = 'forma:vlastiti';
const VLASTITI_TS = 'forma:vlastiti_ts';

// Kursor se vrati dvije minute unatrag: transakcija koja je pocela prije, a zavrsila
// poslije zadnjeg povlacenja, ne smije ostati nevidljiva. Ponovni dan se samo preskoci.
const PREKLOP_MS = 2 * 60_000;

type Izmjene = Record<string, Record<string, string>>;
type Stavka = { vrsta: Vrsta; datum: string; greska?: string };
type Red = Stavka[];

function citaj<T>(kljuc: string, pad: T): T {
  try {
    const v = localStorage.getItem(kljuc);
    return v ? (JSON.parse(v) as T) : pad;
  } catch {
    return pad;
  }
}

function pisi(kljuc: string, v: unknown) {
  localStorage.setItem(kljuc, JSON.stringify(v));
}

export function izmjene(): Izmjene {
  return citaj<Izmjene>(IZMJENE, {});
}

function oznaci(vrsta: Vrsta, kljuc: string, ts = new Date().toISOString()) {
  const sve = izmjene();
  (sve[vrsta] ??= {})[kljuc] = ts;
  pisi(IZMJENE, sve);
}

function uRed(vrsta: Vrsta, datum: string, greska?: string) {
  const red = citaj<Red>(RED, []).filter((r) => !(r.vrsta === vrsta && r.datum === datum));
  red.push(greska ? { vrsta, datum, greska } : { vrsta, datum });
  pisi(RED, red);
}

function izReda(vrsta: Vrsta, datum: string) {
  pisi(
    RED,
    citaj<Red>(RED, []).filter((x) => !(x.vrsta === vrsta && x.datum === datum)),
  );
}

export function red() {
  return citaj<Red>(RED, []);
}

const KLJUC: Record<Vrsta, string> = {
  checkin: 'forma:checkin',
  log: 'forma:log',
  hrana: 'forma:hrana',
};

/** Sve sto Forma drzi na uredjaju. Odjava i promjena racuna brisu upravo ovo. */
export function obrisiLokalno() {
  const kljucevi: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith('forma:')) kljucevi.push(k);
  }
  kljucevi.forEach((k) => localStorage.removeItem(k));
}

/**
 * Gasi sesiju na serveru. Bez preusmjerenja i s rokom: odjava ne smije ostati
 * visjeti ako odgovor ne dodje.
 */
export async function ugasiSesiju() {
  try {
    await fetch('/auth/signout', { method: 'POST', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
  } catch {
    // Bez mreze ili server ne odgovara; kolacic ostaje dok se mreza ne vrati, lokalno je vec cisto.
  }
}

/** Brise i stranice koje je servisni radnik spremio za rad bez mreze. */
export async function obrisiSpremljeneStranice() {
  if (!('caches' in window)) return;
  const kljucevi = await caches.keys();
  await Promise.all(kljucevi.filter((k) => k.startsWith('forma-')).map((k) => caches.delete(k)));
}

/**
 * Check-in sa slikom snimljenom bez mreze nosi data: URL. Prije slanja dana
 * slike idu u storage, a lokalni zapis dobiva putanje. Ako ijedna ne prodje,
 * dan ostaje u redu i pokusava se opet.
 */
async function posaljiLokalneSlike(datum: string): Promise<boolean> {
  const svi = citaj<Record<string, { foto?: string[] }>>(KLJUC.checkin, {});
  const foto = svi[datum]?.foto ?? [];
  if (!foto.some(jeLokalnaSlika)) return true;

  const nove = [...foto];
  for (let i = 0; i < foto.length; i++) {
    if (!jeLokalnaSlika(foto[i])) continue;
    const r = await posaljiSliku(datum, i, foto[i]);
    if (!r || !('putanja' in r) || !r.putanja) return false;
    nove[i] = r.putanja;
  }

  const sada = citaj<Record<string, { foto?: string[] }>>(KLJUC.checkin, {});
  if (sada[datum]) {
    sada[datum] = { ...sada[datum], foto: nove };
    pisi(KLJUC.checkin, sada);
  }
  return true;
}

/** Jedan dan na racun. Vraca true kad je dan spremljen i izasao iz reda. */
async function gurni(vrsta: Vrsta, datum: string): Promise<boolean> {
  if (vrsta === 'checkin' && !(await posaljiLokalneSlike(datum))) {
    uRed(vrsta, datum);
    return false;
  }

  const sve = citaj<Record<string, unknown>>(KLJUC[vrsta], {});
  // Obrisan dan salje prazan zapis: baza ga tada brise i javlja drugim uredjajima.
  const podatak = sve[datum] ?? (vrsta === 'hrana' ? [] : {});

  const r = await gurniDan(vrsta, datum, JSON.stringify(ocistiPaket(vrsta, podatak)));
  if (r && 'ts' in r && r.ts) {
    oznaci(vrsta, datum, r.ts);
    izReda(vrsta, datum);
    return true;
  }

  const greska = r && 'greska' in r ? r.greska : undefined;
  uRed(vrsta, datum, greska && greska !== 'Nisi prijavljen.' ? greska : undefined);
  return false;
}

export function posalji(vrsta: Vrsta, datum: string, _podatak?: unknown) {
  oznaci(vrsta, datum);
  uRed(vrsta, datum);
  void gurni(vrsta, datum).catch(() => uRed(vrsta, datum));
}

export async function isprazniRed() {
  for (const s of red()) {
    try {
      await gurni(s.vrsta, s.datum);
    } catch {
      // bez mreze; ostaje u redu
      break;
    }
  }
  return red().length === 0;
}

/**
 * Racun s kojim je uredjaj zadnji put radio. Ako se prijavi netko drugi, lokalni
 * zapis prethodnog racuna se brise prije spajanja, da ne ode na tudji racun.
 */
function provjeriVlasnika(korisnik: string): boolean {
  const prethodni = localStorage.getItem(VLASNIK);
  if (prethodni && prethodni !== korisnik) {
    obrisiLokalno();
    void obrisiSpremljeneStranice();
    localStorage.setItem(VLASNIK, korisnik);
    return true;
  }
  if (!prethodni) localStorage.setItem(VLASNIK, korisnik);
  return false;
}

function citajKursor(): Kursor | null {
  const k = citaj<Kursor | null>(KURSOR, null);
  if (!k?.ts) return null;
  return { ts: new Date(Date.parse(k.ts) - PREKLOP_MS).toISOString(), vrsta: '', datum: '0001-01-01' };
}

/** Vlastiti program: noviji pobjedjuje, a lokalni bez racuna ide gore. */
async function uskladiVlastiti(server: { program: unknown; ts: string } | null) {
  const lokalniTs = localStorage.getItem(VLASTITI_TS);
  const lokalni = localStorage.getItem(VLASTITI);
  if (server && (!lokalniTs || Date.parse(server.ts) > Date.parse(lokalniTs))) {
    localStorage.setItem(VLASTITI, JSON.stringify(server.program));
    localStorage.setItem(VLASTITI_TS, server.ts);
    return true;
  }
  if (lokalni && (!server || (lokalniTs && Date.parse(lokalniTs) > Date.parse(server.ts)))) {
    const r = await spremiVlastiti(lokalni);
    if ('ts' in r) localStorage.setItem(VLASTITI_TS, r.ts);
  }
  return false;
}

/** Spremi vlastiti program na uredjaj i na racun. */
export async function posaljiVlastiti(program: unknown, j: 'hr' | 'en' = 'hr'): Promise<{ ok: boolean; poruka?: string }> {
  localStorage.setItem(VLASTITI, JSON.stringify(program));
  localStorage.setItem(VLASTITI_TS, new Date().toISOString());
  try {
    const r = await spremiVlastiti(JSON.stringify(program));
    if ('ts' in r) {
      localStorage.setItem(VLASTITI_TS, r.ts);
      return { ok: true };
    }
    return { ok: false, poruka: r.greska };
  } catch {
    return { ok: false, poruka: poruke(j).vlastiti.bezMreze };
  }
}

export async function povuci(): Promise<{ promjene: Vrsta[]; prijavljen: boolean; vlastiti?: boolean }> {
  const pocetni = citajKursor();
  let kursor = pocetni;
  let prva = true;
  const promijenjeno = new Set<Vrsta>();
  const primljeno = new Set<string>();
  let novi = false;
  let vlastiti = false;

  for (let stranica = 0; stranica < 100; stranica++) {
    const paket = await povuciPromjene(kursor, prva);
    if (!paket) {
      localStorage.setItem(RACUN, '0');
      return { promjene: [], prijavljen: false };
    }

    if (prva) {
      novi = provjeriVlasnika(paket.korisnik);
      if (novi) kursor = null;
      localStorage.setItem(RACUN, '1');
      // Profil s racuna ide na uredjaj, da Hrana i Trening rade s istim ciljevima i bez mreze.
      if (paket.profil && imaPodatkeZaCiljeve(paket.profil)) {
        localStorage.setItem('forma:profil', JSON.stringify(paket.profil));
      }
      vlastiti = await uskladiVlastiti(paket.vlastiti).catch(() => false);
      if (await uskladiJela(paket.jela).catch(() => false)) vlastiti = true;
      prva = false;
      if (novi && pocetni) {
        // Drugi racun na istom uredjaju: kursor je bio od prethodnog, krece se ispocetka.
        kursor = null;
        continue;
      }
    }

    primijeni(paket.dani, promijenjeno);
    for (const d of paket.dani) primljeno.add(`${d.vrsta}:${d.datum}`);

    if (paket.kursor) localStorage.setItem(KURSOR, JSON.stringify(paket.kursor));
    else localStorage.removeItem(KURSOR);
    kursor = paket.kursor;
    if (!paket.jos) break;
  }

  // Prvo puno povlacenje na ovom uredjaju: dani koji postoje samo ovdje idu na racun.
  if (!pocetni || novi) {
    for (const { vrsta, datum } of zaPrijenos(lokalnoSve(), primljeno)) {
      if (!izmjene()[vrsta]?.[datum]) oznaci(vrsta, datum);
      uRed(vrsta, datum);
    }
  }

  if (novi) ['checkin', 'log', 'hrana'].forEach((v) => promijenjeno.add(v as Vrsta));
  return { promjene: [...promijenjeno], prijavljen: true, vlastiti };
}

function lokalnoSve(): Lokalno {
  return {
    checkin: citaj<Record<string, unknown>>(KLJUC.checkin, {}),
    log: citaj<Record<string, unknown>>(KLJUC.log, {}),
    hrana: citaj<Record<string, unknown>>(KLJUC.hrana, {}),
  };
}

function primijeni(dani: DanPromjena[], promijenjeno: Set<Vrsta>) {
  if (!dani.length) return;
  const uRedu = new Set(red().map((r) => `${r.vrsta}:${r.datum}`));
  const rez = spoji(lokalnoSve(), izmjene(), uRedu, dani);
  for (const vrsta of ['checkin', 'log', 'hrana'] as Vrsta[]) pisi(KLJUC[vrsta], rez.lokalno[vrsta]);
  pisi(IZMJENE, rez.izmjene);
  rez.promijenjeno.forEach((v) => promijenjeno.add(v));
}

export function useSinkronizacija(nakon: () => void) {
  const ref = useRef(nakon);
  ref.current = nakon;

  useEffect(() => {
    let ziv = true;

    const potezi = async () => {
      try {
        // Prvo povlacenje osvjezava prijavu i provjerava ciji je uredjaj.
        const prvo = await povuci();
        if (ziv && (prvo.promjene.length || prvo.vlastiti)) ref.current();
        if (!prvo.prijavljen) return;
        await isprazniRed();
        const drugo = await povuci();
        if (ziv && (drugo.promjene.length || drugo.vlastiti)) ref.current();
      } catch {
        // bez mreze ostaje lokalno, red se prazni kad se vrati
      }
    };

    void potezi();
    window.addEventListener('online', potezi);
    const naVidljivost = () => {
      if (document.visibilityState === 'visible') void potezi();
    };
    document.addEventListener('visibilitychange', naVidljivost);
    return () => {
      ziv = false;
      window.removeEventListener('online', potezi);
      document.removeEventListener('visibilitychange', naVidljivost);
    };
  }, []);
}

export type StanjeSinkronizacije = { ceka: number; odbijeno: number; racun: boolean; mreza: boolean };

export function useStanjeSinkronizacije(): StanjeSinkronizacije {
  const [stanje, setStanje] = useState<StanjeSinkronizacije>({ ceka: 0, odbijeno: 0, racun: false, mreza: true });

  const provjeri = useCallback(() => {
    const r = red();
    setStanje({
      ceka: r.length,
      odbijeno: r.filter((s) => s.greska).length,
      racun: localStorage.getItem(RACUN) === '1',
      mreza: navigator.onLine,
    });
  }, []);

  useEffect(() => {
    provjeri();
    const t = setInterval(provjeri, 4000);
    window.addEventListener('online', provjeri);
    window.addEventListener('offline', provjeri);
    return () => {
      clearInterval(t);
      window.removeEventListener('online', provjeri);
      window.removeEventListener('offline', provjeri);
    };
  }, [provjeri]);

  return stanje;
}
