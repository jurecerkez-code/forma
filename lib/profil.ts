'use client';

import { ACTIVITY_FACTORS, type ActivityLevel, type Targets } from '@/src/domain/tdee';
import { REGIMES, targetsForDay, type RegimeId, type DayType } from '@/src/domain/regimes';
import { imaPodatkeZaCiljeve, type ProfilPodaci } from '@/src/domain/profile';

export { imaPodatkeZaCiljeve };

const KLJUC = 'forma:profil';

export type Profil = ProfilPodaci;

// Prazan profil, bez izmisljenih brojeva: dok korisnik ne upise svoje, ciljeva nema.
const POCETNI: Profil = {
  ime: '',
  sex: 'male',
  godina: 0,
  visinaCm: 0,
  tezinaKg: 0,
  aktivnost: 'moderate',
  rezim: 'maintain',
  danaTjedno: 0,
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

export function dnevniCiljevi(dan: DayType = 'training'): Targets | null {
  const p = citajProfil();
  if (!imaPodatkeZaCiljeve(p)) return null;
  return targetsForDay(
    {
      sex: p.sex,
      age: Number(p.godina),
      heightCm: Number(p.visinaCm),
      weightKg: Number(p.tezinaKg),
      activity: p.aktivnost in ACTIVITY_FACTORS ? p.aktivnost : 'moderate',
    },
    p.rezim in REGIMES ? p.rezim : 'cut',
    Number(p.danaTjedno),
    dan,
  );
}

export { ACTIVITY_FACTORS, REGIMES };
export type { ActivityLevel, RegimeId };
