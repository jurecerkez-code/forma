/** Kardio zone: zbrojevi, udjeli i usporedbe iz sekundi po zonama. */

export type ZoneSekundi = { lako: number; umereno: number; jako: number; vrh: number };

export const ZONE = [
  { kljuc: 'lako', naziv: 'Ispod zone', opis: 'Zagrijavanje i hodanje', en: 'Below zones', enOpis: 'Warm up and walking' },
  { kljuc: 'umereno', naziv: 'Sagorijevanje', opis: 'Moze se razgovarati', en: 'Fat burn', enOpis: 'You can talk' },
  { kljuc: 'jako', naziv: 'Kardio', opis: 'Kratke recenice', en: 'Cardio', enOpis: 'Short sentences' },
  { kljuc: 'vrh', naziv: 'Vrh', opis: 'Jedva se govori', en: 'Peak', enOpis: 'Hard to speak' },
] as const;

export type KljucZone = (typeof ZONE)[number]['kljuc'];

export function prazneZone(): ZoneSekundi {
  return { lako: 0, umereno: 0, jako: 0, vrh: 0 };
}

export function ukupnoSekundi(z: Partial<ZoneSekundi> | null | undefined): number {
  if (!z) return 0;
  return (z.lako ?? 0) + (z.umereno ?? 0) + (z.jako ?? 0) + (z.vrh ?? 0);
}

/** Fitbitova aktivna zona minuta: umjereno nosi 1, kardio i vrh po 2. */
export function aktivneZoneMinute(z: Partial<ZoneSekundi> | null | undefined): number {
  if (!z) return 0;
  return Math.round((z.umereno ?? 0) / 60) + 2 * Math.round((z.jako ?? 0) / 60) + 2 * Math.round((z.vrh ?? 0) / 60);
}

export function udjeli(z: Partial<ZoneSekundi> | null | undefined) {
  const uk = ukupnoSekundi(z);
  return ZONE.map((zona) => {
    const sekunde = z?.[zona.kljuc] ?? 0;
    return { ...zona, sekunde, udio: uk > 0 ? sekunde / uk : 0 };
  });
}

export function formatTrajanje(sekunde: number): string {
  const min = Math.round(sekunde / 60);
  if (min <= 0) return '0 min';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

export type Usporedba = { deltaPct: number; smjer: 'gore' | 'dolje' | 'isto' };

/** Razlika prema prosjeku istog tipa treninga; null kad prosjeka nema. */
export function usporedi(vrijednost: number, prosjek: number | null | undefined): Usporedba | null {
  if (!prosjek || prosjek <= 0 || !Number.isFinite(vrijednost)) return null;
  const deltaPct = Math.round(((vrijednost - prosjek) / prosjek) * 100);
  if (Math.abs(deltaPct) < 2) return { deltaPct: 0, smjer: 'isto' };
  return { deltaPct, smjer: deltaPct > 0 ? 'gore' : 'dolje' };
}

/**
 * Naziv treninga za prikaz. Fitbit sam pise naziv na jeziku svoje aplikacije
 * (npr. "Trčanje"), pa ga engleska verzija slaze iz tipa (RUNNING -> Running).
 * Forma upisuje nazive vjezbi, koji su vec na engleskom.
 */
export function nazivTreninga(
  t: { naziv: string | null; tip: string | null; izvor?: string | null },
  j: 'hr' | 'en' = 'hr',
  zamjena = 'Trening',
): string {
  if (j === 'en' && t.izvor !== 'forma' && t.tip) {
    const r = t.tip.replace(/^EXERCISE_TYPE_/, '').replace(/_/g, ' ').toLowerCase().trim();
    if (r) return r.charAt(0).toUpperCase() + r.slice(1);
  }
  return t.naziv ?? t.tip ?? zamjena;
}
