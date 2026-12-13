// Mjere za unos hrane: grami, mililitri i komadi. Sve se na kraju racuna u
// gramima, jer su vrijednosti u bazi na 100 g; mjera je samo nacin unosa.
//
// Mase komada su jestivi dio, po standardnim porcijama iz USDA FoodData Central,
// a jaja po EU razredima velicine (S ispod 53 g, M 53 do 63 g, L 63 do 73 g s
// ljuskom; jestivo je oko 88 %). Gustoca je za pretvorbu ml u grame.

export type Mjera = {
  /** "g", "ml" ili "kom:<oznaka>". */
  id: string;
  /** Za izbornik i za zapis: "g", "ml", "srednje jaje". */
  naziv: string;
  /** Grama u jednoj jedinici. */
  g: number;
};

export const GRAM: Mjera = { id: 'g', naziv: 'g', g: 1 };

/** Engleski nazivi komada; kljuc je hrvatski naziv iz tablice KOMADI. */
const KOMAD_EN: Record<string, string> = {
  'malo jaje': 'small egg', 'srednje jaje': 'medium egg', 'veliko jaje': 'large egg',
  bjelanjak: 'egg white', žumanjak: 'egg yolk',
  'mala banana': 'small banana', 'srednja banana': 'medium banana', 'velika banana': 'large banana',
  'mala jabuka': 'small apple', 'srednja jabuka': 'medium apple', 'velika jabuka': 'large apple',
  'mala kruška': 'small pear', 'srednja kruška': 'medium pear', 'velika kruška': 'large pear',
  'mala naranča': 'small orange', 'srednja naranča': 'medium orange', 'velika naranča': 'large orange',
  'mala mandarina': 'small mandarin', 'srednja mandarina': 'medium mandarin', 'velika mandarina': 'large mandarin',
  'mala breskva': 'small peach', 'srednja breskva': 'medium peach', 'velika breskva': 'large peach',
  kivi: 'kiwi', šljiva: 'plum', marelica: 'apricot', 'svježa smokva': 'fresh fig', 'suha smokva': 'dried fig',
  datulja: 'date', 'pola avokada': 'half an avocado', avokado: 'avocado', mango: 'mango',
  'mala rajčica': 'small tomato', 'srednja rajčica': 'medium tomato', 'velika rajčica': 'large tomato',
  krastavac: 'cucumber',
  'mala paprika': 'small pepper', 'srednja paprika': 'medium pepper', 'velika paprika': 'large pepper',
  'mala mrkva': 'small carrot', 'srednja mrkva': 'medium carrot', 'velika mrkva': 'large carrot',
  'mali luk': 'small onion', 'srednji luk': 'medium onion', 'veliki luk': 'large onion',
  'režanj češnjaka': 'garlic clove', tikvica: 'courgette',
  'mali krumpir': 'small potato', 'srednji krumpir': 'medium potato', 'veliki krumpir': 'large potato',
  'šnita kruha': 'slice of bread', 'šnita tosta': 'slice of toast', kroasan: 'croissant', tortilja: 'tortilla',
  hrenovka: 'frankfurter', ćevap: 'cevap', 'trokut sira': 'cheese triangle', mjerica: 'scoop',
  'kugla mozzarelle': 'mozzarella ball', žlica: 'tablespoon', žličica: 'teaspoon',
};

type Komad = [oznaka: string, naziv: string, grama: number];

const JAJE: Komad[] = [
  ['s', 'malo jaje', 44],
  ['m', 'srednje jaje', 51],
  ['l', 'veliko jaje', 60],
];

