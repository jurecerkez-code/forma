'use client';

import type { Dan, Program, Vjezba } from '@/app/treniraj/Sesija';

const KLJUC = 'forma:vlastiti';

export type VlastitaVjezba = { name: string; muscle: string; sets: number; repsMin: number; repsMax: number };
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

function uVjezbu(v: VlastitaVjezba): Vjezba {
  return {
    name: v.name,
    muscle: v.muscle || 'vlastito',
    sets: Math.max(1, Math.min(10, v.sets || 3)),
    repsMin: v.repsMin || 8,
    repsMax: v.repsMax || 12,
    rirTarget: 2,
    incrementKg: 2.5,
    media: null,
  };
}

function uDan(d: VlastitiDan, i: number, en = false): Dan {
  return {
    key: d.key || `dan-${i + 1}`,
    name: d.name || `${en ? 'Day' : 'Dan'} ${i + 1}`,
    focus: d.focus ? d.focus.split(',').map((s) => s.trim()).filter(Boolean) : [],
    exercises: d.exercises.map(uVjezbu),
  };
}

export function vlastitiProgram(j: 'hr' | 'en' = 'hr'): Program | null {
  const en = j === 'en';
  const v = citajVlastiti();
  const dani = v.days.filter((d) => d.exercises.length > 0);
  if (!dani.length) return null;
  return {
    id: 'custom',
    name: en ? 'Custom' : 'Vlastiti',
    summary: en ? 'Your program, the way you built it.' : 'Tvoj program, kako si ga složio.',
    daysPerWeek: dani.length,
    days: dani.map((d, i) => uDan(d, i, en)),
  };
}
