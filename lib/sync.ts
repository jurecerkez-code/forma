'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { gurniDan, posaljiSliku, povuciSve, type Paket } from '@/lib/actions';
import { jeLokalnaSlika, ocistiPaket, type Vrsta } from '@/src/domain/paket';
import { imaPodatkeZaCiljeve } from '@/src/domain/profile';

export type { Vrsta };

const IZMJENE = 'forma:izmjena';
const RED = 'forma:red';
const VLASNIK = 'forma:vlasnik';
const RACUN = 'forma:racun';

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
  const podatak = sve[datum];
  if (podatak == null) {
    // Dan je obrisan s uredjaja; nema sto poslati, pa ne smije ni visiti u redu.
    izReda(vrsta, datum);
    return true;
  }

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

export async function povuci(): Promise<{ promjene: Vrsta[]; prijavljen: boolean }> {
  const server: Paket | null = await povuciSve();
  if (!server) {
    localStorage.setItem(RACUN, '0');
    return { promjene: [], prijavljen: false };
  }
  const novi = provjeriVlasnika(server.korisnik);
  localStorage.setItem(RACUN, '1');
  // Profil s racuna ide na uredjaj, da Hrana i Trening rade s istim ciljevima i bez mreze.
  if (server.profil && imaPodatkeZaCiljeve(server.profil)) {
    localStorage.setItem('forma:profil', JSON.stringify(server.profil));
  }
  const lokalne = izmjene();
  const osvjezeno: Vrsta[] = [];

  for (const vrsta of ['checkin', 'log', 'hrana'] as Vrsta[]) {
    const lokalno = citaj<Record<string, unknown>>(KLJUC[vrsta], {});
    const saServera = server[vrsta] as unknown as Record<string, unknown>;
    for (const [kljuc, vrijednost] of Object.entries(saServera)) {
      const tsServer = server.izmjene[vrsta]?.[kljuc];
      const tsLokalno = lokalne[vrsta]?.[kljuc];
      if (tsLokalno && tsServer && Date.parse(tsServer) <= Date.parse(tsLokalno)) continue;
      lokalno[kljuc] = vrijednost;
      if (tsServer) oznaci(vrsta, kljuc, tsServer);
      if (!osvjezeno.includes(vrsta)) osvjezeno.push(vrsta);
    }
    pisi(KLJUC[vrsta], lokalno);
  }

  if (novi && !osvjezeno.length) osvjezeno.push('checkin', 'log', 'hrana');
  return { promjene: osvjezeno, prijavljen: true };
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
        if (ziv && prvo.promjene.length) ref.current();
        if (!prvo.prijavljen) return;
        await isprazniRed();
        const drugo = await povuci();
        if (ziv && drugo.promjene.length) ref.current();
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
