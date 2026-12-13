/**
 * Spremnost: koliko je tijelo spremno za trening, iz pravih podataka s uređaja.
 * Nijedan broj se ne upisuje rukom: sve izlazi iz dana koje je Google Health poslao.
 */

export const SAN_CILJ_MIN = 480;
export const KORACI_CILJ = 10000;

export type DanOporavka = {
  datum: string;
  san_min?: number | null;
  san_duboki_min?: number | null;
  san_rem_min?: number | null;
  san_budan_min?: number | null;
  puls_odmor?: number | null;
  hrv_ms?: number | null;
  koraci?: number | null;
  aktivne_kcal?: number | null;
};

export type DioSpremnosti = {
  kljuc: 'san' | 'hrv' | 'puls' | 'opterecenje';
  label: string;
  vrijednost: number;
  tezina: number;
};

export type Spremnost = {
  ocjena: number;
  razina: 'spremno' | 'umjereno' | 'odmori';
  dijelovi: DioSpremnosti[];
  sanMin: number | null;
  efikasnostSna: number | null;
  hrv: number | null;
  hrvOsnova: number | null;
  puls: number | null;
  pulsOsnova: number | null;
  opterecenje: number | null;
};

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

const ima = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

export function medijan(vrijednosti: number[]): number | null {
  if (!vrijednosti.length) return null;
  const s = [...vrijednosti].sort((a, b) => a - b);
  const pola = Math.floor(s.length / 2);
  return s.length % 2 ? s[pola] : (s[pola - 1] + s[pola]) / 2;
}

/** Osnova je medijan prethodnih dana, bez dana koji se ocjenjuje. */
export function osnova(
  dani: DanOporavka[],
  kljuc: 'hrv_ms' | 'puls_odmor' | 'aktivne_kcal',
  datum: string,
  zadnjih = 28,
): number | null {
  const prije = dani
    .filter((d) => d.datum < datum)
    .slice(-zadnjih)
    .map((d) => d[kljuc])
    .filter(ima);
  return medijan(prije);
}

function dioSna(d: DanOporavka): { vrijednost: number; efikasnost: number | null } | null {
  if (!ima(d.san_min)) return null;
  const budan = d.san_budan_min ?? 0;
  const efikasnost = d.san_min + budan > 0 ? d.san_min / (d.san_min + budan) : null;
  const duboki = d.san_duboki_min ?? 0;
  const rem = d.san_rem_min ?? 0;

  const duljina = clamp(d.san_min / SAN_CILJ_MIN);
  const kor = efikasnost === null ? 1 : 0.7 + 0.3 * clamp(efikasnost);
  const udio = d.san_min > 0 ? (duboki + rem) / d.san_min : 0;
  const dubina = clamp(0.85 + 0.3 * udio, 0.85, 1);

  return { vrijednost: clamp(duljina * kor * dubina), efikasnost };
}

/** Omjer zadnjih 7 dana prema zadnjih 28 dana: 1 znaci da je teret isti kao inace. */
export function omjerTereta(dani: DanOporavka[], datum: string): number | null {
  const doDana = dani.filter((d) => d.datum <= datum);
  const zadnjih7 = doDana.slice(-7).map((d) => d.aktivne_kcal).filter(ima);
  const zadnjih28 = doDana.slice(-28).map((d) => d.aktivne_kcal).filter(ima);
  if (zadnjih7.length < 3 || zadnjih28.length < 10) return null;
  const kratki = zadnjih7.reduce((s, v) => s + v, 0) / zadnjih7.length;
  const dugi = zadnjih28.reduce((s, v) => s + v, 0) / zadnjih28.length;
  return dugi > 0 ? kratki / dugi : null;
}

/** Ocjena sna od 0 do 100: duljina prema cilju, efikasnost i udio dubokog i REM sna. */
export function ocjenaSna(d: DanOporavka): number | null {
  const san = dioSna(d);
  return san ? Math.round(100 * san.vrijednost) : null;
}

