'use client';

export type SetLog = { kg: string; reps: string; gotov: boolean };
export type Log = Record<string, Record<string, Record<string, SetLog[]>>>;

export type Checkin = {
  kg?: string;
  struk?: string;
  ruka?: string;
  noga?: string;
  foto?: string[];
};

export type Checkini = Record<string, Checkin>;

export type Obrok = { ime: string; kcal: number; p: number; u: number; m: number };
export type Hrana = Record<string, Obrok[]>;

const KLJUC = {
  log: 'forma:log',
  checkin: 'forma:checkin',
  hrana: 'forma:hrana',
};

export function danas(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function citaj<T>(vrsta: keyof typeof KLJUC): T {
  if (typeof window === 'undefined') return {} as T;
  try {
    return JSON.parse(localStorage.getItem(KLJUC[vrsta]) ?? '{}') as T;
  } catch {
    return {} as T;
  }
}

export function pisi<T>(vrsta: keyof typeof KLJUC, vrijednost: T) {
  localStorage.setItem(KLJUC[vrsta], JSON.stringify(vrijednost));
}

export function obujam(log: Log, datum: string) {
  let kg = 0;
  let serija = 0;
  for (const dan of Object.values(log[datum] ?? {})) {
    for (const setovi of Object.values(dan)) {
      for (const s of setovi) {
        if (!s.gotov) continue;
        serija += 1;
        kg += Number(s.kg.replace(',', '.')) * Number(s.reps) || 0;
      }
    }
  }
  return { kg: Math.round(kg), serija };
}

export function zbrojiHranu(obroci: Obrok[] = []) {
  return obroci.reduce(
    (z, o) => ({
      kcal: z.kcal + (Number(o.kcal) || 0),
      p: z.p + (Number(o.p) || 0),
      u: z.u + (Number(o.u) || 0),
      m: z.m + (Number(o.m) || 0),
    }),
    { kcal: 0, p: 0, u: 0, m: 0 },
  );
}

// Slika se smanjuje prije spremanja da lokalni prostor ne pukne.
export async function smanjiSliku(file: File, max = 900): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const skala = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const platno = document.createElement('canvas');
  platno.width = Math.round(bitmap.width * skala);
  platno.height = Math.round(bitmap.height * skala);
  platno.getContext('2d')!.drawImage(bitmap, 0, 0, platno.width, platno.height);
  return platno.toDataURL('image/jpeg', 0.72);
}