/** Komadi po id namirnice iz baze. */
const KOMADI: Record<string, Komad[]> = {
  c22000: JAJE,
  c22010: JAJE,
  c22014: JAJE,
  c22505: JAJE,
  c22008: [['kom', 'bjelanjak', 33]],
  c22009: [['kom', 'žumanjak', 17]],
  c13005: [
    ['s', 'mala banana', 101],
    ['m', 'srednja banana', 118],
    ['l', 'velika banana', 136],
  ],
  c13039: [
    ['s', 'mala jabuka', 149],
    ['m', 'srednja jabuka', 182],
    ['l', 'velika jabuka', 223],
  ],
  c13037: [
    ['s', 'mala kruška', 148],
    ['m', 'srednja kruška', 178],
    ['l', 'velika kruška', 230],
  ],
  c13034: [
    ['s', 'mala naranča', 96],
    ['m', 'srednja naranča', 131],
    ['l', 'velika naranča', 184],
  ],
  c13024: [
    ['s', 'mala mandarina', 76],
    ['m', 'srednja mandarina', 88],
    ['l', 'velika mandarina', 120],
  ],
  c13043: [
    ['s', 'mala breskva', 130],
    ['m', 'srednja breskva', 150],
    ['l', 'velika breskva', 175],
  ],
  c13021: [['kom', 'kivi', 69]],
  c13100: [['kom', 'šljiva', 66]],
  c13000: [['kom', 'marelica', 35]],
  c13012: [['kom', 'svježa smokva', 50]],
  c13013: [['kom', 'suha smokva', 8]],
  c13011: [['kom', 'datulja', 7]],
  c13004: [
    ['pola', 'pola avokada', 68],
    ['kom', 'avokado', 136],
  ],
  c13025: [['kom', 'mango', 207]],
  c20047: [
    ['s', 'mala rajčica', 91],
    ['m', 'srednja rajčica', 123],
    ['l', 'velika rajčica', 182],
  ],
  c20019: [['kom', 'krastavac', 301]],
  c20087: [
    ['s', 'mala paprika', 74],
    ['m', 'srednja paprika', 119],
    ['l', 'velika paprika', 164],
  ],
  c20085: [
    ['s', 'mala paprika', 74],
    ['m', 'srednja paprika', 119],
    ['l', 'velika paprika', 164],
  ],
  c20009: [
    ['s', 'mala mrkva', 50],
    ['m', 'srednja mrkva', 61],
    ['l', 'velika mrkva', 72],
  ],
  c20034: [
    ['s', 'mali luk', 70],
    ['m', 'srednji luk', 110],
    ['l', 'veliki luk', 150],
  ],
  c11000: [['kom', 'režanj češnjaka', 3]],
  c20020: [['kom', 'tikvica', 196]],
  c4002: [
    ['s', 'mali krumpir', 138],
    ['m', 'srednji krumpir', 173],
    ['l', 'veliki krumpir', 299],
  ],
  c4003: [
    ['s', 'mali krumpir', 138],
    ['m', 'srednji krumpir', 173],
    ['l', 'veliki krumpir', 299],
  ],
  c7001: [['kom', 'šnita kruha', 30]],
  c7110: [['kom', 'šnita kruha', 30]],
  c7125: [['kom', 'šnita kruha', 30]],
  c7200: [['kom', 'šnita tosta', 25]],
  c7111: [['kom', 'šnita tosta', 25]],
  c7615: [['kom', 'kroasan', 57]],
  c7815: [['kom', 'tortilja', 62]],
  c30134: [['kom', 'hrenovka', 50]],
  h0: [['kom', 'ćevap', 25]],
  h3: [['kom', 'trokut sira', 17]],
  h4: [['kom', 'mjerica', 30]],
  c19590: [['kom', 'kugla mozzarelle', 125]],
  h7: [['zlica', 'žlica', 15]],
  c31008: [
    ['zlicica', 'žličica', 7],
    ['zlica', 'žlica', 21],
  ],
  c31016: [
    ['zlicica', 'žličica', 4],
    ['zlica', 'žlica', 12],
  ],
  c16400: [
    ['zlicica', 'žličica', 5],
    ['zlica', 'žlica', 14],
  ],
  c17270: [['zlica', 'žlica', 14]],
  c17130: [['zlica', 'žlica', 14]],
  c17440: [['zlica', 'žlica', 14]],
  c16040: [['zlica', 'žlica', 14]],
  c15202: [['zlica', 'žlica', 16]],
  c31032: [['zlica', 'žlica', 19]],
  c30999: [['zlica', 'žlica', 20]],
  c11054: [['zlica', 'žlica', 14]],
  c11008: [['zlica', 'žlica', 17]],
  c11157: [['zlicica', 'žličica', 5]],
  c15047: [['zlica', 'žlica', 12]],
  c15034: [['zlica', 'žlica', 10]],
  h16: [['zlica', 'žlica', 5]],
};