export function spremnost(dani: DanOporavka[], datum: string): Spremnost {
  const dan = dani.find((d) => d.datum === datum) ?? { datum };
  const dijelovi: DioSpremnosti[] = [];

  const san = dioSna(dan);
  if (san) {
    dijelovi.push({ kljuc: 'san', label: 'San', vrijednost: san.vrijednost, tezina: 0.4 });
  }

  const hrvOsnova = osnova(dani, 'hrv_ms', datum);
  if (ima(dan.hrv_ms) && ima(hrvOsnova)) {
    const omjer = clamp(dan.hrv_ms / hrvOsnova, 0.7, 1.2);
    dijelovi.push({ kljuc: 'hrv', label: 'HRV', vrijednost: (omjer - 0.7) / 0.5, tezina: 0.25 });
  }

  const pulsOsnova = osnova(dani, 'puls_odmor', datum);
  if (ima(dan.puls_odmor) && ima(pulsOsnova)) {
    const omjer = clamp(pulsOsnova / dan.puls_odmor, 0.85, 1.15);
    dijelovi.push({ kljuc: 'puls', label: 'Puls u miru', vrijednost: (omjer - 0.85) / 0.3, tezina: 0.2 });
  }

  const opterecenje = omjerTereta(dani, datum);
  if (opterecenje !== null) {
    dijelovi.push({
      kljuc: 'opterecenje',
      label: 'Teret',
      vrijednost: clamp(1 - Math.max(0, opterecenje - 1.2) / 0.6),
      tezina: 0.15,
    });
  }

  const ukupnaTezina = dijelovi.reduce((s, d) => s + d.tezina, 0);
  const bodovi = ukupnaTezina > 0 ? dijelovi.reduce((s, d) => s + d.vrijednost * d.tezina, 0) / ukupnaTezina : 0;
  const ocjena = Math.round(100 * clamp(bodovi));

  return {
    ocjena,
    razina: ocjena >= 80 ? 'spremno' : ocjena >= 60 ? 'umjereno' : 'odmori',
    dijelovi,
    sanMin: ima(dan.san_min) ? dan.san_min : null,
    efikasnostSna: san?.efikasnost ?? null,
    hrv: ima(dan.hrv_ms) ? dan.hrv_ms : null,
    hrvOsnova,
    puls: ima(dan.puls_odmor) ? dan.puls_odmor : null,
    pulsOsnova,
    opterecenje,
  };
}

/** Jedna recenica koja kaze sto je odnijelo ocjenu, s brojem iz podataka. */
export function preporuka(s: Spremnost, j: 'hr' | 'en' = 'hr'): string {
  const en = j === 'en';
  const najslabiji = [...s.dijelovi].sort((a, b) => a.vrijednost - b.vrijednost)[0];
  if (!najslabiji) return en ? 'No device data for this day.' : 'Nema podataka s uređaja za ovaj dan.';
  if (najslabiji.vrijednost > 0.85) {
    if (en)
      return s.razina === 'spremno'
        ? 'Sleep, HRV and pulse are at your baseline, you can train hard.'
        : 'The data looks good, but there is too little of it for a higher score.';
    return s.razina === 'spremno'
      ? 'San, HRV i puls su na razini osnove, možeš ići na težak trening.'
      : 'Podaci su dobri, ali ih je premalo za jaču ocjenu.';
  }

  if (najslabiji.kljuc === 'san' && s.sanMin !== null) {
    const h = Math.floor(s.sanMin / 60);
    const m = Math.round(s.sanMin % 60);
    if (en) return m === 0 ? `You slept ${h} h, the goal is 8 h.` : `You slept ${h} h ${m} min, the goal is 8 h.`;
    return m === 0 ? `Spavao si ${h} h, cilj je 8 h.` : `Spavao si ${h} h ${m} min, cilj je 8 h.`;
  }
  if (najslabiji.kljuc === 'hrv' && s.hrv !== null && s.hrvOsnova !== null) {
    const postotak = Math.round((s.hrv / s.hrvOsnova - 1) * 100);
    if (en) return `HRV is ${Math.abs(postotak)}% ${postotak < 0 ? 'below' : 'above'} your baseline of ${Math.round(s.hrvOsnova)} ms.`;
    return `HRV je ${Math.abs(postotak)}% ${postotak < 0 ? 'ispod' : 'iznad'} osnove od ${Math.round(s.hrvOsnova)} ms.`;
  }
  if (najslabiji.kljuc === 'puls' && s.puls !== null && s.pulsOsnova !== null) {
    if (en) return `Resting pulse is ${s.puls} against a baseline of ${Math.round(s.pulsOsnova)}.`;
    return `Puls u miru je ${s.puls} prema osnovi od ${Math.round(s.pulsOsnova)}.`;
  }
  if (najslabiji.kljuc === 'opterecenje' && s.opterecenje !== null) {
    if (en) return `Your load over the last 7 days is ${Math.round(s.opterecenje * 100)}% of the monthly average, more than you are used to.`;
    return `Zadnjih 7 dana teret je ${Math.round(s.opterecenje * 100)}% prosjeka mjeseca, više nego što si navikao.`;
  }
  return en ? 'The score is based on the data available.' : 'Ocjena je izvedena iz dostupnih podataka.';
}

/** Aktivne kalorije koje dan trazi da bi potrosnja dosla do odrzavanja. */
export function ciljAktivnihKcal(bmr: number, tdee: number): number {
  return Math.max(0, Math.round(tdee - bmr));
}

export function udioCilja(vrijednost: number | null | undefined, cilj: number): number {
  if (!ima(vrijednost) || cilj <= 0) return 0;
  return clamp(vrijednost / cilj, 0, 1);
}
