// Izmisljena osoba za demo i slike u README-u: 28 godina, 180 cm, 80 kg, cilj misici.
// Trinaest tjedana treninga, hrane, sna i vaganja, unatrag od danas. Bez slucajnih
// brojeva, pa isti dan uvijek daje iste podatke. Nista odavde nije ni od koga stvarnog.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TJEDANA = 13;
const DANA = TJEDANA * 7;

// [vjezba, serija, pocetna kilaza, korak, ponavljanja od, do]; korak 0 znaci da vjezba stoji na vrhu raspona.
export const TRENINZI = {
  jurin_upper_1: [
    ['Smith Machine Incline Press', 4, 50, 2.5, 8, 12],
    ['Lat Pulldown', 4, 50, 2.5, 8, 12],
    ['Machine Chest Press', 3, 45, 2.5, 8, 12],
    ['Seated Cable Row', 3, 45, 2.5, 10, 12],
    ['Lateral Raise', 4, 8, 1, 12, 15],
  ],
  jurin_lower: [
    ['Leg Press', 4, 140, 5, 8, 12],
    ['Romanian Deadlift', 3, 70, 2.5, 8, 12],
    ['Leg Extension', 3, 45, 2.5, 10, 15],
    ['Leg Curl', 3, 40, 0, 10, 15],
    ['Standing Calf Raise', 4, 60, 5, 12, 15],
  ],
  jurin_upper_2: [
    ['Incline Dumbbell Press', 3, 24, 2, 8, 12],
    ['Close Grip Pulldown', 4, 50, 2.5, 8, 12],
    ['Machine Fly', 3, 40, 2.5, 10, 15],
    ['Seated Cable Row', 3, 45, 2.5, 10, 12],
    ['Lateral Raise', 3, 8, 1, 12, 15],
    ['Face Pull', 3, 20, 2.5, 12, 15],
  ],
  jurin_ruke: [
    ['EZ Bar Curl', 3, 25, 2.5, 8, 12],
    ['Skull Crusher', 3, 25, 2.5, 8, 12],
    ['Dumbbell Curl', 3, 12, 2, 10, 12],
    ['Overhead Triceps Extension', 3, 20, 2.5, 10, 12],
    ['Cable Curl', 3, 20, 0, 12, 15],
    ['Triceps Pushdown', 3, 25, 2.5, 12, 15],
    ['Reverse Grip Triceps Pushdown', 3, 15, 2.5, 12, 15],
  ],
};

// Dan u tjednu (0 nedjelja) u kojem je koji trening.
const RASPORED = { 1: 'jurin_upper_1', 2: 'jurin_lower', 4: 'jurin_upper_2', 5: 'jurin_ruke' };

/** Tri treninga po krugu: dno raspona, sredina, vrh, pa veca kilaza. */
function setovi([, serija, kg, korak, od, do_], tjedan) {
  const reps = korak === 0 ? do_ : [od, Math.round((od + do_) / 2), do_][tjedan % 3];
  const tezina = kg + Math.floor(tjedan / 3) * korak;
  return Array.from({ length: serija }, (_, i) => ({ set_no: i + 1, kg: tezina, reps, gotov: true }));
}

const DORUCAK = [['c9311', 80], ['h4', 30], ['c13005', 120], ['c19041', 300]];
const RUCAK = [['c36018', 200], ['c9104', 300], ['c20304', 200], ['c17270', 15]];
const UZINA = [['c19860', 250], ['c15000', 40]];
const VECERA = [['c25996', 180], ['c4003', 400], ['c17270', 10]];
const DAN_TRENINGA = [['c7110', 120], ['c26039', 120]];

const MAKRO = ['kcal', 'protein_g', 'carbs_g', 'fat_g'];

function obroci(baza, popis) {
  return popis.map(([id, g]) => {
    const { i: ime, n } = baza.get(id);
    const r = (kod) => Math.round(((n[kod] ?? 0) * g) / 10) / 10;
    const ostalo = Object.fromEntries(Object.entries(n).filter(([k]) => !MAKRO.includes(k)).map(([k, v]) => [k, Math.round(v * g) / 100]));
    return { ime, kcal: Math.round(r('kcal')), p: r('protein_g'), u: r('carbs_g'), m: r('fat_g'), g, n: ostalo, izvor: `baza:${id}` };
  });
}

