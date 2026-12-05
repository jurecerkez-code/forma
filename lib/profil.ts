'use client';

import { ACTIVITY_FACTORS, type ActivityLevel, type Targets } from '@/src/domain/tdee';
import { REGIMES, targetsForDay, type RegimeId, type DayType } from '@/src/domain/regimes';

const KLJUC = 'forma:profil';

export type Profil = {
  ime: string;
  sex: 'male' | 'female';
  godina: number;
  visinaCm: number;
  tezinaKg: number;
  aktivnost: ActivityLevel;
  rezim: RegimeId;
  danaTjedno: number;
};

const POCETNI: Profil = {
  ime: '',
  sex: 'male',
  godina: 28,
  visinaCm: 180,
  tezinaKg: 80,
  aktivnost: 'moderate',
  rezim: 'cut',
  danaTjedno: 4,
};

export function citajProfil(): Profil {
  try {
    const v = JSON.parse(localStorage.getItem(KLJUC) ?? 'null') as Partial<Profil> | null;
    return { ...POCETNI, ...(v ?? {}) };
  } catch {
    return POCETNI;
  }
}

export function imaProfil() {
  return localStorage.getItem(KLJUC) !== null;
}

export function pisiProfil(p: Profil) {
  localStorage.setItem(KLJUC, JSON.stringify(p));
}

export function dnevniCiljevi(dan: DayType = 'training'): Targets {
  const p = citajProfil();
  return targetsForDay(
    {
      sex: p.sex,
      age: Number(p.godina) || 28,
      heightCm: Number(p.visinaCm) || 180,
      weightKg: Number(p.tezinaKg) || 80,
      activity: p.aktivnost in ACTIVITY_FACTORS ? p.aktivnost : 'moderate',
    },
    p.rezim in REGIMES ? p.rezim : 'cut',
    Number(p.danaTjedno) || 4,
    dan,
  );
}

export { ACTIVITY_FACTORS, REGIMES };
export type { ActivityLevel, RegimeId };
