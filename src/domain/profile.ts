export type ProfilBrojevi = {
  godina: number;
  visinaCm: number;
  tezinaKg: number;
  danaTjedno: number;
};

// A cleared input becomes 0 or NaN, and the engine throws on that.
// Goals only exist when all four numbers are really filled in.
export function imaPodatkeZaCiljeve(p: ProfilBrojevi): boolean {
  return (
    Number.isFinite(p.godina) &&
    Number.isFinite(p.visinaCm) &&
    Number.isFinite(p.tezinaKg) &&
    Number.isFinite(p.danaTjedno) &&
    p.godina > 0 &&
    p.visinaCm > 0 &&
    p.tezinaKg > 0 &&
    p.danaTjedno > 0
  );
}

export type ProfilRed = {
  name?: string | null;
  sex?: string | null;
  birth_year?: number | null;
  height_cm?: number | string | null;
  weight_kg?: number | string | null;
  activity?: string | null;
  regime?: string | null;
  training_days?: number | null;
};

export type ProfilPodaci = {
  ime: string;
  sex: 'male' | 'female';
  godina: number;
  visinaCm: number;
  tezinaKg: number;
  aktivnost: 'sedentary' | 'light' | 'moderate' | 'heavy' | 'athlete';
  rezim: 'cut' | 'maintain' | 'gain_muscle';
  danaTjedno: number;
};

const AKTIVNOSTI = ['sedentary', 'light', 'moderate', 'heavy', 'athlete'] as const;
const REZIMI = ['cut', 'maintain', 'gain_muscle'] as const;

/**
 * Red iz forma.profiles u oblik koji koriste ekrani. Baza cuva godinu rodjenja,
 * ekran pita godine; ova funkcija je jedino mjesto gdje se jedno pretvara u drugo.
 * Polja kojih nema postaju 0, pa imaPodatkeZaCiljeve kaze da profil nije gotov.
 */
export function profilIzReda(red: ProfilRed | null | undefined, godinaSada: number): ProfilPodaci {
  const r = red ?? {};
  const aktivnost = AKTIVNOSTI.find((a) => a === r.activity) ?? 'moderate';
  const rezim = REZIMI.find((x) => x === r.regime) ?? 'maintain';
  return {
    ime: r.name ?? '',
    sex: r.sex === 'female' ? 'female' : 'male',
    godina: r.birth_year ? godinaSada - r.birth_year : 0,
    visinaCm: Number(r.height_cm ?? 0) || 0,
    tezinaKg: Number(r.weight_kg ?? 0) || 0,
    aktivnost,
    rezim,
    danaTjedno: r.training_days ?? 0,
  };
}

/** Obrnuto: ono sto ekran posalje postaje red za bazu, s provjerom raspona iz migracije. */
export function redIzProfila(p: ProfilPodaci, godinaSada: number): Required<ProfilRed> | null {
  const godina = Math.round(Number(p.godina));
  const visina = Math.round(Number(p.visinaCm));
  const tezina = Math.round(Number(p.tezinaKg) * 10) / 10;
  const dana = Math.round(Number(p.danaTjedno));
  if (!(godina >= 10 && godina <= 110)) return null;
  if (!(visina >= 100 && visina <= 250)) return null;
  if (!(tezina >= 30 && tezina <= 400)) return null;
  if (!(dana >= 1 && dana <= 7)) return null;
  return {
    name: p.ime?.trim().slice(0, 60) || null,
    sex: p.sex === 'female' ? 'female' : 'male',
    birth_year: godinaSada - godina,
    height_cm: visina,
    weight_kg: tezina,
    activity: AKTIVNOSTI.includes(p.aktivnost) ? p.aktivnost : 'moderate',
    regime: REZIMI.includes(p.rezim) ? p.rezim : 'maintain',
    training_days: dana,
  };
}
