// Obrok: ime, makronutrijenti porcije i, kad je iz baze ili s barkoda, grami i
// svi ostali nutrijenti porcije. Iz grama i nutrijenata porcije se moze promijeniti
// kolicina i izracunati vrijednost na 100 g za "Nedavno".

import { NUTRIENT_BY_CODE, NUTRIENTS } from './nutrients';
import { porcija, zaokruzi } from './pretraga';

export type Obrok = {
  ime: string;
  kcal: number;
  p: number;
  u: number;
  m: number;
  /** Grami porcije. Nema ga kod rucnog unosa. */
  g?: number;
  /** Nutrijenti porcije osim kcal, P, UH i M, kodovi iz nutrients.ts. */
  n?: Record<string, number>;
  /** Odakle je: "baza:<id>", "barkod:<kod>". */
  izvor?: string;
};

const MAKRO = new Set(['kcal', 'protein_g', 'carbs_g', 'fat_g']);
const jedna = (x: number) => Math.round(x * 10) / 10;

/** Samo poznati kodovi i konacni nenegativni brojevi; sve ostalo otpada. */
export function ocistiNutrijente(n: unknown): Record<string, number> | undefined {
  if (!n || typeof n !== 'object' || Array.isArray(n)) return undefined;
  const izlaz: Record<string, number> = {};
  for (const [kod, v] of Object.entries(n as Record<string, unknown>)) {
    if (!NUTRIENT_BY_CODE[kod]) continue;
    const x = Number(v);
    if (Number.isFinite(x) && x >= 0 && x < 1e6) izlaz[kod] = x;
  }
  return Object.keys(izlaz).length ? izlaz : undefined;
}

/** Obrok od namirnice s vrijednostima na 100 g. */
export function obrokIzNamirnice(ime: string, na100: Record<string, number>, grama: number, izvor?: string): Obrok {
  const g = Math.max(0, Math.round(grama * 10) / 10);
  const sve = porcija(na100, g);
  const n: Record<string, number> = {};
  for (const [kod, v] of Object.entries(sve)) if (!MAKRO.has(kod)) n[kod] = v;
  const o: Obrok = {
    ime: ime.trim().slice(0, 120),
    kcal: Math.round(sve.kcal ?? 0),
    p: jedna(sve.protein_g ?? 0),
    u: jedna(sve.carbs_g ?? 0),
    m: jedna(sve.fat_g ?? 0),
    g,
  };
  if (Object.keys(n).length) o.n = n;
  if (izvor) o.izvor = izvor.slice(0, 60);
  return o;
}

/** Vrijednosti na 100 g iz porcije; null kad obrok nema grame. */
export function na100IzObroka(o: Obrok): Record<string, number> | null {
  if (!o.g || o.g <= 0) return null;
  const k = 100 / o.g;
  const izlaz: Record<string, number> = {
    kcal: Math.round(o.kcal * k),
    protein_g: zaokruzi(o.p * k),
    carbs_g: zaokruzi(o.u * k),
    fat_g: zaokruzi(o.m * k),
  };
  for (const [kod, v] of Object.entries(o.n ?? {})) izlaz[kod] = zaokruzi(v * k);
  return izlaz;
}

/** Ista hrana, druga kolicina. Bez grama nema omjera, pa obrok ostaje kakav je. */
export function promijeniKolicinu(o: Obrok, grama: number): Obrok {
  if (!o.g || o.g <= 0 || !(grama > 0)) return o;
  const g = Math.round(grama * 10) / 10;
  const k = g / o.g;
  const novi: Obrok = { ...o, kcal: Math.round(o.kcal * k), p: jedna(o.p * k), u: jedna(o.u * k), m: jedna(o.m * k), g };
  if (o.n) novi.n = Object.fromEntries(Object.entries(o.n).map(([kod, v]) => [kod, zaokruzi(v * k)]));
  return novi;
}

// Stari zapisi imaju grame u imenu ("Zobene pahuljice 60 g").
const STARO = /^(.*\S)\s+(\d+(?:[.,]\d+)?)\s*g$/;

/** Ime bez grama i grami, i za stare zapise. */
export function imeIGrami(o: Obrok): { ime: string; g: number | null } {
  if (o.g && o.g > 0) return { ime: o.ime, g: o.g };
  const m = STARO.exec(o.ime);
  if (m) return { ime: m[1], g: Number(m[2].replace(',', '.')) };
  return { ime: o.ime, g: null };
}

export type Nedavno = { ime: string; na100: Record<string, number>; izvor?: string; g: number };

/** Zadnje razlicite namirnice s gramima, najnovije prve. Iz povijesti obroka, bez posebnog spremista. */
export function nedavno(hrana: Record<string, Obrok[]>, koliko = 8): Nedavno[] {
  const izlaz: Nedavno[] = [];
  const vidjeno = new Set<string>();
  const datumi = Object.keys(hrana).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().reverse();
  for (const d of datumi) {
    const obroci = hrana[d] ?? [];
    for (let i = obroci.length - 1; i >= 0; i--) {
      const o = obroci[i];
      const { ime, g } = imeIGrami(o);
      if (!g) continue;
      // Namirnica iz baze se prepoznaje po broju, pa ista hrana upisana na dva jezika nije dvaput.
      const kljuc = o.izvor?.startsWith('baza:') ? o.izvor : ime.toLowerCase();
      if (vidjeno.has(kljuc)) continue;
      const na100 = na100IzObroka({ ...o, g });
      if (!na100) continue;
      vidjeno.add(kljuc);
      izlaz.push({ ime, na100, izvor: o.izvor, g });
      if (izlaz.length >= koliko) return izlaz;
    }
  }
  return izlaz;
}

export type StavkaDana = { kod: string; label: string; iznos: number; jedinica: string; postotak: number | null };

// Prikazuju se ovi, redom iz nutrients.ts. Klorid, fluorid, krom, molibden i biotin
// rijetko imaju podatak, pa bi postotak zavaravao.
const PRIKAZ = NUTRIENTS.filter(
  (n) => (n.category === 'vitamin' || n.category === 'mineral' || ['fiber_g', 'sugar_g', 'satfat_g', 'salt_g'].includes(n.code)) &&
    !['chloride_mg', 'fluoride_mg', 'chromium_ug', 'molybdenum_ug', 'biotin_ug'].includes(n.code),
);

/** Zbroj vitamina, minerala i ostalog za dan, s postotkom EU referentne vrijednosti. */
export function nutrijentiDana(obroci: Obrok[]): { stavke: StavkaDana[]; saPodacima: number; ukupno: number } {
  const zbroj: Record<string, number> = {};
  let saPodacima = 0;
  for (const o of obroci) {
    if (!o.n || !Object.keys(o.n).length) continue;
    saPodacima += 1;
    for (const [kod, v] of Object.entries(o.n)) zbroj[kod] = (zbroj[kod] ?? 0) + (Number(v) || 0);
  }
  const stavke = PRIKAZ.filter((n) => zbroj[n.code] !== undefined).map((n) => ({
    kod: n.code,
    label: n.label,
    iznos: zaokruzi(zbroj[n.code]),
    jedinica: n.unit === 'ug' ? 'µg' : n.unit,
    postotak: n.reference ? Math.round((zbroj[n.code] / n.reference) * 100) : null,
  }));
  return { stavke, saPodacima, ukupno: obroci.length };
}
