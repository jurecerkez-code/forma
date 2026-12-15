/**
 * Napredak po vježbi i što ga koči, za izvještaj. Iz zapisanih serija, bez modela.
 * Ako podataka nema dovoljno, to se kaže, ne nagađa se.
 */

import { addDays, daysBetween } from './dates';
import { ciljRazdoblja, hrBroj, type Ciljevi, type UnosDana } from './izvjestaj';
import { REGIMES, type RegimeId } from './regimes';
import { broj, type LogSesije, type Serija } from './sesija';

type Jezik = 'hr' | 'en';

export type PlanVjezbe = { repsMax: number; incrementKg: number };
export type PlanZa = (kljuc: string, vjezba: string) => PlanVjezbe | null;

export type SetRada = { kg: number; reps: number };

/** raste i pada su pomak od bar 2 posto; rano znači da treninga nema dovoljno za sud. */
export type StanjeVjezbe = 'raste' | 'stoji' | 'pada' | 'rano';

export type NapredakVjezbe = {
  ime: string;
  treninga: number;
  serija: number;
  obujamKg: number;
  /** Najteži set u razdoblju, 0 kad je vježba bez utega. */
  najteze: number;
  /** Najbolji set u prvom i u drugom dijelu razdoblja. Pocetak je null kad je trening samo jedan. */
  pocetak: SetRada | null;
  sada: SetRada;
  promjenaPct: number | null;
  stanje: StanjeVjezbe;
  /** Dva zadnja treninga ista kilaža, a već su u prvom sve serije bile na vrhu raspona. */
  digniKilazu: boolean;
};

/** Koliko unatrag se traži zadnji trening prije razdoblja, da i tjedan ima s čim usporediti. */
const UNATRAG_DANA = 35;
const PRAG_PCT = 2;

type Trening = { datum: string; setovi: SetRada[]; plan: PlanVjezbe | null };

const gotovi = (setovi: Serija[] | undefined): SetRada[] =>
  (setovi ?? [])
    .filter((s) => s?.gotov)
    .map((s) => ({ kg: broj(s.kg), reps: Math.trunc(broj(s.reps)) }))
    .filter((s) => s.reps > 0);

/** Procjena maksimuma po Epleyju, bez zaokruživanja: na 8 kg je pola kile već 6 posto. */
const snaga = (s: SetRada, saKilazom: boolean) => (saKilazom ? s.kg * (1 + s.reps / 30) : s.reps);

function najbolji(treninzi: Trening[], saKilazom: boolean): SetRada {
  return treninzi.flatMap((t) => t.setovi).reduce((a, b) => (snaga(b, saKilazom) > snaga(a, saKilazom) ? b : a));
}

const najtezi = (t: Trening) => Math.max(...t.setovi.map((s) => s.kg));

function trebaDignuti(treninzi: Trening[]): boolean {
  if (treninzi.length < 2) return false;
  const [prije, zadnji] = treninzi.slice(-2);
  const plan = zadnji.plan ?? prije.plan;
  if (!plan || plan.incrementKg <= 0) return false;
  const kg = najtezi(prije);
  return kg > 0 && najtezi(zadnji) <= kg && prije.setovi.every((s) => s.kg === kg && s.reps >= plan.repsMax);
}