/** @param {string} danas YYYY-MM-DD, dan u zoni korisnika */
export function demoPodaci(danas, id) {
  const baza = new Map(
    JSON.parse(readFileSync(fileURLToPath(new URL('../public/podaci/namirnice.json', import.meta.url)), 'utf8')).namirnice.map((x) => [x.id, x]),
  );
  const nula = Date.parse(`${danas}T00:00:00Z`);
  const iso = (i) => new Date(nula - i * 86_400_000).toISOString().slice(0, 10);

  const promjene = [];
  const aktivnost = [];
  const uredaji = [];
  let redni = 0;
  const dodaj = (vrsta, datum, sadrzaj) =>
    promjene.push({ vrsta, datum, sadrzaj, ts: new Date(nula - 86_400_000 + redni++ * 1000).toISOString() });

  for (let i = DANA - 1; i >= 0; i--) {
    const datum = iso(i);
    const n = DANA - 1 - i; // redni broj dana od pocetka
    const tjedan = Math.floor(n / 7);
    const dan = new Date(`${datum}T00:00:00Z`).getUTCDay();
    const trening = RASPORED[dan];

    // Danas je tek podne: dorucak i rucak su upisani, trening jos nije.
    if (trening && i > 0) {
      dodaj('log', datum, { [`jurin:${trening}`]: Object.fromEntries(TRENINZI[trening].map((v) => [v[0], setovi(v, tjedan)])) });
    }
    dodaj('hrana', datum, obroci(baza, i === 0 ? [...DORUCAK, ...RUCAK] : [...DORUCAK, ...RUCAK, ...UZINA, ...VECERA, ...(trening ? DAN_TRENINGA : [])]));
    if (dan === 1) {
      dodaj('checkin', datum, { kg: Math.round((76.8 + tjedan * 0.25) * 10) / 10, struk: 84, ruka: Math.round((35 + tjedan * 0.1) * 10) / 10, noga: 57, foto: [] });
    }

    const san = 372 + ((n * 37) % 75);
    aktivnost.push({
      user_id: id, datum, koraci: 6200 + ((n * 2371) % 5600), aktivne_kcal: 320 + ((n * 97) % 260), dist_m: 4600 + ((n * 811) % 4200),
      ukupno_kcal: 2700 + ((n * 53) % 420), tezina_kg: null, san_min: san, san_duboki_min: Math.round(san * 0.19), san_rem_min: Math.round(san * 0.23),
      san_budan_min: 18 + (n % 14), puls_odmor: 54 + (n % 4), hrv_ms: 78 + ((n * 7) % 18), azm_min: 14 + ((n * 13) % 34),
      zona_sagor_min: 8 + (n % 20), zona_kardio_min: n % 9, zona_vrh_min: n % 4 === 0 ? 2 : 0, spo2_pct: 96.1, disanje_bpm: 14.1,
    });
    if (dan === 3 || dan === 6) {
      uredaji.push({
        id: `d${n}`, user_id: id, vanjski_id: `d${n}`, datum, pocetak: `${datum}T16:10:00Z`, kraj: `${datum}T16:42:00Z`, tip: 'running', naziv: 'Trčanje',
        trajanje_s: 1800 + ((n * 60) % 540), kcal: 290 + (n % 60), dist_m: 4800 + ((n * 130) % 1400), koraci: 4700, puls_prosj: 142 + (n % 8),
        zona_lako_s: 300, zona_umereno_s: 780, zona_jako_s: 660, zona_vrh_s: 60,
      });
    }
  }

  return {
    profil: {
      id, name: 'Marko', sex: 'male', birth_year: Number(danas.slice(0, 4)) - 28, height_cm: 180, weight_kg: 80,
      activity: 'moderate', regime: 'gain_muscle', training_days: 4,
    },
    promjene,
    aktivnost,
    uredaji,
  };
}
