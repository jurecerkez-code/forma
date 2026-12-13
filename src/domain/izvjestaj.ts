/**
 * Izvještaj: brojevi za razdoblje i po jedna rečenica po bloku.
 * Bez modela. Ako podataka nema, blok to kaže, ne izmišlja.
 */

import { daysBetween, eachDay } from './dates';

/** Jedan dan, već sveden na ono što izvještaj koristi. */

/** Hrvatska mnozina: 1 serija, 2 do 4 serije, 5 i vise serija (21 serija, 22 serije). */
export function oblikSerija(n: number): string {
  const d = Math.abs(Math.round(n)) % 100;
  const j = d % 10;
  if (j === 1 && d !== 11) return 'serija';
  if (j >= 2 && j <= 4 && (d < 12 || d > 14)) return 'serije';
  return 'serija';
}

export type UnosDana = {
  datum: string;
  kcal: number | null;
  protein_g: number | null;
  ugljik_g: number | null;
  masti_g: number | null;
  volumen_kg: number | null;
  serija: number | null;
  tezina_kg: number | null;
  koraci: number | null;
  san_min: number | null;
  san_budan_min: number | null;
  azm_min: number | null;
  kardio_broj: number;
  kardio_min: number;
  kardio_km: number;
};

export type Ciljevi = {
  kcalTrening: number;
  kcalOdmor: number;
  proteinTrening: number;
  proteinOdmor: number;
  /** Planiranih treninga u tjednu. */
  danaTreninga: number;
};

export type Blok = {
  kljuc: 'kalorije' | 'protein' | 'trening' | 'kardio' | 'tezina' | 'san' | 'koraci';
  naslov: string;
  broj: string;
  jedinica: string;
  recenica: string;
  dana: number;
};

export type Analiza = {
  pomaklo: string[];
  stoji: string[];
  sljedece: string[];
};

export type Izvjestaj = {
  od: string;
  do: string;
  dana: number;
  dovoljno: boolean;
  fali_dana: number;
  blokovi: Blok[];
  analiza: Analiza | null;
};

export type Prethodno = {
  volumen_kg: number | null;
  kcal_prosjek: number | null;
  tezina_kg: number | null;
};

/** Broj na hrvatski način: točka za tisuće, zarez za decimale. Engleski obrnuto. */
export function hrBroj(n: number, dec = 0, j: Jezik = 'hr'): string {
  const f = 10 ** dec;
  const r = Math.round(n * f) / f;
  const [cijeli, decimalni] = r.toFixed(dec).split('.');
  const [tisuce, zarez] = j === 'en' ? [',', '.'] : ['.', ','];
  const sTisucama = cijeli.replace(/\B(?=(\d{3})+(?!\d))/g, tisuce);
  return dec > 0 ? `${sTisucama}${zarez}${decimalni}` : sTisucama;
}

type Jezik = 'hr' | 'en';
type Fmt = (n: number, dec?: number) => string;

