import type { Podaci, ProfilRed } from '@/lib/api/podaci';
import { ACTIVITY_FACTORS, type ActivityLevel, type Targets } from '@/src/domain/tdee';
import { REGIMES, targetsForDay, type RegimeId } from '@/src/domain/regimes';

const zaokruzi = (n: number, dec = 0) => {
  const f = 10 ** dec;
  return Math.round(n * f) / f;
};

const broj = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function e1rm(kg: number, reps: number) {
  if (kg <= 0 || reps <= 0) return 0;
  return Math.round(kg * (1 + reps / 30));
}

export type Sazetak = {
  razdoblje: { od: string; do: string; dana: number };
  profil: {
    ime: string | null;
    visina_cm: number | null;
    godina: number | null;
    rezim: string | null;
    treninga_tjedno: number | null;
  } | null;
  ciljevi: { trening: Targets; odmor: Targets } | null;
  prehrana: {
    dana_s_hranom: number;
    prosjek: { kcal: number; protein_g: number; ugljik_g: number; masti_g: number };
    zadnjih_7_dana: { kcal: number; protein_g: number; dana: number };
    odmak_kcal_od_cilja: number | null;
    odmak_protein_g_od_cilja: number | null;
  };
  treninzi: {
    broj: number;
    ukupno_volumena_kg: number;
    prosjek_volumena_kg: number;
    zadnji_datum: string | null;
    po_programu: { program: string; broj: number }[];
    top_vjezbe: { vjezba: string; serija: number; najbolji_e1rm: number }[];
  };
  aktivnost: {
    dana_s_podacima: number;
    prosjek_koraka: number;
    prosjek_aktivnih_kcal: number;
    najvise_koraka: number;
  } | null;
  tezina: {
    mjerenja: number;
    prva_kg: number;
    zadnja_kg: number;
    promjena_kg: number;
    tjedna_promjena_kg: number | null;
    zadnji_datum: string;
  } | null;
};

function ciljeviZa(p: ProfilRed | null, tezina: number | null): Sazetak['ciljevi'] {
  if (!p || !p.spol || !p.godina_rodenja || !p.visina_cm || !tezina) return null;

  const godina = new Date().getUTCFullYear() - p.godina_rodenja;
  const aktivnost = (p.aktivnost && p.aktivnost in ACTIVITY_FACTORS ? p.aktivnost : 'moderate') as ActivityLevel;
  const rezim = (p.rezim && p.rezim in REGIMES ? p.rezim : 'maintain') as RegimeId;
  const tjedno = p.treninga_tjedno && p.treninga_tjedno >= 1 && p.treninga_tjedno <= 7 ? p.treninga_tjedno : 3;

  const tijelo = { sex: p.spol, age: godina, heightCm: p.visina_cm, weightKg: tezina, activity: aktivnost };
  return {
    trening: targetsForDay(tijelo, rezim, tjedno, 'training'),
    odmor: targetsForDay(tijelo, rezim, tjedno, 'rest'),
  };
}

