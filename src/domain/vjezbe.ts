// Baza vjezbi za slaganje vlastitog treninga: pretraga i filtri. Nazivi su
// engleski, kao i drugdje u Formi, a trazi se i hrvatskim rijecima.

import { bezKvakica } from './pretraga';

export type Oprema =
  | 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'body' | 'ez' | 'kettlebell' | 'bands' | 'ball' | 'roller' | 'other';

export type VjezbaBaze = {
  id: string;
  /** Naziv u Formi. */
  i: string;
  /** Originalni naziv kad je Formin drukciji. */
  alt?: string;
  /** Misic: kljuc iz programs.ts ili forearms, neck, adductors. */
  m: string;
  o: Oprema;
  /** 1 za vjezbe iz Forminih programa. */
  f?: 1;
  /** Istezanje, kardio, skokovi i slicno; bez oznake je snaga. */
  k?: string;
  /** Upute, korak po korak. */
  u: string[];
};

export const slikeVjezbe = (id: string): [string, string] => [`/vjezbe/${id}_0.webp`, `/vjezbe/${id}_1.webp`];

export const OPREMA: Record<Oprema, [hr: string, en: string]> = {
  barbell: ['šipka', 'barbell'],
  dumbbell: ['bučice', 'dumbbells'],
  machine: ['sprava', 'machine'],
  cable: ['sajla', 'cable'],
  body: ['vlastita težina', 'bodyweight'],
  ez: ['EZ šipka', 'EZ bar'],
  kettlebell: ['girja', 'kettlebell'],
  bands: ['gume', 'bands'],
  ball: ['lopta', 'ball'],
  roller: ['valjak', 'foam roller'],
  other: ['ostalo', 'other'],
};

export const nazivOpreme = (o: Oprema, j: 'hr' | 'en' = 'hr') => OPREMA[o][j === 'en' ? 1 : 0];

export const MISICI_FILTRA = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abs', 'neck',
];

/** Najmanji korak kilaze za opremu; 0 znaci da se napreduje ponavljanjima. */
export function korakOpreme(o: Oprema): number {
  if (o === 'dumbbell') return 2;
  if (o === 'kettlebell') return 4;
  return o === 'barbell' || o === 'ez' || o === 'machine' || o === 'cable' ? 2.5 : 0;
}

type Znacenje = { en?: string[]; m?: string[]; o?: Oprema[] };

// Pocetak hrvatske rijeci -> sto se trazi. Duzi pocetak ima prednost.
const RJECNIK: [string, Znacenje][] = [
  ['prs', { m: ['chest'] }], ['ledj', { m: ['back'] }], ['leda', { m: ['back'] }], ['ramen', { m: ['shoulders'] }], ['ramena', { m: ['shoulders'] }],
  ['ruke', { m: ['biceps', 'triceps', 'forearms'] }], ['podlaktic', { m: ['forearms'] }], ['noge', { m: ['quads', 'hamstrings', 'glutes', 'calves', 'adductors'] }],
  ['kvadriceps', { m: ['quads'] }], ['loz', { m: ['quads', 'hamstrings'] }], ['gluteus', { m: ['glutes'] }], ['straznjic', { m: ['glutes'] }],
  ['list', { m: ['calves'] }], ['trbu', { m: ['abs'] }], ['vrat', { m: ['neck'] }], ['bedr', { m: ['quads', 'hamstrings', 'adductors'] }],
  ['sipk', { o: ['barbell', 'ez'] }], ['bucic', { o: ['dumbbell'] }], ['sprav', { o: ['machine'] }], ['masin', { o: ['machine'] }], ['sajl', { o: ['cable'] }],
  ['girj', { o: ['kettlebell'] }], ['gum', { o: ['bands'] }], ['lopt', { o: ['ball'] }], ['valjak', { o: ['roller'] }],
  ['potis', { en: ['press', 'pushdown'] }], ['bench', { en: ['bench'] }], ['sklek', { en: ['push', 'pushup', 'pushups'] }],
  ['zgib', { en: ['pullup', 'pullups', 'chin'] }], ['propadanj', { en: ['dip', 'dips'] }], ['cucanj', { en: ['squat', 'squats'] }], ['cucnj', { en: ['squat', 'squats'] }],
  ['iskorak', { en: ['lunge', 'lunges'] }], ['mrtv', { en: ['deadlift', 'deadlifts'] }], ['dizanj', { en: ['deadlift', 'deadlifts', 'raise', 'raises'] }], ['veslanj', { en: ['row', 'rows', 'rowing'] }], ['povlacenj', { en: ['pulldown', 'pull', 'row'] }],
  ['pregib', { en: ['curl', 'curls'] }], ['bocn', { en: ['lateral', 'side'] }], ['odrucenj', { en: ['lateral'] }], ['predrucenj', { en: ['front'] }], ['letenj', { en: ['fly', 'flyes', 'flye'] }],
  ['podizanj', { en: ['raise', 'raises'] }], ['slijeganj', { en: ['shrug', 'shrugs'] }], ['trbusnjak', { en: ['crunch', 'crunches', 'sit'] }], ['trbusnjac', { en: ['crunch', 'crunches', 'sit'] }],
  ['izdrzaj', { en: ['plank'] }], ['istezanj', { en: ['stretch'] }], ['most', { en: ['bridge'] }], ['kos', { en: ['incline'] }], ['sjede', { en: ['seated'] }],
  ['lezec', { en: ['lying'] }], ['stojec', { en: ['standing'] }], ['obrnut', { en: ['reverse'] }], ['siroki', { en: ['wide'] }], ['uski', { en: ['close'] }],
];