/** Tekstovi izvještaja; svaka rečenica nosi broj, na oba jezika isto. */
const TEKST = {
  hr: {
    kalorije: 'Kalorije',
    kcalProsjek: 'kcal prosjek',
    nemaHrane: 'Nema unosa hrane u razdoblju.',
    kcalRec: (b: Fmt, p: number, c: number, u: number, d: number) =>
      `Prosjek ${b(p)} kcal prema cilju ${b(c)}, ${u} od ${d} dana unutar 10 posto.`,
    protein: 'Protein',
    gProsjek: 'g prosjek',
    nemaProteina: 'Nema proteina u unosu.',
    proteinRec: (b: Fmt, p: number, c: number, n: number, d: number) =>
      `Prosjek ${b(p)} g prema cilju ${b(c)} g, cilj pogođen ${n} od ${d} dana.`,
    trening: 'Trening',
    odPlana: (n: number, plan: number) => `${n} od ${plan}`,
    treninga: 'treninga',
    nemaTreninga: 'Nijedan trening nije zabilježen u razdoblju.',
    obujamRec: (b: Fmt, v: number, s: number, promjena: string | null) =>
      `Obujam ${b(v)} kg u ${b(s)} ${oblikSerija(s)}${promjena === null ? '' : `, ${promjena} posto prema prošlom razdoblju`}.`,
    kardio: 'Kardio',
    jedanTrening: 'trening',
    nemaKardia: 'Nema zabilježenog kardia u razdoblju.',
    kardioRec: (b: Fmt, min: number, z: number, km: number) => `${b(min)} minuta treninga, ${b(z)} aktivnih zona minuta, ${b(km, 1)} km.`,
    tezina: 'Težina',
    nemaVaganja: 'Nijedno vaganje u razdoblju.',
    jednoVaganje: (b: Fmt, kg: number) => `Jedno vaganje, ${b(kg, 1)} kg.`,
    tezinaRec: (promjena: string, tjedno: string | null) => `${promjena} kg u razdoblju${tjedno === null ? '' : `, ${tjedno} kg po tjednu`}.`,
    san: 'San',
    prosjek: 'prosjek',
    nemaSna: 'Nema podataka o snu.',
    sanRec: (b: Fmt, e: number) => `Efikasnost ${b(e)} posto, cilj 8 h.`,
    koraci: 'Koraci',
    naDan: 'na dan',
    nemaKoraka: 'Nema koraka u razdoblju.',
    koraciRec: 'Cilj 10.000 koraka na dan.',
    aTezina: (tj: string, b: Fmt, kg: number) => `Težina ${tj} kg po tjednu, sada ${b(kg, 1)} kg.`,
    aObujam: (pr: string, b: Fmt, v: number) => `Obujam treninga ${pr} posto prema prošlom razdoblju, ${b(v)} kg.`,
    aKcal: (u: number, d: number) => `Kalorije unutar 10 posto cilja ${u} od ${d} dana.`,
    aTezinaStoji: (b: Fmt, kg: number) => `Težina stoji na ${b(kg, 1)} kg.`,
    aObujamStoji: (b: Fmt, v: number) => `Obujam stoji na ${b(v)} kg.`,
    aProteinIspod: (n: number, d: number) => `Proteini ispod cilja ${n} od ${d} dana.`,
    aSanIspod: (h: string) => `San ispod 7 h, prosjek ${h}.`,
    aDrziProtein: (b: Fmt, c: number, p: number) => `Drži proteine na ${b(c)} g dnevno, sada ${b(p)} g.`,
    aDodaj: (b: Fmt, pad: number) => `Dodaj ponavljanje ili korak na glavnoj vježbi, obujam je pao ${b(pad, 0)} posto.`,
    aSan: (h: string) => `Diži san na 7 h, sada ${h}.`,
    aDrziKcal: (u: number, d: number) => `Kalorije drži unutar 10 posto cilja, sada ${u} od ${d} dana.`,
    aNistaPomak: 'Nijedan broj se nije pomaknuo izvan granice mjerenja.',
    aNistaStoji: 'Ništa ne stoji, svi brojevi imaju smjer.',
    aNistaMijenjaj: 'Ništa ne mijenjaj, brojevi drže smjer.',
  },
  en: {
    kalorije: 'Calories',
    kcalProsjek: 'kcal average',
    nemaHrane: 'No food logged in this period.',
    kcalRec: (b: Fmt, p: number, c: number, u: number, d: number) =>
      `Average ${b(p)} kcal against a target of ${b(c)}, ${u} of ${d} days within 10 percent.`,
    protein: 'Protein',
    gProsjek: 'g average',
    nemaProteina: 'No protein in the log.',
    proteinRec: (b: Fmt, p: number, c: number, n: number, d: number) =>
      `Average ${b(p)} g against a target of ${b(c)} g, target hit on ${n} of ${d} days.`,
    trening: 'Training',
    odPlana: (n: number, plan: number) => `${n} of ${plan}`,
    treninga: 'workouts',
    nemaTreninga: 'No workout recorded in this period.',
    obujamRec: (b: Fmt, v: number, s: number, promjena: string | null) =>
      `Volume ${b(v)} kg in ${b(s)} ${Math.round(s) === 1 ? 'set' : 'sets'}${promjena === null ? '' : `, ${promjena} percent against the previous period`}.`,
    kardio: 'Cardio',
    jedanTrening: 'workout',
    nemaKardia: 'No cardio recorded in this period.',
    kardioRec: (b: Fmt, min: number, z: number, km: number) => `${b(min)} minutes of workouts, ${b(z)} active zone minutes, ${b(km, 1)} km.`,
    tezina: 'Weight',
    nemaVaganja: 'No weigh-in in this period.',
    jednoVaganje: (b: Fmt, kg: number) => `One weigh-in, ${b(kg, 1)} kg.`,
    tezinaRec: (promjena: string, tjedno: string | null) => `${promjena} kg in the period${tjedno === null ? '' : `, ${tjedno} kg per week`}.`,
    san: 'Sleep',
    prosjek: 'average',
    nemaSna: 'No sleep data.',
    sanRec: (b: Fmt, e: number) => `Efficiency ${b(e)} percent, target 8 h.`,
    koraci: 'Steps',
    naDan: 'per day',
    nemaKoraka: 'No steps in this period.',
    koraciRec: 'Target 10,000 steps per day.',
    aTezina: (tj: string, b: Fmt, kg: number) => `Weight ${tj} kg per week, now ${b(kg, 1)} kg.`,
    aObujam: (pr: string, b: Fmt, v: number) => `Training volume ${pr} percent against the previous period, ${b(v)} kg.`,
    aKcal: (u: number, d: number) => `Calories within 10 percent of target on ${u} of ${d} days.`,
    aTezinaStoji: (b: Fmt, kg: number) => `Weight holds at ${b(kg, 1)} kg.`,
    aObujamStoji: (b: Fmt, v: number) => `Volume holds at ${b(v)} kg.`,
    aProteinIspod: (n: number, d: number) => `Protein below target on ${n} of ${d} days.`,
    aSanIspod: (h: string) => `Sleep under 7 h, average ${h}.`,
    aDrziProtein: (b: Fmt, c: number, p: number) => `Keep protein at ${b(c)} g a day, now ${b(p)} g.`,
    aDodaj: (b: Fmt, pad: number) => `Add a rep or a step on the main lift, volume dropped ${b(pad, 0)} percent.`,
    aSan: (h: string) => `Bring sleep up to 7 h, now ${h}.`,
    aDrziKcal: (u: number, d: number) => `Keep calories within 10 percent of target, now ${u} of ${d} days.`,
    aNistaPomak: 'No number moved beyond the measuring margin.',
    aNistaStoji: 'Nothing is flat, every number has a direction.',
    aNistaMijenjaj: 'Change nothing, the numbers are on track.',
  },
};

