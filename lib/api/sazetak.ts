import type { AktivnostRed, KardioRed, Podaci, ProfilRed } from './podaci';
import { ACTIVITY_FACTORS, type ActivityLevel, type Targets } from '../../src/domain/tdee';
import { REGIMES, targetsForDay, type RegimeId } from '../../src/domain/regimes';

const zaokruzi = (n: number, dec = 0) => {
  const f = 10 ** dec;
  return Math.round(n * f) / f;
};

const broj = (v: unknown) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};

/** Broj iz baze, ili null kad ga nema. Nula je valjan podatak (npr. duboki san). */
const iznos = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Za san, HRV i puls nula znaci da podatka nema, ne da je izmjeren. */
const ima = (v: unknown): v is number => iznos(v) !== null && (v as number) > 0;
const imaIliNula = (v: unknown): v is number => iznos(v) !== null;

const zbrojNiza = (v: number[]) => v.reduce((s, x) => s + x, 0);

const prosjek = (v: number[]): number | null => (v.length ? zbrojNiza(v) / v.length : null);

const medijan = (v: number[]): number | null => {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const pola = Math.floor(s.length / 2);
  return s.length % 2 ? s[pola] : (s[pola - 1] + s[pola]) / 2;
};

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** Osnova: medijan prve polovice razdoblja, da kasniji dani ne pomaknu prag. */
function osnovaPrvePolovice(vrijednosti: number[]): number | null {
  if (!vrijednosti.length) return null;
  const pola = Math.max(1, Math.ceil(vrijednosti.length / 2));
  return medijan(vrijednosti.slice(0, pola));
}

function e1rm(kg: number, reps: number) {
  if (kg <= 0 || reps <= 0) return 0;
  return Math.round(kg * (1 + reps / 30));
}

export type Oporavak = {
  dana_s_podacima: number;
  prosjek_san_min: number | null;
  prosjek_duboki_min: number | null;
  prosjek_rem_min: number | null;
  efikasnost_san_pct: number | null;
  prosjek_hrv_ms: number | null;
  osnova_hrv_ms: number | null;
  prosjek_puls_odmor: number | null;
  prosjek_spo2_pct: number | null;
  prosjek_disanje_bpm: number | null;
  spremnost: number | null;
};

export type KardioSazetak = {
  broj: number;
  ukupno_min: number;
  ukupno_kcal: number;
  min_po_zonama: { lako: number; umjereno: number; jako: number; vrh: number };
  azm_min_prosjek: number | null;
  po_tipu: { tip: string; broj: number; prosjek_min: number; prosjek_puls: number | null }[];
  najduzi: { tip: string | null; naziv: string | null; min: number; kcal: number; datum: string } | null;
  zadnji: { datum: string; tip: string | null; naziv: string | null; min: number; kcal: number } | null;
};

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
    /** Koliko dana s hranom je bilo dana treninga; ostali se mjere prema cilju za odmor. */
    dana_treninga: number;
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
  oporavak: Oporavak;
  kardio: KardioSazetak;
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

const SAN_CILJ_MIN = 480;

/**
 * Oporavak iz uredaja. Svaki prosjek gleda samo dane koji taj podatak imaju,
 * pa kratak tjedan s tri nocna mjerenja ne postaje nula.
 */