const rijeci = (t: string) => bezKvakica(t).split(/[^a-z0-9]+/).filter(Boolean);

/** Nazivi pisu "Pull-Up" i "Pullups"; spojene susjedne rijeci pokriju oba. */
function rijeciNaziva(t: string): string[] {
  const r = rijeci(t);
  return [...r, ...r.slice(1).map((x, i) => r[i] + x)];
}

function znacenje(rijec: string): Znacenje | null {
  let najbolje: [string, Znacenje] | null = null;
  for (const unos of RJECNIK) {
    if ((rijec.startsWith(unos[0]) || (rijec.length >= 4 && unos[0].startsWith(rijec))) && unos[0].length > (najbolje?.[0].length ?? 0)) najbolje = unos;
  }
  return najbolje?.[1] ?? null;
}

const indeksi = new WeakMap<VjezbaBaze[], string[][]>();

function indeks(baza: VjezbaBaze[]): string[][] {
  let i = indeksi.get(baza);
  if (!i) {
    i = baza.map((v) => [...new Set([...rijeciNaziva(v.i), ...rijeciNaziva(v.alt ?? '')])]);
    indeksi.set(baza, i);
  }
  return i;
}

/**
 * Svaka rijec upita mora pogoditi naziv, misic ili opremu. Prvo vjezbe iz
 * Forminih programa, pa snaga, pa ostalo; kraci naziv prije duzeg.
 */
export function traziVjezbe(baza: VjezbaBaze[], upit: string, filtar: { misic?: string; oprema?: string } = {}): VjezbaBaze[] {
  const sve = rijeci(upit);
  const dijelovi = sve.filter((r) => r.length >= 2);
  // "pull up" i "t-bar" se u bazi pisu i spojeno.
  const spojeno = sve.length === 2 ? sve.join('') : null;
  const nazivi = indeks(baza);
  const jeSpojeno = (n: number) => spojeno !== null && nazivi[n].some((r) => r.startsWith(spojeno));
  // Kad je od "t-bar" ostalo samo "bar", vrijede samo spojeni pogoci, inace bi dosla svaka sipka.
  const samoSpojeno = dijelovi.length < sve.length && nazivi.some((_, n) => jeSpojeno(n));
  const pogoci: { v: VjezbaBaze; bodovi: number }[] = [];

  baza.forEach((v, n) => {
    if (filtar.misic && v.m !== filtar.misic) return;
    if (filtar.oprema && v.o !== filtar.oprema) return;
    let bodovi = (v.f ? 4 : 0) + (v.k ? 0 : 3);
    const kaoJedna = jeSpojeno(n);
    if (samoSpojeno && !kaoJedna) return;
    if (kaoJedna) bodovi += 14;
    for (const d of kaoJedna ? [] : dijelovi) {
      const z = znacenje(d);
      if (nazivi[n].includes(d)) bodovi += 6;
      else if (nazivi[n].some((r) => r.startsWith(d))) bodovi += 4;
      else if (z?.en?.some((e) => nazivi[n].includes(e))) bodovi += 4;
      else if (z?.m?.includes(v.m) || z?.o?.includes(v.o) || v.m.startsWith(d) || v.o.startsWith(d)) bodovi += 2;
      else return;
    }
    pogoci.push({ v, bodovi });
  });

  return pogoci
    .sort((a, b) => b.bodovi - a.bodovi || (dijelovi.length ? a.v.i.length - b.v.i.length : 0) || a.v.i.localeCompare(b.v.i))
    .map((p) => p.v);
}
