'use client';

// Proizvodi s barkodom, spremljeni na uredjaju. Jednom skeniran proizvod se
// drugi put nadje odmah i bez mreze. Cuva se zadnjih 300; odjava ih brise s
// ostalim forma: kljucevima.

import { poruke } from '@/lib/i18n/poruke';
import type { Jezik } from '@/src/domain/jezik';

export type Proizvod = {
  barkod: string;
  ime: string;
  n: Record<string, number>;
  izvor: 'off' | 'moj';
  /** Pakiranje s deklaracije, npr. "330 ml" ili "4 x 125 g". */
  kolicina?: string | null;
};

const KLJUC = 'forma:proizvodi';
const NAJVISE = 300;

function sve(): Record<string, Proizvod & { ts: number }> {
  try {
    return JSON.parse(localStorage.getItem(KLJUC) ?? '{}');
  } catch {
    return {};
  }
}

export function spremiNaUredjaj(p: Proizvod) {
  const s = sve();
  s[p.barkod] = { ...p, ts: Date.now() };
  const kljucevi = Object.keys(s);
  if (kljucevi.length > NAJVISE) {
    kljucevi
      .sort((a, b) => s[a].ts - s[b].ts)
      .slice(0, kljucevi.length - NAJVISE)
      .forEach((k) => delete s[k]);
  }
  try {
    localStorage.setItem(KLJUC, JSON.stringify(s));
  } catch {
    // Pun spremnik: proizvod radi sad, samo se nece pamtiti.
  }
}

export type Ishod =
  | { ok: true; proizvod: Proizvod }
  | { ok: false; nepoznat: boolean; poruka: string; ime?: string };

/** Uredjaj prvo, onda server (vlastiti, kes, Open Food Facts). */
export async function nadjiProizvod(barkod: string, j: Jezik = 'hr'): Promise<Ishod> {
  const t = poruke(j).hrana;
  const lokalno = sve()[barkod];
  if (lokalno) return { ok: true, proizvod: { barkod, ime: lokalno.ime, n: lokalno.n, izvor: lokalno.izvor, kolicina: lokalno.kolicina } };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, nepoznat: false, poruka: t.nijeNaUredaju };
  }

  try {
    const r = await fetch(`/api/namirnica/${barkod}`);
    const d = await r.json().catch(() => ({}));
    if (r.ok && d?.n) {
      const proizvod: Proizvod = {
        barkod,
        ime: d.ime,
        n: d.n,
        izvor: d.izvor === 'moj' ? 'moj' : 'off',
        kolicina: typeof d.kolicina === 'string' ? d.kolicina.slice(0, 60) : null,
      };
      spremiNaUredjaj(proizvod);
      return { ok: true, proizvod };
    }
    if (r.status === 401) return { ok: false, nepoznat: false, poruka: t.prijavaIstekla };
    return { ok: false, nepoznat: Boolean(d?.nepoznat), poruka: (j === 'hr' && d?.greska) || t.nijePronaden, ime: d?.ime };
  } catch {
    return { ok: false, nepoznat: false, poruka: t.trebaMreza };
  }
}