/** Svaka vježba odrađena u razdoblju, od najvećeg napretka prema dolje. */
export function napredakVjezbi(log: LogSesije, od: string, do_: string, planZa: PlanZa = () => null): NapredakVjezbe[] {
  const poVjezbi = new Map<string, { ime: string; dani: Map<string, Trening> }>();
  for (const datum of Object.keys(log ?? {}).sort()) {
    if (datum < addDays(od, -UNATRAG_DANA) || datum > do_) continue;
    for (const [kljuc, vjezbe] of Object.entries(log[datum] ?? {})) {
      for (const [ime, sirovi] of Object.entries(vjezbe ?? {})) {
        const setovi = gotovi(sirovi);
        if (!setovi.length) continue;
        const id = ime.trim().toLowerCase();
        const v = poVjezbi.get(id) ?? { ime: ime.trim(), dani: new Map<string, Trening>() };
        const t = v.dani.get(datum) ?? { datum, setovi: [], plan: planZa(kljuc, ime) };
        t.setovi.push(...setovi);
        v.dani.set(datum, t);
        poVjezbi.set(id, v);
      }
    }
  }

  const izlaz: NapredakVjezbe[] = [];
  for (const { ime, dani } of poVjezbi.values()) {
    const svi = [...dani.values()];
    const saKilazom = svi.some((t) => t.setovi.some((s) => s.kg > 0));
    // Set bez upisane kilaže ne može se usporediti s onima koji je imaju.
    const usporedivi = saKilazom
      ? svi.map((t) => ({ ...t, setovi: t.setovi.filter((s) => s.kg > 0) })).filter((t) => t.setovi.length)
      : svi;
    const uRazdoblju = usporedivi.filter((t) => t.datum >= od);
    if (!uRazdoblju.length) continue;
    const prije = usporedivi.filter((t) => t.datum < od).slice(-1);
    const tocke = [...prije, ...uRazdoblju];

    const pola = Math.floor(tocke.length / 2);
    const pocetak = pola ? najbolji(tocke.slice(0, pola), saKilazom) : null;
    const sada = najbolji(tocke.slice(pola), saKilazom);
    const razlika = pocetak ? (snaga(sada, saKilazom) / snaga(pocetak, saKilazom) - 1) * 100 : null;

    // Uz samo dva treninga pad može biti jedan loš dan; napredak je ipak napredak.
    let stanje: StanjeVjezbe = 'rano';
    if (razlika !== null && razlika >= PRAG_PCT) stanje = 'raste';
    else if (razlika !== null && tocke.length >= 3) stanje = razlika <= -PRAG_PCT ? 'pada' : 'stoji';

    const setovi = uRazdoblju.flatMap((t) => t.setovi);
    izlaz.push({
      ime,
      treninga: uRazdoblju.length,
      serija: setovi.length,
      obujamKg: Math.round(setovi.reduce((z, s) => z + s.kg * s.reps, 0)),
      najteze: Math.max(...setovi.map((s) => s.kg)),
      pocetak,
      sada,
      promjenaPct: razlika === null ? null : Math.round(razlika * 10) / 10,
      stanje,
      digniKilazu: trebaDignuti(tocke),
    });
  }

  const red: Record<StanjeVjezbe, number> = { raste: 0, stoji: 1, pada: 2, rano: 3 };
  return izlaz.sort(
    (a, b) => red[a.stanje] - red[b.stanje] || (b.promjenaPct ?? 0) - (a.promjenaPct ?? 0) || a.ime.localeCompare(b.ime),
  );
}

export type Kocnica = {
  kljuc: 'treninzi' | 'hrana' | 'san' | 'kilaza' | 'tezina' | 'rezim' | 'pad';
  naslov: string;
  tekst: string;
};

export type Ocjena = {
  /** Najviše tri, po važnosti. */
  ispravi: Kocnica[];
  /** Što se ne može ocijeniti jer zapisa nema dovoljno. */
  fali: string[];
};

const hhmm = (min: number) => `${Math.floor(Math.round(min) / 60)} h ${Math.round(min) % 60} min`;
const prosjek = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

