// Open Food Facts -> nutrijenti na 100 g, s kodovima iz nutrients.ts.
// OFF daje sve "_100g" vrijednosti u gramima (energiju u kcal i kJ), pa se
// vitamini i minerali ovdje pretvaraju u mg i µg kako ih pise na deklaraciji.

import { zaokruzi } from './pretraga';

type Pravilo = [kljucOff: string, kod: string, faktor: number];

const PRAVILA: Pravilo[] = [
  ['proteins', 'protein_g', 1],
  ['carbohydrates', 'carbs_g', 1],
  ['fat', 'fat_g', 1],
  ['saturated-fat', 'satfat_g', 1],
  ['sugars', 'sugar_g', 1],
  ['fiber', 'fiber_g', 1],
  ['salt', 'salt_g', 1],
  ['sodium', 'sodium_mg', 1e3],
  ['vitamin-a', 'vitamin_a_ug', 1e6],
  ['vitamin-d', 'vitamin_d_ug', 1e6],
  ['vitamin-e', 'vitamin_e_mg', 1e3],
  ['vitamin-k', 'vitamin_k_ug', 1e6],
  ['vitamin-c', 'vitamin_c_mg', 1e3],
  ['vitamin-b1', 'thiamin_mg', 1e3],
  ['vitamin-b2', 'riboflavin_mg', 1e3],
  ['vitamin-pp', 'niacin_mg', 1e3],
  ['vitamin-b6', 'vitamin_b6_mg', 1e3],
  ['vitamin-b9', 'folate_ug', 1e6],
  ['folates', 'folate_ug', 1e6],
  ['vitamin-b12', 'vitamin_b12_ug', 1e6],
  ['biotin', 'biotin_ug', 1e6],
  ['pantothenic-acid', 'pantothenic_mg', 1e3],
  ['potassium', 'potassium_mg', 1e3],
  ['chloride', 'chloride_mg', 1e3],
  ['calcium', 'calcium_mg', 1e3],
  ['phosphorus', 'phosphorus_mg', 1e3],
  ['magnesium', 'magnesium_mg', 1e3],
  ['iron', 'iron_mg', 1e3],
  ['zinc', 'zinc_mg', 1e3],
  ['copper', 'copper_mg', 1e3],
  ['manganese', 'manganese_mg', 1e3],
  ['fluoride', 'fluoride_mg', 1e3],
  ['selenium', 'selenium_ug', 1e6],
  ['chromium', 'chromium_ug', 1e6],
  ['molybdenum', 'molybdenum_ug', 1e6],
  ['iodine', 'iodine_ug', 1e6],
];

const broj = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const x = Number(v);
  return Number.isFinite(x) && x >= 0 ? x : null;
};

/**
 * Nutrijenti na 100 g iz OFF "nutriments". Vraca null kad proizvod nema
 * energiju ni osnovne makronutrijente, ili kad su brojevi ocito krivi.
 */
export function nutrijentiIzOff(nutriments: Record<string, unknown> | null | undefined): Record<string, number> | null {
  const n = nutriments ?? {};
  const izlaz: Record<string, number> = {};

  const kcal = broj(n['energy-kcal_100g']) ?? (broj(n['energy_100g']) !== null ? broj(n['energy_100g'])! / 4.184 : null);
  if (kcal !== null) izlaz.kcal = Math.round(kcal);

  for (const [kljuc, kod, faktor] of PRAVILA) {
    if (izlaz[kod] !== undefined) continue;
    const v = broj(n[`${kljuc}_100g`]);
    if (v !== null) izlaz[kod] = zaokruzi(v * faktor);
  }
  if (izlaz.salt_g === undefined && izlaz.sodium_mg !== undefined) izlaz.salt_g = zaokruzi((izlaz.sodium_mg * 2.5) / 1000);

  // Voda i mineralna imaju 0 kcal; to je podatak. Bez ijednog od ovih nema podataka.
  const osnovno = ['kcal', 'protein_g', 'carbs_g', 'fat_g'].filter((k) => izlaz[k] !== undefined);
  if (osnovno.length === 0) return null;
  if ((izlaz.kcal ?? 0) > 950) return null;
  if (['protein_g', 'carbs_g', 'fat_g'].some((k) => (izlaz[k] ?? 0) > 100)) return null;

  // Bez kcal, a s makronutrijentima: Atwaterovi faktori kao na EU deklaraciji.
  if (izlaz.kcal === undefined) {
    izlaz.kcal = Math.round(4 * (izlaz.protein_g ?? 0) + 4 * (izlaz.carbs_g ?? 0) + 9 * (izlaz.fat_g ?? 0));
  }
  for (const k of ['protein_g', 'carbs_g', 'fat_g']) izlaz[k] ??= 0;
  return izlaz;
}

type ProizvodOff = {
  product_name?: string;
  product_name_hr?: string;
  generic_name?: string;
  brands?: string;
  quantity?: string;
};

/** Naziv za prikaz: hrvatski kad postoji, marka ispred kad vec nije u nazivu. */
export function nazivIzOff(p: ProizvodOff, barkod: string): { naziv: string; marka: string | null; kolicina: string | null } {
  const naziv = (p.product_name_hr || p.product_name || p.generic_name || '').trim() || `Proizvod ${barkod}`;
  const marka = (p.brands ?? '').split(',')[0]?.trim() || null;
  const kolicina = (p.quantity ?? '').trim() || null;
  return { naziv: naziv.slice(0, 200), marka: marka ? marka.slice(0, 120) : null, kolicina: kolicina ? kolicina.slice(0, 60) : null };
}

export function prikazNaziva(naziv: string, marka: string | null): string {
  if (!marka || naziv.toLowerCase().includes(marka.toLowerCase())) return naziv;
  return `${marka} ${naziv}`;
}

/** EAN-13, EAN-8, UPC-A i UPC-E imaju kontrolnu znamenku; krivo procitan kod je ne prolazi. */
export function valjanBarkod(kod: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(kod)) return false;
  const znamenke = kod.split('').map(Number);
  const kontrola = znamenke.pop()!;
  let zbroj = 0;
  for (let i = znamenke.length - 1, k = 3; i >= 0; i--, k = k === 3 ? 1 : 3) zbroj += znamenke[i] * k;
  return (10 - (zbroj % 10)) % 10 === kontrola;
}
