'use client';

import { useEffect, useState } from 'react';
import type { Namirnica } from '@/src/domain/pretraga';

// Baza namirnica je staticna datoteka; servisni radnik je cuva za rad bez mreze.
// Isto obecanje dijele svi koji je traze, pa se datoteka cita jednom po stranici.
let ucitavanje: Promise<Namirnica[]> | null = null;

function ucitajBazu(): Promise<Namirnica[]> {
  ucitavanje ??= fetch('/podaci/namirnice.json')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d: { namirnice: Namirnica[] }) => d.namirnice)
    .catch((e) => {
      ucitavanje = null;
      throw e;
    });
  return ucitavanje;
}

export function useBaza(): { baza: Namirnica[] | null; greska: boolean } {
  const [baza, setBaza] = useState<Namirnica[] | null>(null);
  const [greska, setGreska] = useState(false);
  useEffect(() => {
    let ziv = true;
    ucitajBazu()
      .then((b) => ziv && setBaza(b))
      .catch(() => ziv && setGreska(true));
    return () => {
      ziv = false;
    };
  }, []);
  return { baza, greska };
}