export function sastaviOporavak(akt: AktivnostRed[]): Oporavak {
  const dani = [...(akt ?? [])].sort((a, b) => a.datum.localeCompare(b.datum));

  const san = dani.map((d) => d.san_min).filter(ima);
  const duboki = dani.map((d) => d.san_duboki_min).filter(imaIliNula);
  const rem = dani.map((d) => d.san_rem_min).filter(imaIliNula);
  const hrv = dani.map((d) => d.hrv_ms).filter(ima);
  const puls = dani.map((d) => d.puls_odmor).filter(ima);
  const spo2 = dani.map((d) => d.spo2_pct).filter(ima);
  const disanje = dani.map((d) => d.disanje_bpm).filter(ima);

  // Efikasnost se gleda na zbroju, ne na prosjeku omjera: kratka noc ne nosi isto kao duga.
  const sSan = dani.filter((d) => ima(d.san_min));
  const sanUkupno = zbrojNiza(sSan.map((d) => broj(d.san_min)));
  const budanUkupno = zbrojNiza(sSan.map((d) => broj(d.san_budan_min)));
  const efikasnostPct = sanUkupno > 0 ? zaokruzi((sanUkupno / (sanUkupno + budanUkupno)) * 100, 1) : null;

  const prosjekSan = prosjek(san);
  const prosjekHrv = prosjek(hrv);
  const osnovaHrv = osnovaPrvePolovice(hrv);
  const prosjekPuls = prosjek(puls);
  const osnovaPuls = osnovaPrvePolovice(puls);

  // Isti stil kao src/domain/spremnost.ts: svaki dio 0..1, tezine se prenormiraju
  // na dostupne dijelove, pa dan s pola podataka ne dobije umjetno nisku ocjenu.
  const dijelovi: { vrijednost: number; tezina: number }[] = [];

  if (prosjekSan !== null) {
    const duljina = clamp(prosjekSan / SAN_CILJ_MIN);
    const korekcija = efikasnostPct !== null ? 0.7 + 0.3 * clamp(efikasnostPct / 100) : 1;
    dijelovi.push({ vrijednost: clamp(duljina * korekcija), tezina: 0.4 });
  }
  if (prosjekHrv !== null && osnovaHrv !== null && osnovaHrv > 0) {
    const omjer = clamp(prosjekHrv / osnovaHrv, 0.7, 1.2);
    dijelovi.push({ vrijednost: (omjer - 0.7) / 0.5, tezina: 0.35 });
  }
  if (prosjekPuls !== null && osnovaPuls !== null && prosjekPuls > 0) {
    const omjer = clamp(osnovaPuls / prosjekPuls, 0.85, 1.15);
    dijelovi.push({ vrijednost: (omjer - 0.85) / 0.3, tezina: 0.25 });
  }

  const tezina = zbrojNiza(dijelovi.map((d) => d.tezina));
  const spremnost =
    tezina > 0 ? Math.round(100 * clamp(zbrojNiza(dijelovi.map((d) => d.vrijednost * d.tezina)) / tezina)) : null;

  const danaSPodacima = dani.filter(
    (d) =>
      iznos(d.san_min) !== null ||
      iznos(d.hrv_ms) !== null ||
      iznos(d.puls_odmor) !== null ||
      iznos(d.spo2_pct) !== null ||
      iznos(d.disanje_bpm) !== null,
  ).length;

  const prosjekDuboki = prosjek(duboki);
  const prosjekRem = prosjek(rem);
  const prosjekSpo2 = prosjek(spo2);
  const prosjekDisanje = prosjek(disanje);

  return {
    dana_s_podacima: danaSPodacima,
    prosjek_san_min: prosjekSan === null ? null : zaokruzi(prosjekSan),
    prosjek_duboki_min: prosjekDuboki === null ? null : zaokruzi(prosjekDuboki),
    prosjek_rem_min: prosjekRem === null ? null : zaokruzi(prosjekRem),
    efikasnost_san_pct: efikasnostPct,
    prosjek_hrv_ms: prosjekHrv === null ? null : zaokruzi(prosjekHrv, 1),
    osnova_hrv_ms: osnovaHrv === null ? null : zaokruzi(osnovaHrv, 1),
    prosjek_puls_odmor: prosjekPuls === null ? null : zaokruzi(prosjekPuls),
    prosjek_spo2_pct: prosjekSpo2 === null ? null : zaokruzi(prosjekSpo2, 1),
    prosjek_disanje_bpm: prosjekDisanje === null ? null : zaokruzi(prosjekDisanje, 1),
    spremnost,
  };
}

/** Kardio iz Fitbitovih sesija: zbrojevi po zonama, prosjeci po tipu, najduzi i zadnji. */
export function sastaviKardio(kardio: KardioRed[], akt: AktivnostRed[]): KardioSazetak {
  const sesije = kardio ?? [];
  const zone = { lako: 0, umjereno: 0, jako: 0, vrh: 0 };
  const poTipu = new Map<string, { broj: number; min: number; puls: number[] }>();
  let ukupnoMin = 0;
  let ukupnoKcal = 0;
  let najduzi: KardioRed | null = null;
  let zadnji: KardioRed | null = null;

  for (const k of sesije) {
    const min = broj(k.trajanje_min);
    const tip = (typeof k.tip === 'string' && k.tip.trim()) || 'nepoznato';

    ukupnoMin += min;
    ukupnoKcal += broj(k.kcal);
    zone.lako += broj(k.min_lako);
    zone.umjereno += broj(k.min_umjereno);
    zone.jako += broj(k.min_jako);
    zone.vrh += broj(k.min_vrh);

    const red = poTipu.get(tip) ?? { broj: 0, min: 0, puls: [] };
    red.broj += 1;
    red.min += min;
    if (ima(k.puls_prosj)) red.puls.push(Number(k.puls_prosj));
    poTipu.set(tip, red);

    if (!najduzi || min > broj(najduzi.trajanje_min)) najduzi = k;
    if (!zadnji || String(k.pocetak ?? '') > String(zadnji.pocetak ?? '')) zadnji = k;
  }

  const datum = (k: KardioRed | null) =>
    typeof k?.pocetak === 'string' && k.pocetak.length >= 10 ? k.pocetak.slice(0, 10) : '';

  const azm = (akt ?? []).map((a) => a.azm_min).filter(imaIliNula);
  const prosjekAzm = prosjek(azm);

  return {
    broj: sesije.length,
    ukupno_min: zaokruzi(ukupnoMin, 1),
    ukupno_kcal: zaokruzi(ukupnoKcal),
    min_po_zonama: {
      lako: zaokruzi(zone.lako, 1),
      umjereno: zaokruzi(zone.umjereno, 1),
      jako: zaokruzi(zone.jako, 1),
      vrh: zaokruzi(zone.vrh, 1),
    },
    azm_min_prosjek: prosjekAzm === null ? null : zaokruzi(prosjekAzm),
    po_tipu: [...poTipu.entries()]
      .map(([tip, v]) => {
        const p = prosjek(v.puls);
        return {
          tip,
          broj: v.broj,
          prosjek_min: zaokruzi(v.min / v.broj, 1),
          prosjek_puls: p === null ? null : zaokruzi(p),
        };
      })
      .sort((a, b) => b.broj - a.broj || a.tip.localeCompare(b.tip)),
    najduzi:
      najduzi === null
        ? null
        : {
            tip: najduzi.tip,
            naziv: najduzi.naziv,
            min: zaokruzi(broj(najduzi.trajanje_min), 1),
            kcal: zaokruzi(broj(najduzi.kcal)),
            datum: datum(najduzi),
          },
    zadnji:
      zadnji === null
        ? null
        : {
            datum: datum(zadnji),
            tip: zadnji.tip,
            naziv: zadnji.naziv,
            min: zaokruzi(broj(zadnji.trajanje_min), 1),
            kcal: zaokruzi(broj(zadnji.kcal)),
          },
  };
}