const ima = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
const poz = (v: number | null | undefined): v is number => ima(v) && v > 0;

const zbroj = (v: number[]) => v.reduce((s, x) => s + x, 0);
const prosjek = (v: number[]): number | null => (v.length ? zbroj(v) / v.length : null);
const zaokruzi = (n: number, dec = 0) => {
  const f = 10 ** dec;
  return Math.round(n * f) / f;
};

const predznak = (n: number, dec = 1, j: Jezik = 'hr') => `${n >= 0 ? '+' : '-'}${hrBroj(Math.abs(n), dec, j)}`;

/** Cilj za razdoblje: dani treninga nose svoj cilj, ostali dani cilj odmora. */
export function ciljRazdoblja(c: Ciljevi): { kcal: number; protein_g: number } {
  const udio = Math.min(1, Math.max(0, c.danaTreninga / 7));
  return {
    kcal: Math.round(c.kcalTrening * udio + c.kcalOdmor * (1 - udio)),
    protein_g: Math.round(c.proteinTrening * udio + c.proteinOdmor * (1 - udio)),
  };
}

const hhmm = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return `${h} h ${m} min`;
};

export function sastaviIzvjestaj(
  unosi: UnosDana[],
  opcije: { od: string; do: string; ciljevi: Ciljevi; prethodno?: Prethodno | null; jezik?: Jezik },
): Izvjestaj {
  const { od, ciljevi } = opcije;
  const j = opcije.jezik ?? 'hr';
  const T = TEKST[j];
  const b: Fmt = (n, dec = 0) => hrBroj(n, dec, j);
  const pz = (n: number, dec = 1) => predznak(n, dec, j);
  const kraj = opcije.do;
  const dana = daysBetween(od, kraj) + 1;
  const raspon = new Set(eachDay(od, kraj));
  const dani = unosi.filter((u) => raspon.has(u.datum)).sort((a, b) => a.datum.localeCompare(b.datum));

  const cilj = ciljRazdoblja(ciljevi);
  const planirano = Math.round((ciljevi.danaTreninga * dana) / 7);

  // Hrana
  const sHranom = dani.filter((d) => poz(d.kcal));
  const kcalVrijednosti = sHranom.map((d) => d.kcal as number);
  const proteinVrijednosti = sHranom.map((d) => d.protein_g).filter(ima);
  const prosjekKcal = prosjek(kcalVrijednosti);
  const prosjekProteina = prosjek(proteinVrijednosti);
  const unutarCilja = kcalVrijednosti.filter((v) => v >= cilj.kcal * 0.9 && v <= cilj.kcal * 1.1).length;
  const proteinNaCilju = proteinVrijednosti.filter((v) => v >= cilj.protein_g * 0.9).length;

  // Trening
  const sTreningom = dani.filter((d) => poz(d.volumen_kg) || poz(d.serija));
  const volumen = zbroj(sTreningom.map((d) => d.volumen_kg ?? 0));
  const serija = zbroj(sTreningom.map((d) => d.serija ?? 0));
  const prethodniVolumen = opcije.prethodno?.volumen_kg ?? null;
  const promjenaVolumena =
    prethodniVolumen && prethodniVolumen > 0 && volumen > 0 ? zaokruzi(((volumen - prethodniVolumen) / prethodniVolumen) * 100, 0) : null;

  // Kardio
  const kardioSesije = dani.reduce((s, d) => s + (Number(d.kardio_broj) || 0), 0);
  const kardioMin = zbroj(dani.map((d) => d.kardio_min || 0));
  const kardioKm = zbroj(dani.map((d) => d.kardio_km || 0));
  const zoneMin = zbroj(dani.map((d) => d.azm_min ?? 0));

  // Težina
  const sTezinom = dani.filter((d) => poz(d.tezina_kg));
  const prvaTezina = sTezinom.length ? (sTezinom[0].tezina_kg as number) : null;
  const zadnjaTezina = sTezinom.length ? (sTezinom[sTezinom.length - 1].tezina_kg as number) : null;
  const promjenaTezine = prvaTezina !== null && zadnjaTezina !== null ? zaokruzi(zadnjaTezina - prvaTezina, 1) : null;
  const danaTezine = sTezinom.length > 1 ? Math.max(1, daysBetween(sTezinom[0].datum, sTezinom[sTezinom.length - 1].datum)) : null;
  const tjednaTezina = promjenaTezine !== null && danaTezine ? zaokruzi((promjenaTezine / danaTezine) * 7, 2) : null;

  // San i koraci
  const sSanom = dani.filter((d) => poz(d.san_min));
  const prosjekSna = prosjek(sSanom.map((d) => d.san_min as number));
  const sanUkupno = zbroj(sSanom.map((d) => d.san_min as number));
  const budanUkupno = zbroj(sSanom.map((d) => d.san_budan_min ?? 0));
  const efikasnost = sanUkupno > 0 ? zaokruzi((sanUkupno / (sanUkupno + budanUkupno)) * 100, 0) : null;
  const sKoracima = dani.filter((d) => poz(d.koraci));
  const prosjekKoraka = prosjek(sKoracima.map((d) => d.koraci as number));

  const blokovi: Blok[] = [
    {
      kljuc: 'kalorije',
      naslov: T.kalorije,
      broj: prosjekKcal === null ? '–' : b(prosjekKcal),
      jedinica: T.kcalProsjek,
      dana: sHranom.length,
      recenica: prosjekKcal === null ? T.nemaHrane : T.kcalRec(b, prosjekKcal, cilj.kcal, unutarCilja, sHranom.length),
    },
    {
      kljuc: 'protein',
      naslov: T.protein,
      broj: prosjekProteina === null ? '–' : b(prosjekProteina),
      jedinica: T.gProsjek,
      dana: proteinVrijednosti.length,
      recenica:
        prosjekProteina === null
          ? T.nemaProteina
          : T.proteinRec(b, prosjekProteina, cilj.protein_g, proteinNaCilju, proteinVrijednosti.length),
    },
    {
      kljuc: 'trening',
      naslov: T.trening,
      broj: T.odPlana(sTreningom.length, planirano),
      jedinica: T.treninga,
      dana: sTreningom.length,
      recenica:
        sTreningom.length === 0
          ? T.nemaTreninga
          : T.obujamRec(b, volumen, serija, promjenaVolumena === null ? null : pz(promjenaVolumena, 0)),
    },
    {
      kljuc: 'kardio',
      naslov: T.kardio,
      broj: b(kardioSesije),
      jedinica: kardioSesije === 1 ? T.jedanTrening : T.treninga,
      dana: kardioSesije > 0 ? dani.filter((d) => d.kardio_broj > 0).length : 0,
      recenica: kardioSesije === 0 ? T.nemaKardia : T.kardioRec(b, kardioMin, zoneMin, kardioKm),
    },
    {
      kljuc: 'tezina',
      naslov: T.tezina,
      broj: zadnjaTezina === null ? '–' : b(zadnjaTezina, 1),
      jedinica: 'kg',
      dana: sTezinom.length,
      recenica:
        zadnjaTezina === null
          ? T.nemaVaganja
          : promjenaTezine === null
            ? T.jednoVaganje(b, zadnjaTezina)
            : T.tezinaRec(pz(promjenaTezine), tjednaTezina === null ? null : pz(tjednaTezina, 2)),
    },
    {
      kljuc: 'san',
      naslov: T.san,
      broj: prosjekSna === null ? '–' : hhmm(prosjekSna),
      jedinica: T.prosjek,
      dana: sSanom.length,
      recenica: prosjekSna === null ? T.nemaSna : T.sanRec(b, efikasnost ?? 0),
    },
    {
      kljuc: 'koraci',
      naslov: T.koraci,
      broj: prosjekKoraka === null ? '–' : b(prosjekKoraka),
      jedinica: T.naDan,
      dana: sKoracima.length,
      recenica: prosjekKoraka === null ? T.nemaKoraka : T.koraciRec,
    },
  ];

  const dovoljno = sHranom.length >= 10;
  const fali = Math.max(0, 10 - sHranom.length);

  return {
    od,
    do: kraj,
    dana,
    dovoljno,
    fali_dana: fali,
    blokovi,
    analiza: dovoljno
      ? sastaviAnalizu({
          prosjekKcal,
          ciljKcal: cilj.kcal,
          unutarCilja,
          danaHrane: sHranom.length,
          prosjekProteina,
          ciljProteina: cilj.protein_g,
          proteinNaCilju,
          danaProteina: proteinVrijednosti.length,
          volumen,
          prethodniVolumen,
          promjenaVolumena,
          promjenaTezine,
          tjednaTezina,
          zadnjaTezina,
          prosjekSna,
        }, j)
      : null,
  };
}

