// Navike dana i voda. Navike se ne kvacaju rucno: racunaju se iz onoga sto
// Forma vec zna (voda i proteini iz hrane, koraci i san s Fitbita), pa nema
// dodatnog posla. Voda je jedan zapis po danu u hrani, s izvorom "voda" i 0 kcal,
// da ide istim putem na racun kao obroci.

import type { Obrok } from './obrok';

export const VODA_IZVOR = 'voda';
export const VODA_KORAK_ML = 250;
/** Baza prima najvise 5000 g po zapisu. */
const VODA_MAX_ML = 5000;

/**
 * Cilj vode iz pica. EFSA (2010) daje ukupni unos vode 2,5 l za muskarce i
 * 2,0 l za zene, od cega oko 80 % dolazi iz pica; ostatak je u hrani.
 */
export function ciljVodeMl(spol: 'male' | 'female' | null | undefined): number {
  return spol === 'female' ? 1600 : 2000;
}

export function vodaMl(obroci: Obrok[] = []): number {
  return obroci.filter((o) => o.izvor === VODA_IZVOR).reduce((n, o) => n + (o.g ?? 0), 0);
}

/** Doda ili oduzme vodu: jedan zapis "Voda" po danu, nula ga brise. */
export function promijeniVodu(obroci: Obrok[] = [], ml: number): Obrok[] {
  const ostalo = obroci.filter((o) => o.izvor !== VODA_IZVOR);
  const novo = Math.min(VODA_MAX_ML, Math.max(0, vodaMl(obroci) + ml));
  if (novo <= 0) return ostalo;
  return [...ostalo, { ime: 'Voda', kcal: 0, p: 0, u: 0, m: 0, g: novo, izvor: VODA_IZVOR }];
}

export type Navika = {
  kljuc: 'voda' | 'proteini' | 'koraci' | 'san';
  naziv: string;
  /** null kad za taj dan nema podatka (npr. Fitbit nije povezan). */
  ispunjeno: boolean | null;
  opis: string;
};


export function navikeDana(
  u: {
  vodaMl: number;
  ciljVodeMl: number;
  proteinG: number;
  ciljProteinaG: number;
  koraci: number | null;
  ciljKoraka: number;
  sanMin: number | null;
  ciljSnaMin: number;
  },
  j: 'hr' | 'en' = 'hr',
): Navika[] {
  const en = j === 'en';
  const broj = new Intl.NumberFormat(en ? 'en-GB' : 'hr-HR');
  const litre = (ml: number) => `${broj.format(Math.round(ml / 100) / 10)} l`;
  const od = en ? 'of' : 'od';
  const nemaFitbita = en ? 'no Fitbit data' : 'nema podatka s Fitbita';
  const h = Math.floor(u.ciljSnaMin / 60);
  return [
    {
      kljuc: 'voda',
      naziv: en ? 'Water' : 'Voda',
      ispunjeno: u.vodaMl >= u.ciljVodeMl,
      opis: `${litre(u.vodaMl)} ${od} ${litre(u.ciljVodeMl)}`,
    },
    {
      kljuc: 'proteini',
      naziv: en ? 'Protein' : 'Proteini',
      // Devet desetina cilja je dovoljno; tocan broj grama nije poanta navike.
      ispunjeno: u.ciljProteinaG > 0 ? u.proteinG >= u.ciljProteinaG * 0.9 : null,
      opis: `${broj.format(Math.round(u.proteinG))} ${od} ${broj.format(u.ciljProteinaG)} g`,
    },
    {
      kljuc: 'koraci',
      naziv: en ? 'Steps' : 'Koraci',
      ispunjeno: u.koraci === null ? null : u.koraci >= u.ciljKoraka,
      opis: u.koraci === null ? nemaFitbita : `${broj.format(u.koraci)} ${od} ${broj.format(u.ciljKoraka)}`,
    },
    {
      kljuc: 'san',
      naziv: en ? `Sleep ${h} h` : `San ${h} h`,
      ispunjeno: u.sanMin === null ? null : u.sanMin >= u.ciljSnaMin,
      opis: u.sanMin === null ? nemaFitbita : `${Math.floor(u.sanMin / 60)} h ${u.sanMin % 60} min`,
    },
  ];
}

/** Koliko je navika ispunjeno od onih za koje ima podatka. */
export function zbrojNavika(navike: Navika[]): { ispunjeno: number; od: number } {
  const mjerljive = navike.filter((n) => n.ispunjeno !== null);
  return { ispunjeno: mjerljive.filter((n) => n.ispunjeno).length, od: mjerljive.length };
}