export function sastaviSazetak(p: Podaci): Sazetak {
  const obroci = p.obroci ?? [];
  const treninzi = p.treninzi ?? [];
  const checkins = p.checkins ?? [];

  const poDanu = new Map<string, { kcal: number; protein_g: number; ugljik_g: number; masti_g: number }>();
  for (const o of obroci) {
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

  // Dan treninga je dan s barem jednom serijom u Formi, isto kao na pocetnom ekranu (DanasPlan).
  const daniTreninga = new Set(treninzi.filter((t) => broj(t.serija) > 0).map((t) => t.datum));

  const checkini = checkins.filter((c) => c.tezina_kg != null);
  const prvi = checkini[0];
  const zadnji = checkini[checkini.length - 1];
  const tezinaZadnja = zadnji ? broj(zadnji.tezina_kg) : (p.profil?.tezina_kg ?? null);
  const ciljevi = ciljeviZa(p.profil, tezinaZadnja);

  // Odmak od cilja: svaki dan prema svom cilju (trening ili odmor), pa prosjek.
  const odmaci = ciljevi
    ? [...poDanu.entries()].map(([datum, d]) => {
        const cilj = daniTreninga.has(datum) ? ciljevi.trening : ciljevi.odmor;
        return { kcal: d.kcal - cilj.kcal, protein_g: d.protein_g - cilj.proteinG };
      })
    : [];
  const prosjekOdmaka = (kljuc: 'kcal' | 'protein_g') =>
    odmaci.length ? zaokruzi(zbrojNiza(odmaci.map((o) => o[kljuc])) / odmaci.length) : null;

  let promjenaTjedna: number | null = null;
  if (prvi && zadnji && prvi.datum !== zadnji.datum) {
    const dana = Math.max(1, Math.round((Date.parse(zadnji.datum) - Date.parse(prvi.datum)) / 86_400_000));
    promjenaTjedna = zaokruzi(((broj(zadnji.tezina_kg) - broj(prvi.tezina_kg)) / dana) * 7, 2);
  }

  const poProgramu = new Map<string, number>();
  const poVjezbi = new Map<string, { serija: number; najbolji_e1rm: number }>();
  let volumen = 0;
  for (const t of treninzi) {
    volumen += broj(t.volumen_kg);
    poProgramu.set(t.program, (poProgramu.get(t.program) ?? 0) + 1);
    for (const s of t.setovi ?? []) {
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
      dana_treninga: [...poDanu.keys()].filter((d) => daniTreninga.has(d)).length,
      odmak_kcal_od_cilja: prosjekOdmaka('kcal'),
      odmak_protein_g_od_cilja: prosjekOdmaka('protein_g'),
    },
    treninzi: {
      broj: treninzi.length,
      ukupno_volumena_kg: zaokruzi(volumen),
      prosjek_volumena_kg: zaokruzi(treninzi.length ? volumen / treninzi.length : 0),
      zadnji_datum: treninzi.length ? treninzi[treninzi.length - 1].datum : null,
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
    oporavak: sastaviOporavak(akt),
    kardio: sastaviKardio(p.kardio ?? [], akt),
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
