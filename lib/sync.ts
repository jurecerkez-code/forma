'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { gurniDan, povuciSve, type Paket } from '@/lib/actions';

const IZMJENE = 'forma:izmjena';
const RED = 'forma:red';

export type Vrsta = 'checkin' | 'log' | 'hrana';

type Izmjene = Record<string, Record<string, string>>;
type Red = { vrsta: Vrsta; datum: string }[];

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

function uRed(vrsta: Vrsta, datum: string) {
  const red = citaj<Red>(RED, []).filter((r) => !(r.vrsta === vrsta && r.datum === datum));
  red.push({ vrsta, datum });
  pisi(RED, red);
}

export function red() {
  return citaj<Red>(RED, []);
}

const KLJUC: Record<Vrsta, string> = {
  checkin: 'forma:checkin',
  log: 'forma:log',
  hrana: 'forma:hrana',
};

export function posalji(vrsta: Vrsta, datum: string, podatak: unknown) {
  oznaci(vrsta, datum);
  void gurniDan(vrsta, datum, JSON.stringify(podatak))
    .then((r) => {
      if (r && 'ts' in r && r.ts) {
        oznaci(vrsta, datum, r.ts);
        const red = citaj<Red>(RED, []).filter((x) => !(x.vrsta === vrsta && x.datum === datum));
        pisi(RED, red);
      } else {
        uRed(vrsta, datum);
      }
    })
    .catch(() => uRed(vrsta, datum));
}

export async function isprazniRed() {
  const stavke = red();
  for (const s of stavke) {
    const sve = citaj<unknown>(KLJUC[s.vrsta], {});
    const d = (sve as Record<string, unknown>)[s.datum];
    if (d == null) continue;
    const r = await gurniDan(s.vrsta, s.datum, JSON.stringify(d));
    if (r && 'ts' in r && r.ts) {
      oznaci(s.vrsta, s.datum, r.ts);
      const ostalo = citaj<Red>(RED, []).filter((x) => !(x.vrsta === s.vrsta && x.datum === s.datum));
      pisi(RED, ostalo);
    }
  }
  return red().length === 0;
}

export async function povuci(): Promise<Vrsta[]> {
  const server: Paket | null = await povuciSve();
  if (!server) {
    localStorage.setItem('forma:racun', '0');
    return [];
  }
  localStorage.setItem('forma:racun', '1');
  const lokalne = izmjene();
  const osvjezeno: Vrsta[] = [];

  for (const vrsta of ['checkin', 'log', 'hrana'] as Vrsta[]) {
    const lokalno = citaj<Record<string, unknown>>(KLJUC[vrsta], {});
    const saServera = server[vrsta] as unknown as Record<string, unknown>;
    for (const [kljuc, vrijednost] of Object.entries(saServera)) {
      const tsServer = server.izmjene[vrsta]?.[kljuc];
      const tsLokalno = lokalne[vrsta]?.[kljuc];
      if (tsLokalno && tsServer && tsServer <= tsLokalno) continue;
      lokalno[kljuc] = vrijednost;
      if (tsServer) oznaci(vrsta, kljuc, tsServer);
      if (!osvjezeno.includes(vrsta)) osvjezeno.push(vrsta);
    }
    pisi(KLJUC[vrsta], lokalno);
  }

  return osvjezeno;
}

export function useSinkronizacija(nakon: () => void) {
  const ref = useRef(nakon);
  ref.current = nakon;

  useEffect(() => {
    let ziv = true;

    const potezi = async () => {
      try {
        // Prvo povlacenje osvjezava prijavu; bez njega prvi push zna pasti na isteklu sesiju.
        const promjene = await povuci();
        if (ziv && promjene.length) ref.current();
        await isprazniRed();
        const nakon = await povuci();
        if (ziv && nakon.length) ref.current();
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

export function useStanjeSinkronizacije() {
  const [ceka, setCeka] = useState(0);
  const [racun, setRacun] = useState(false);

  const provjeri = useCallback(() => {
    setCeka(red().length);
    setRacun(localStorage.getItem('forma:racun') === '1');
  }, []);

  useEffect(() => {
    provjeri();
    const t = setInterval(provjeri, 4000);
    window.addEventListener('online', provjeri);
    return () => {
      clearInterval(t);
      window.removeEventListener('online', provjeri);
    };
  }, [provjeri]);

  return { ceka, racun };
}