const TEKST = {
  hr: {
    treninzi: 'Premalo treninga',
    treninziT: (n: number, plan: number) => `Odrađeno je ${n} od ${plan} planiranih. Bez redovitih treninga kilaže ne mogu rasti.`,
    hrana: 'Premalo hrane',
    kcalT: (p: string, c: string, r: string) => `Prosjek je ${p} kcal, a cilj ${c}. Dodaj oko ${r} kcal dnevno.`,
    previse: 'Previše hrane',
    previseT: (p: string, c: string, r: string) => `Prosjek je ${p} kcal, a cilj ${c}. To je ${r} kcal dnevno viška.`,
    protein: 'Premalo proteina',
    proteinT: (p: string, c: string, n: number, d: number) => `Proteina je prosječno ${p} g, a cilj ${c} g. Ispod cilja ${n} od ${d} dana.`,
    san: 'Premalo sna',
    sanT: (p: string, n: number, d: number) => `Prosjek je ${p}, a ispod 7 h je bilo ${n} od ${d} noći. Ciljaj bar 7 h.`,
    kilaza: 'Vrijeme je za veću kilažu',
    kilazaT: (v: string) => `${v}: sve serije su bile na vrhu raspona, a kilaža je ostala ista. Sljedeći put digni.`,
    tezinaStoji: 'Težina ne raste',
    tezinaStojiT: (tj: string) => `${tj} kg po tjednu, a režim je dobivanje mišića. Dodaj oko 200 kcal dnevno.`,
    tezinaBrzo: 'Težina pada prebrzo',
    tezinaBrzoT: (tj: string) => `${tj} kg po tjednu je više od 1 posto tijela. Tako se gubi i mišić, dodaj oko 200 kcal dnevno.`,
    rezim: 'U manjku si, a kilaže stoje',
    rezimT: (n: number, od: number) =>
      `${n} od ${od} vježbi ne raste. U mršavljenju je to očekivano. Ako ti je cilj rast, u Profilu prebaci režim na dobivanje mišića.`,
    pad: 'Vježbe koje padaju',
    padT: (v: string) => `${v}. Ako se ponovi i sljedeći put, skini 10 posto kilaže i kreni opet gore.`,
    faliTrening: 'Trening nije zapisan, pa se ne vidi koliko dižeš.',
    faliHrana: (n: number, d: number) => `Hrana je upisana ${n} od ${d} dana, pa se ne može reći jedeš li dovoljno.`,
    faliSan: (n: number, d: number) => `San je zabilježen ${n} od ${d} noći, pa se ne može reći spavaš li dovoljno.`,
    faliTezina: 'Nema dva vaganja s razmakom od bar 10 dana, pa se ne vidi smjer težine.',
    iJos: (n: number) => ` i još ${n}`,
  },
  en: {
    treninzi: 'Too few workouts',
    treninziT: (n: number, plan: number) => `${n} of ${plan} planned workouts done. Without regular training the weights cannot go up.`,
    hrana: 'Not enough food',
    kcalT: (p: string, c: string, r: string) => `The average is ${p} kcal against a target of ${c}. Add about ${r} kcal a day.`,
    previse: 'Too much food',
    previseT: (p: string, c: string, r: string) => `The average is ${p} kcal against a target of ${c}. That is ${r} kcal a day over.`,
    protein: 'Not enough protein',
    proteinT: (p: string, c: string, n: number, d: number) => `Protein averages ${p} g against a target of ${c} g. Below target on ${n} of ${d} days.`,
    san: 'Not enough sleep',
    sanT: (p: string, n: number, d: number) => `The average is ${p}, with ${n} of ${d} nights under 7 h. Aim for at least 7 h.`,
    kilaza: 'Time for more weight',
    kilazaT: (v: string) => `${v}: every set was at the top of the range and the weight stayed the same. Go up next time.`,
    tezinaStoji: 'Body weight is not going up',
    tezinaStojiT: (tj: string) => `${tj} kg per week while the plan is muscle gain. Add about 200 kcal a day.`,
    tezinaBrzo: 'Body weight is dropping too fast',
    tezinaBrzoT: (tj: string) => `${tj} kg per week is more than 1 percent of your body. That costs muscle too, add about 200 kcal a day.`,
    rezim: 'You are in a deficit and the weights are flat',
    rezimT: (n: number, od: number) =>
      `${n} of ${od} exercises are not going up. In a cut that is expected. If growth is the goal, switch the plan in Profile to muscle gain.`,
    pad: 'Exercises going down',
    padT: (v: string) => `${v}. If it happens again next time, take 10 percent off and build back up.`,
    faliTrening: 'No workout is logged, so there is no way to see how much you lift.',
    faliHrana: (n: number, d: number) => `Food is logged on ${n} of ${d} days, so there is no way to tell if you eat enough.`,
    faliSan: (n: number, d: number) => `Sleep is recorded on ${n} of ${d} nights, so there is no way to tell if you sleep enough.`,
    faliTezina: 'There are no two weigh-ins at least 10 days apart, so the direction of your weight is unknown.',
    iJos: (n: number) => ` and ${n} more`,
  },
};

/**
 * Što popraviti u razdoblju. Tekući mjesec se mjeri samo do danas, a novi
 * korisnik tek od prvog zapisa, da plan i praznine ne broje dane kad Forme nije bilo.
 */