export function sastaviSazetak(p: Podaci): Sazetak {
  const poDanu = new Map<string, { kcal: number; protein_g: number; ugljik_g: number; masti_g: number }>();
  for (const o of p.obroci) {
    const d = poDanu.get(o.datum) ?? { kcal: 0, protein_g: 0, ugljik_g: 0, masti_g: 0 };
    d.kcal += broj(o.kcal);
    d.protein_g += broj(o.protein_g);
    d.ugljik_g += broj(o.ugljik_g);
    d.masti_g += broj(o.masti_g);
    poDanu.set(o.datum, d);
  }

  const daniS = [...poDanu.values()];
  const zbroj = (kljuc: keyof (typeof daniS)[number]) => daniS.reduce((s, d) => s + d[kljuc], 0);
  const podijeli = (n: number) => (daniS.length ? n / daniS.length : 0);

  const sedamOd = new Date(Date.parse(p.do + 'T00:00:00Z'));
  sedamOd.setUTCDate(sedamOd.getUTCDate() - 6);
  const sedam = [...poDanu.entries()].filter(([d]) => Date.parse(d + 'T00:00:00Z') >= sedamOd.getTime());

  const checkini = p.checkins.filter((c) => c.tezina_kg != null);
  const prvi = checkini[0];
  const zadnji = checkini[checkini.length - 1];
  const tezinaZadnja = zadnji ? broj(zadnji.tezina_kg) : (p.profil?.tezina_kg ?? null);
  const ciljevi = ciljeviZa(p.profil, tezinaZadnja);
  const treningCilj = ciljevi?.trening;

  let promjenaTjedna: number | null = null;
  if (prvi && zadnji && prvi.datum !== zadnji.datum) {
    const dana = Math.max(1, Math.round((Date.parse(zadnji.datum) - Date.parse(prvi.datum)) / 86_400_000));
    promjenaTjedna = zaokruzi(((broj(zadnji.tezina_kg) - broj(prvi.tezina_kg)) / dana) * 7, 2);
  }

  const poProgramu = new Map<string, number>();
  const poVjezbi = new Map<string, { serija: number; najbolji_e1rm: number }>();
  let volumen = 0;
  for (const t of p.treninzi) {
    volumen += broj(t.volumen_kg);
    poProgramu.set(t.program, (poProgramu.get(t.program) ?? 0) + 1);
    for (const s of t.setovi) {
      const red = poVjezbi.get(s.vjezba) ?? { serija: 0, najbolji_e1rm: 0 };
      red.serija += 1;
      red.najbolji_e1rm = Math.max(red.najbolji_e1rm, e1rm(broj(s.kg), broj(s.ponavljanja)));
      poVjezbi.set(s.vjezba, red);
    }
  }

  const akt = p.aktivnost ?? [];
  const sKoracima = akt.filter((a) => typeof a.koraci === 'number' && a.koraci > 0);

  return {
    razdoblje: { od: p.od, do: p.do, dana: Math.round((Date.parse(p.do) - Date.parse(p.od)) / 86_400_000) + 1 },
    profil: p.profil
      ? {
          ime: p.profil.ime,
          visina_cm: p.profil.visina_cm,
          godina: p.profil.godina_rodenja ? new Date().getUTCFullYear() - p.profil.godina_rodenja : null,
          rezim: p.profil.rezim,
          treninga_tjedno: p.profil.treninga_tjedno,
        }
      : null,
    ciljevi,
    prehrana: {
      dana_s_hranom: daniS.length,
      prosjek: {
        kcal: zaokruzi(podijeli(zbroj('kcal'))),
        protein_g: zaokruzi(podijeli(zbroj('protein_g'))),
        ugljik_g: zaokruzi(podijeli(zbroj('ugljik_g'))),
        masti_g: zaokruzi(podijeli(zbroj('masti_g'))),
      },
      zadnjih_7_dana: {
        kcal: zaokruzi(sedam.length ? sedam.reduce((s, [, d]) => s + d.kcal, 0) / sedam.length : 0),
        protein_g: zaokruzi(sedam.length ? sedam.reduce((s, [, d]) => s + d.protein_g, 0) / sedam.length : 0),
        dana: sedam.length,
      },
      odmak_kcal_od_cilja: treningCilj && daniS.length ? zaokruzi(podijeli(zbroj('kcal')) - treningCilj.kcal) : null,
      odmak_protein_g_od_cilja:
        treningCilj && daniS.length ? zaokruzi(podijeli(zbroj('protein_g')) - treningCilj.proteinG) : null,
    },
    treninzi: {
      broj: p.treninzi.length,
      ukupno_volumena_kg: zaokruzi(volumen),
      prosjek_volumena_kg: zaokruzi(p.treninzi.length ? volumen / p.treninzi.length : 0),
      zadnji_datum: p.treninzi.length ? p.treninzi[p.treninzi.length - 1].datum : null,
      po_programu: [...poProgramu.entries()].map(([program, brojDana]) => ({ program, broj: brojDana })),
      top_vjezbe: [...poVjezbi.entries()]
        .map(([vjezba, v]) => ({ vjezba, ...v }))
        .sort((a, b) => b.najbolji_e1rm - a.najbolji_e1rm)
        .slice(0, 8),
    },
    aktivnost: sKoracima.length
      ? {
          dana_s_podacima: sKoracima.length,
          prosjek_koraka: zaokruzi(sKoracima.reduce((s, a) => s + broj(a.koraci), 0) / sKoracima.length),
          prosjek_aktivnih_kcal: zaokruzi(
            akt.filter((a) => a.aktivne_kcal != null).reduce((s, a) => s + broj(a.aktivne_kcal), 0) /
              Math.max(1, akt.filter((a) => a.aktivne_kcal != null).length),
          ),
          najvise_koraka: Math.max(...sKoracima.map((a) => broj(a.koraci))),
        }
      : null,
    tezina:
      prvi && zadnji && tezinaZadnja != null
        ? {
            mjerenja: checkini.length,
            prva_kg: broj(prvi.tezina_kg),
            zadnja_kg: broj(zadnji.tezina_kg),
            promjena_kg: zaokruzi(broj(zadnji.tezina_kg) - broj(prvi.tezina_kg), 1),
            tjedna_promjena_kg: promjenaTjedna,
            zadnji_datum: zadnji.datum,
          }
        : null,
  };
}