/** Tekucine iz baze i njihova gustoca u g/ml. */
const GUSTOCA: Record<string, number> = {
  c19060: 1.03,
  c19050: 1.03,
  c19041: 1.03,
  c19023: 1.03,
  c18900: 1.03,
  c18905: 1.03,
  c19593: 1.03,
  c19594: 1.03,
  c18151: 1,
  c18020: 1,
  c18018: 1.04,
  c2070: 1.04,
  c5001: 1.01,
  c5030: 1.01,
  c5215: 0.99,
  c5214: 0.99,
  c19436: 1,
  c19433: 1,
  c17270: 0.92,
  c17130: 0.92,
  c17440: 0.92,
};

// Za namirnice bez id (barkod, stari zapisi): po imenu. Prah, suho i cokolada nisu tekucina.
const TEKUCE_IME =
  /^(mlijeko|milk|buttermilk|kefir|sok|juice|napitak|pivo|beer|vino|wine|cider|jabukovača|juha|soup|čorba|minestrone|gazpacho|čaj|tea|ledeni čaj|kava|coffee|espresso|voda|water|mineralna voda|izvorska voda|limunada|lemonade|soda|cola|tonik|kombucha|radler|smoothie|nektar)\b|\b(sok|juice|nectar|nektar|napitak|drink|beverage|smoothie|za piće|mlijeko)\b/i;
const NIJE_TEKUCE = /prah|powder|dried|suh|čokolad|chocolate|sir\b|cheese|bar\b|pločic/i;

/** Gustoca kad je namirnica tekucina, inace null. */
export function gustoca(ime: string, idBaze?: string | null): number | null {
  if (idBaze && GUSTOCA[idBaze] !== undefined) return GUSTOCA[idBaze];
  if (idBaze && idBaze in KOMADI) return null;
  if (TEKUCE_IME.test(ime) && !NIJE_TEKUCE.test(ime)) return 1;
  return null;
}

/** "baza:c22000" -> "c22000". */
export function idIzIzvora(izvor?: string | null): string | null {
  return izvor?.startsWith('baza:') ? izvor.slice(5) : null;
}

/**
 * Pakiranje s deklaracije Open Food Facts: "330 ml", "1 l", "4 x 125 g".
 * Vraca masu ili volumen jednog komada i je li tekucina.
 */
export function pakiranje(kolicina?: string | null): { komad: number; tekucina: boolean } | null {
  if (!kolicina) return null;
  const m = /(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|dl|l)\b/i.exec(kolicina);
  if (!m) return null;
  const n = Number(m[2].replace(',', '.'));
  const jedinica = m[3].toLowerCase();
  const faktor = { kg: 1000, g: 1, ml: 1, cl: 10, dl: 100, l: 1000 }[jedinica] ?? 1;
  const komad = Math.round(n * faktor * 10) / 10;
  if (!(komad > 0) || komad > 5000) return null;
  return { komad, tekucina: ['ml', 'cl', 'dl', 'l'].includes(jedinica) };
}

/**
 * Sve mjere za namirnicu, grami prvi. Kod tekucine i ml; kod poznatih komada
 * i komadi; kod proizvoda s barkodom i jedno pakiranje.
 */
