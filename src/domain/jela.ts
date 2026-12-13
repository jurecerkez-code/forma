// Vlastita jela: jelo je popis sastojaka s gramima i vrijednostima na 100 g.
// Jedna porcija je cijelo jelo kako je slozeno; u dan ide kao jedan obrok s
// gramima i svim nutrijentima, pa se kolicina mijenja kao kod svake namirnice.

import { obrokIzNamirnice, ocistiNutrijente, na100IzObroka, type Obrok } from './obrok';
import { porcija, zaokruzi } from './pretraga';

export type Sastojak = {
  ime: string;
  /** "baza:<id>", "barkod:<kod>" ili prazno za rucni sastojak. */
  izvor?: string;
  g: number;
  /** Vrijednosti na 100 g, kodovi iz nutrients.ts. */
  na100: Record<string, number>;
};

export type Jelo = { id: string; naziv: string; sastojci: Sastojak[] };

export const MAX_JELA = 60;
export const MAX_SASTOJAKA = 30;
export const JELO_IZVOR = 'jelo:';

export function noviIdJela(): string {
  const nasumicno =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `j${Date.now().toString(36)}${nasumicno}`;
}

export function ukupnoGrama(j: Pick<Jelo, 'sastojci'>): number {
  return Math.round(j.sastojci.reduce((s, x) => s + (x.g > 0 ? x.g : 0), 0) * 10) / 10;
}

/** Vrijednosti jela na 100 g: zbroj sastojaka podijeljen s ukupnim gramima. */
export function na100Jela(j: Pick<Jelo, 'sastojci'>): Record<string, number> {
  const ukupno = ukupnoGrama(j);
  if (ukupno <= 0) return {};
  const zbroj: Record<string, number> = {};
  for (const s of j.sastojci) {
    if (!(s.g > 0)) continue;
    for (const [kod, v] of Object.entries(porcija(s.na100, s.g))) zbroj[kod] = (zbroj[kod] ?? 0) + v;
  }
  return Object.fromEntries(Object.entries(zbroj).map(([kod, v]) => [kod, zaokruzi((v * 100) / ukupno)]));
}

/** Jelo kao obrok u danu; bez grama je to cijela porcija. */
export function obrokIzJela(j: Jelo, grama = ukupnoGrama(j)): Obrok {
  return obrokIzNamirnice(j.naziv, na100Jela(j), grama, `${JELO_IZVOR}${j.id}`);
}

/** Sastojak iz obroka koji ima grame (iz baze, s barkoda, iz opisa). */
export function sastojakIzObroka(o: Obrok): Sastojak | null {
  const na100 = na100IzObroka(o);
  if (!na100 || !o.g) return null;
  const s: Sastojak = { ime: o.ime, g: o.g, na100 };
  if (o.izvor) s.izvor = o.izvor;
  return s;
}

const tekst = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Provjera podataka s uredaja ili racuna: krivo otpada, ispravno ostaje. */
export function ocistiJela(ulaz: unknown): Jelo[] {
  const lista = Array.isArray(ulaz) ? ulaz : (ulaz as { jela?: unknown } | null)?.jela;
  if (!Array.isArray(lista)) return [];
  const izlaz: Jelo[] = [];
  const vidjeno = new Set<string>();
  for (const x of lista.slice(0, MAX_JELA)) {
    const r = x as Partial<Jelo> | null;
    const id = tekst(r?.id, 40);
    const naziv = tekst(r?.naziv, 80);
    if (!id || !naziv || vidjeno.has(id) || !Array.isArray(r?.sastojci)) continue;
    const sastojci: Sastojak[] = [];
    for (const s of r.sastojci.slice(0, MAX_SASTOJAKA)) {
      const z = s as Partial<Sastojak> | null;
      const ime = tekst(z?.ime, 120);
      const g = Number(z?.g);
      const na100 = ocistiNutrijente(z?.na100);
      if (!ime || !Number.isFinite(g) || g <= 0 || g > 5000 || !na100) continue;
      const sastojak: Sastojak = { ime, g: Math.round(g * 10) / 10, na100 };
      const izvor = tekst(z?.izvor, 60);
      if (izvor) sastojak.izvor = izvor;
      sastojci.push(sastojak);
    }
    if (!sastojci.length) continue;
    vidjeno.add(id);
    izlaz.push({ id, naziv, sastojci });
  }
  return izlaz;
}