type AnalizaUlaz = {
  prosjekKcal: number | null;
  ciljKcal: number;
  unutarCilja: number;
  danaHrane: number;
  prosjekProteina: number | null;
  ciljProteina: number;
  proteinNaCilju: number;
  danaProteina: number;
  volumen: number;
  prethodniVolumen: number | null;
  promjenaVolumena: number | null;
  promjenaTezine: number | null;
  tjednaTezina: number | null;
  zadnjaTezina: number | null;
  prosjekSna: number | null;
};

/** Tri odjeljka bez naslova, svaka tvrdnja nosi broj. */
function sastaviAnalizu(u: AnalizaUlaz, j: Jezik): Analiza {
  const T = TEKST[j];
  const b: Fmt = (n, dec = 0) => hrBroj(n, dec, j);
  const pz = (n: number, dec = 1) => predznak(n, dec, j);
  const pomaklo: string[] = [];
  const stoji: string[] = [];
  const sljedece: string[] = [];

  if (u.tjednaTezina !== null && Math.abs(u.tjednaTezina) >= 0.1) {
    pomaklo.push(T.aTezina(pz(u.tjednaTezina, 2), b, u.zadnjaTezina ?? 0));
  }
  if (u.promjenaVolumena !== null && Math.abs(u.promjenaVolumena) >= 3) {
    pomaklo.push(T.aObujam(pz(u.promjenaVolumena, 0), b, u.volumen));
  }
  if (u.danaHrane > 0 && u.unutarCilja / u.danaHrane >= 0.6) {
    pomaklo.push(T.aKcal(u.unutarCilja, u.danaHrane));
  }

  if (u.tjednaTezina !== null && Math.abs(u.tjednaTezina) < 0.1) {
    stoji.push(T.aTezinaStoji(b, u.zadnjaTezina ?? 0));
  }
  if (u.promjenaVolumena !== null && Math.abs(u.promjenaVolumena) < 3) {
    stoji.push(T.aObujamStoji(b, u.volumen));
  }
  if (u.danaProteina > 0 && u.proteinNaCilju / u.danaProteina < 0.6) {
    stoji.push(T.aProteinIspod(u.danaProteina - u.proteinNaCilju, u.danaProteina));
  }
  if (u.prosjekSna !== null && u.prosjekSna < 420) {
    stoji.push(T.aSanIspod(hhmm(u.prosjekSna)));
  }

  if (u.danaProteina > 0 && u.proteinNaCilju / u.danaProteina < 0.7) {
    sljedece.push(T.aDrziProtein(b, u.ciljProteina, u.prosjekProteina ?? 0));
  }
  if (u.promjenaVolumena !== null && u.promjenaVolumena < 0) {
    sljedece.push(T.aDodaj(b, Math.abs(u.promjenaVolumena)));
  }
  if (u.prosjekSna !== null && u.prosjekSna < 420) {
    sljedece.push(T.aSan(hhmm(u.prosjekSna)));
  }
  if (u.danaHrane > 0 && u.unutarCilja / u.danaHrane < 0.5) {
    sljedece.push(T.aDrziKcal(u.unutarCilja, u.danaHrane));
  }

  if (!pomaklo.length) pomaklo.push(T.aNistaPomak);
  if (!stoji.length) stoji.push(T.aNistaStoji);
  if (!sljedece.length) sljedece.push(T.aNistaMijenjaj);

  return { pomaklo, stoji, sljedece: sljedece.slice(0, 3) };
}
