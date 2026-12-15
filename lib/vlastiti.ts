'use client';

import type { Dan, Program, Vjezba } from '@/app/treniraj/Sesija';
import type { ProgramDay } from '@/src/domain/programs';
import { korakOpreme, slikeVjezbe, type VjezbaBaze } from '../src/domain/vjezbe';

const KLJUC = 'forma:vlastiti';

export type VlastitaVjezba = {
  name: string;
  muscle: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  /** Vjezba iz baze: iz oznake idu slike i upute. Nema je kod vjezbe upisane po imenu. */
  id?: string;
  /** Korak kilaze; bez njega 2,5 kg kao prije baze vjezbi. */
  korak?: number;
};
export type VlastitiDan = { key: string; name: string; focus: string; exercises: VlastitaVjezba[] };
export type Vlastiti = { days: VlastitiDan[] };

export function citajVlastiti(): Vlastiti {
  try {
    const v = JSON.parse(localStorage.getItem(KLJUC) ?? 'null') as Vlastiti | null;
    if (!v?.days?.length) return { days: [] };
    return v;
  } catch {
    return { days: [] };
  }
}

export function pisiVlastiti(v: Vlastiti) {
  localStorage.setItem(KLJUC, JSON.stringify(v));
}

export function izBaze(v: VjezbaBaze): VlastitaVjezba {
  return { name: v.i, muscle: v.m, sets: 3, repsMin: 8, repsMax: 12, id: v.id, korak: korakOpreme(v.o) };
}

/** Dani gotovog programa kao pocetak vlastitog, sa slikama iz baze. */
export function izPrograma(dani: ProgramDay[], baza: VjezbaBaze[]): VlastitiDan[] {
  const poImenu = new Map(baza.map((v) => [v.i, v.id]));
  return dani.map((d, i) => ({
    key: `dan-${i + 1}`,
    name: d.name,
    focus: '',
    exercises: d.exercises.map((e) => ({
      name: e.name,
      muscle: e.muscle,
      sets: e.sets,
      repsMin: e.repsMin,
      repsMax: e.repsMax,
      id: poImenu.get(e.name),
      korak: e.incrementKg,
    })),
  }));
}

/** Kljuc novog dana. Zapisani treninzi stoje pod kljucem dana, pa se obrisan ne smije ponoviti dok drugi postoji. */
export function noviKljuc(dani: VlastitiDan[]): string {
  const brojevi = dani.map((d) => Number(/^dan-(\d+)$/.exec(d.key)?.[1] ?? 0));
  return `dan-${Math.max(0, ...brojevi) + 1}`;
}

/**
 * Vlastiti trening ima slike i bez mreze. Sprema ih sam servisni radnik, na poruku:
 * stranica otvorena dok se on aktivira nije pod njegovom kontrolom, pa slike koje bi
 * povukla sama ne bi zavrsile u spremniku.
 */
export async function spremiSlike(v: Vlastiti) {
  if (!('serviceWorker' in navigator)) return;
  const oznake = new Set(v.days.flatMap((d) => d.exercises.map((e) => e.id)).filter((x): x is string => !!x));
  if (!oznake.size) return;
  const poruka = { slike: [...oznake].flatMap(slikeVjezbe) };
  const radnik = await navigator.serviceWorker.ready;
  radnik.active?.postMessage(poruka);
  // Nova verzija aplikacije donosi novog radnika s novim spremnikom.
  navigator.serviceWorker.addEventListener('controllerchange', () => navigator.serviceWorker.controller?.postMessage(poruka), { once: true });
}

function uVjezbu(v: VlastitaVjezba): Vjezba {
  return {
    name: v.name,
    muscle: v.muscle || 'vlastito',
    sets: Math.max(1, Math.min(10, v.sets || 3)),
    repsMin: v.repsMin || 8,
    repsMax: v.repsMax || 12,
    rirTarget: 2,
    incrementKg: v.korak ?? 2.5,
    media: v.id ? { name: v.name, id: v.id, equipment: '', images: slikeVjezbe(v.id), cues: [] } : null,
  };
}

function uDan(d: VlastitiDan, i: number, en = false): Dan {
  const misici = [...new Set(d.exercises.map((e) => e.muscle).filter(Boolean))];
  return {
    key: d.key || `dan-${i + 1}`,
    name: d.name || `${en ? 'Day' : 'Dan'} ${i + 1}`,
    // Misici se citaju iz vjezbi; rucni upis vrijedi za stare programe bez baze.
    focus: misici.length ? misici : d.focus ? d.focus.split(',').map((s) => s.trim()).filter(Boolean) : [],
    exercises: d.exercises.filter((e) => e.name.trim()).map(uVjezbu),
  };
}

export function vlastitiProgram(j: 'hr' | 'en' = 'hr'): Program | null {
  const en = j === 'en';
  const v = citajVlastiti();
  const dani = v.days.filter((d) => d.exercises.some((e) => e.name.trim()));
  if (!dani.length) return null;
  return {
    id: 'custom',
    name: en ? 'Custom' : 'Vlastiti',
    summary: en ? 'Your program, the way you built it.' : 'Tvoj program, kako si ga složio.',
    daysPerWeek: dani.length,
    days: dani.map((d, i) => uDan(d, i, en)),
  };
}