export function ocijeniRazdoblje(u: {
  vjezbe: NapredakVjezbe[];
  dani: UnosDana[];
  od: string;
  do: string;
  danas: string;
  ciljevi: Ciljevi;
  rezim: RegimeId;
  jezik?: Jezik;
}): Ocjena {
  const j = u.jezik ?? 'hr';
  const T = TEKST[j];
  const b = (n: number, dec = 0) => hrBroj(n, dec, j);
  const predznak = (n: number) => `${n > 0 ? '+' : ''}${b(n, 2)}`;
  const popis = (v: NapredakVjezbe[]) =>
    v.slice(0, 3).map((x) => x.ime).join(', ') + (v.length > 3 ? T.iJos(v.length - 3) : '');

  const imaHranu = (d: UnosDana) => (d.kcal ?? 0) > 0;
  const imaTrening = (d: UnosDana) => (d.serija ?? 0) > 0;
  const kraj = u.do < u.danas ? u.do : u.danas;
  const prviZapis = u.dani.filter((d) => imaHranu(d) || imaTrening(d)).map((d) => d.datum).sort()[0];
  const pocetak = prviZapis && prviZapis > u.od ? prviZapis : u.od;
  if (kraj < pocetak) return { ispravi: [], fali: [] };

  const dana = daysBetween(pocetak, kraj) + 1;
  const dani = u.dani.filter((d) => d.datum >= pocetak && d.datum <= kraj).sort((x, y) => x.datum.localeCompare(y.datum));
  // Hrana i san se ocjenjuju tek kad ih ima za pola razdoblja, a najmanje tri dana.
  const dovoljno = (n: number) => n >= Math.max(3, Math.ceil(dana / 2));
  // Prva dva dana razdoblja nema se što ocijeniti, pa se ni praznine ne spominju.
  const rano = dana < 3;

  const ispravi: Kocnica[] = [];
  const fali: string[] = [];
  const dodaj = (kljuc: Kocnica['kljuc'], naslov: string, tekst: string) => ispravi.push({ kljuc, naslov, tekst });

  const treninga = dani.filter(imaTrening).length;
  const planirano = Math.floor((u.ciljevi.danaTreninga * dana) / 7);
  if (!treninga) {
    if (!rano) fali.push(T.faliTrening);
  } else if (planirano >= 2 && treninga < planirano * 0.8) dodaj('treninzi', T.treninzi, T.treninziT(treninga, planirano));

  const sHranom = dani.filter(imaHranu);
  if (!dovoljno(sHranom.length)) {
    if (!rano) fali.push(T.faliHrana(sHranom.length, dana));
  } else {
    const cilj = ciljRazdoblja(u.ciljevi);
    const kcal = prosjek(sHranom.map((d) => d.kcal as number));
    // Današnji dan još traje: manjak mora vrijediti i bez njega.
    const bezDanas = sHranom.filter((d) => d.datum !== u.danas);
    const manjak = bezDanas.length > 0 && Math.max(kcal, prosjek(bezDanas.map((d) => d.kcal as number))) < cilj.kcal * 0.92;
    const proteini = (d: UnosDana[]) => d.map((x) => x.protein_g).filter((x): x is number => x !== null);
    const ispodCilja = (v: number[]) => v.filter((x) => x < cilj.protein_g * 0.9).length;
    const maloProteina = ispodCilja(proteini(bezDanas)) >= Math.max(2, proteini(bezDanas).length * 0.4);
    const naDeset = (n: number) => Math.round(n / 10) * 10;
    const svi = proteini(sHranom);
    const proteinT = () => T.proteinT(b(prosjek(svi)), b(cilj.protein_g), ispodCilja(svi), svi.length);
    if (manjak) {
      const kcalT = T.kcalT(b(kcal), b(cilj.kcal), b(naDeset(cilj.kcal - kcal)));
      dodaj('hrana', T.hrana, maloProteina ? `${kcalT} ${proteinT()}` : kcalT);
    } else if (maloProteina) dodaj('hrana', T.protein, proteinT());
    else if (u.rezim === 'cut' && kcal > cilj.kcal * 1.08) {
      dodaj('hrana', T.previse, T.previseT(b(kcal), b(cilj.kcal), b(naDeset(kcal - cilj.kcal))));
    }
  }

  const noci = dani.filter((d) => (d.san_min ?? 0) > 0).map((d) => d.san_min as number);
  if (!dovoljno(noci.length)) {
    if (!rano) fali.push(T.faliSan(noci.length, dana));
  } else {
    const kratke = noci.filter((m) => m < 420).length;
    if (prosjek(noci) < 420 || kratke / noci.length >= 0.5) dodaj('san', T.san, T.sanT(hhmm(prosjek(noci)), kratke, noci.length));
  }

  const zaDignuti = u.vjezbe.filter((v) => v.digniKilazu);
  if (zaDignuti.length) dodaj('kilaza', T.kilaza, T.kilazaT(popis(zaDignuti)));

  const vaganja = dani.filter((d) => (d.tezina_kg ?? 0) > 0);
  const razmak = vaganja.length > 1 ? daysBetween(vaganja[0].datum, vaganja[vaganja.length - 1].datum) : 0;
  if (razmak < 10) {
    if (dana >= 14) fali.push(T.faliTezina);
  } else {
    const prva = vaganja[0].tezina_kg as number;
    const tjedno = (((vaganja[vaganja.length - 1].tezina_kg as number) - prva) / razmak) * 7;
    const pct = (tjedno / prva) * 100;
    if (u.rezim === 'gain_muscle' && pct < REGIMES.gain_muscle.weeklyChangePct[0] / 2) {
      dodaj('tezina', T.tezinaStoji, T.tezinaStojiT(predznak(tjedno)));
    } else if (u.rezim === 'cut' && pct < REGIMES.cut.weeklyChangePct[0]) {
      dodaj('tezina', T.tezinaBrzo, T.tezinaBrzoT(predznak(tjedno)));
    }
  }

  const ocijenjene = u.vjezbe.filter((v) => v.stanje !== 'rano');
  const neRaste = ocijenjene.filter((v) => v.stanje !== 'raste');
  if (u.rezim === 'cut' && ocijenjene.length >= 3 && neRaste.length > ocijenjene.length / 2) {
    dodaj('rezim', T.rezim, T.rezimT(neRaste.length, ocijenjene.length));
  }

  const padaju = u.vjezbe.filter((v) => v.stanje === 'pada');
  if (padaju.length) dodaj('pad', T.pad, T.padT(popis(padaju)));

  return { ispravi: ispravi.slice(0, 3), fali };
}