export function mjereZa(ime: string, izvor?: string | null, kolicina?: string | null, j: 'hr' | 'en' = 'hr'): Mjera[] {
  const en = j === 'en';
  const id = idIzIzvora(izvor);
  const pak = izvor?.startsWith('barkod:') ? pakiranje(kolicina) : null;
  const izlaz: Mjera[] = [GRAM];

  // Pice s barkoda ima vrijednosti na 100 ml, pa je 1 ml jedna jedinica.
  const gust = pak?.tekucina ? 1 : gustoca(ime, id);
  if (gust !== null) izlaz.push({ id: 'ml', naziv: 'ml', g: gust });

  for (const [oznaka, naziv, grama] of (id && KOMADI[id]) || [])
    izlaz.push({ id: `kom:${oznaka}`, naziv: en ? (KOMAD_EN[naziv] ?? naziv) : naziv, g: grama });
  const pakRijec = en ? 'package' : 'pakiranje';
  if (pak) izlaz.push({ id: 'kom:pak', naziv: `${pakRijec} (${pak.komad} ${pak.tekucina ? 'ml' : 'g'})`, g: pak.komad });
  return izlaz;
}

/** Grami za kolicinu u mjeri. */
export function uGrame(kolicina: number, mjera: Mjera): number {
  return Math.round(kolicina * mjera.g * 10) / 10;
}

const dec = (n: number, j: 'hr' | 'en' = 'hr') => {
  const t = String(Math.round(n * 10) / 10);
  return j === 'en' ? t : t.replace('.', ',');
};

/** "1 srednje jaje", "2 × srednje jaje", "250 ml", "120 g". */
export function opisKolicine(kolicina: number, mjera: Mjera, j: 'hr' | 'en' = 'hr'): string {
  if (mjera.id === 'g' || mjera.id === 'ml') return `${dec(kolicina, j)} ${mjera.naziv}`;
  const naziv = mjera.naziv.replace(/^(pakiranje|package) \(.*\)$/, '$1');
  return kolicina === 1 ? `1 ${naziv}` : `${dec(kolicina, j)} × ${naziv}`;
}

/**
 * Kako prikazati vec upisane grame: kao komade kad se slazu s nekim komadom
 * na pola komada, kao ml kod tekucine, inace u gramima. Zapis ostaje u gramima.
 */
export function prikazKolicine(g: number, ime: string, izvor?: string | null, j: 'hr' | 'en' = 'hr'): string {
  const mjere = mjereZa(ime, izvor, null, j);
  for (const m of mjere) {
    if (!m.id.startsWith('kom:')) continue;
    const n = g / m.g;
    if (n >= 0.5 && Math.abs(n * 2 - Math.round(n * 2)) < 0.02) return `${opisKolicine(Math.round(n * 2) / 2, m, j)} (${dec(g, j)} g)`;
  }
  const ml = mjere.find((m) => m.id === 'ml');
  if (ml) return `${dec(Math.round(g / ml.g), j)} ml`;
  return `${dec(g, j)} g`;
}

/**
 * Pocetna kolicina kad se namirnica izabere. S poznatim gramima (Nedavno,
 * promjena kolicine) uzme komad ili ml kad se slaze; nova namirnica pocne od
 * jednog srednjeg komada, 250 ml tekucine ili 100 g.
 */
export function pocetnaKolicina(mjere: Mjera[], g?: number | null): { kolicina: number; mjera: Mjera } {
  const komadi = mjere.filter((m) => m.id.startsWith('kom:'));
  const ml = mjere.find((m) => m.id === 'ml');
  if (g && g > 0) {
    for (const m of komadi) {
      const n = g / m.g;
      if (n >= 0.5 && Math.abs(n * 2 - Math.round(n * 2)) < 0.02) return { kolicina: Math.round(n * 2) / 2, mjera: m };
    }
    if (ml) return { kolicina: Math.round(g / ml.g), mjera: ml };
    return { kolicina: g, mjera: GRAM };
  }
  const srednji = komadi.find((m) => m.id === 'kom:m') ?? komadi.find((m) => m.id !== 'kom:pak' && m.id !== 'kom:pola');
  if (srednji) return { kolicina: 1, mjera: srednji };
  if (ml) return { kolicina: 250, mjera: ml };
  return { kolicina: 100, mjera: GRAM };
}
