// Jedno mjesto koje iz reda profila racuna dnevne ciljeve i potrosnju.
// Danas, Izvjestaj i API zovu ovo, pa svi ekrani imaju iste brojeve.

import { ACTIVITY_FACTORS, bmr } from './tdee';
import { targetsForDay, type BodyProfile } from './regimes';
import { imaPodatkeZaCiljeve, profilIzReda, type ProfilPodaci, type ProfilRed } from './profile';
import type { Targets } from './tdee';

export type Ciljevi = {
  profil: ProfilPodaci;
  trening: Targets;
  odmor: Targets;
  /** Bazalni metabolizam, kcal na dan. */
  bmr: number;
  /** Potrosnja uz aktivnost izvan treninga, kcal na dan. */
  tdee: number;
};

export function tijeloIzProfila(p: ProfilPodaci): BodyProfile {
  return { sex: p.sex, age: p.godina, heightCm: p.visinaCm, weightKg: p.tezinaKg, activity: p.aktivnost };
}

/** Null kad profil nije potpun; tada ekran salje na Dobrodosli ili pise da ciljeva nema. */
export function ciljeviIzReda(red: ProfilRed | null | undefined, godinaSada: number): Ciljevi | null {
  const profil = profilIzReda(red, godinaSada);
  if (!imaPodatkeZaCiljeve(profil)) return null;
  const tijelo = tijeloIzProfila(profil);
  const osnova = Math.round(bmr({ ...tijelo, goal: 'maintain' }));
  return {
    profil,
    trening: targetsForDay(tijelo, profil.rezim, profil.danaTjedno, 'training'),
    odmor: targetsForDay(tijelo, profil.rezim, profil.danaTjedno, 'rest'),
    bmr: osnova,
    tdee: Math.round(osnova * ACTIVITY_FACTORS[profil.aktivnost]),
  };
}
