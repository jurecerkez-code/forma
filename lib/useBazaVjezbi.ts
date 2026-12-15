'use client';

import { useEffect, useState } from 'react';
import type { VjezbaBaze } from '@/src/domain/vjezbe';

// Staticna datoteka kao i baza namirnica; servisni radnik je cuva za rad bez mreze.
let ucitavanje: Promise<VjezbaBaze[]> | null = null;

function ucitaj(): Promise<VjezbaBaze[]> {
  ucitavanje ??= fetch('/podaci/vjezbe.json')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d: { vjezbe: VjezbaBaze[] }) => d.vjezbe)
    .catch((e) => {
      ucitavanje = null;
      throw e;
    });
  return ucitavanje;
}

/** Baza se povlaci tek kad zatreba, pa ekran bez vlastitog programa ne ceka nista. */
export function useBazaVjezbi(treba = true): { baza: VjezbaBaze[] | null; greska: boolean } {
  const [baza, setBaza] = useState<VjezbaBaze[] | null>(null);
  const [greska, setGreska] = useState(false);
  useEffect(() => {
    if (!treba) return;
    let ziv = true;
    ucitaj()
      .then((b) => ziv && setBaza(b))
      .catch(() => ziv && setGreska(true));
    return () => {
      ziv = false;
    };
  }, [treba]);
  return { baza, greska };
}
