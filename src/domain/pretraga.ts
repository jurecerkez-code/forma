// Pretraga namirnica. Trazi po pocetku rijeci, ne po bilo kojem dijelu teksta, pa
// "sir" nalazi sireve, a ne "sirova" ni "sirloin". Hrvatske rijeci se uz to
// prevode u engleske, jer vecina CIQUAL-a ima samo engleski naziv.

export type Namirnica = {
  id: string;
  /** Naziv za prikaz: hrvatski kad postoji, inace engleski iz CIQUAL-a. */
  i: string;
  /** Engleski naziv, kad je prikazani hrvatski. */
  en?: string;
  /** 1 kad ima hrvatski naziv ili je domace jelo. */
  hr?: number;
  /** Nutrijenti na 100 g, kodovi iz nutrients.ts. */
  n: Record<string, number>;
};

export const bezKvakica = (s: string) =>
  s
    .toLowerCase()
    .replace(/č/g, 'c')
    .replace(/ć/g, 'c')
    .replace(/ž/g, 'z')
    .replace(/š/g, 's')
    .replace(/đ/g, 'd');

// Hrvatski pocetak rijeci -> engleske rijeci kojima CIQUAL pocinje.
const RJECNIK: Record<string, string[]> = {
  jaj: ['egg'], jaje: ['egg'], bjelanj: ['egg white'], zumanj: ['egg yolk'],
  piletin: ['chicken'], pilec: ['chicken'], pile: ['chicken'], puretin: ['turkey'], puran: ['turkey'],
  junetin: ['beef'], govedin: ['beef'], svinjetin: ['pork'], svinjsk: ['pork'], teletin: ['veal'], janjetin: ['lamb'],
  sunk: ['ham'], prsut: ['ham'], slanin: ['bacon'], kobasic: ['sausage'], salam: ['salami'], hrenovk: ['frankfurter'],
  riba: ['fish'], losos: ['salmon'], tun: ['tuna'], bakalar: ['cod'], oslic: ['hake'], srdel: ['sardine', 'pilchard'],
  skus: ['mackerel'], pastrv: ['trout'], brancin: ['bass'], orad: ['seabream'], kozic: ['shrimp', 'prawn'],
  lign: ['squid'], dagn: ['mussel'], hobotnic: ['octopus'],
  mlijek: ['milk'], jogurt: ['yogurt'], kefir: ['fermented milk'], sir: ['cheese'], skut: ['quark', 'fresh cheese'],
  vrhnj: ['cream'], maslac: ['butter'], margarin: ['margarine'],
  zob: ['oat'], pahulj: ['flakes'], riz: ['rice'], tjestenin: ['pasta'], spaget: ['pasta'], kruh: ['bread'],
  pecivo: ['bread roll', 'bun'], brasn: ['flour'], kus: ['couscous'], kvinoj: ['quinoa'], heljd: ['buckwheat'],
  palent: ['polenta'], musli: ['muesli'], krumpir: ['potato'], batat: ['sweet potato'], pomfrit: ['french fries'],
  lec: ['lentil'], slanut: ['chick pea'], grah: ['bean'], grasak: ['pea'], mahun: ['french bean', 'green bean'],
  soj: ['soy'], rajcic: ['tomato'], krastavac: ['cucumber'], krastavc: ['cucumber'], mrkv: ['carrot'], luk: ['onion'],
  cesnjak: ['garlic'], brokul: ['broccoli'], spinat: ['spinach'], salat: ['lettuce', 'salad'], tikvic: ['courgette'],
  paprik: ['pepper'], kupus: ['cabbage'], cvjetac: ['cauliflower'], gljiv: ['mushroom'], sampinjon: ['mushroom'],
  patlidzan: ['eggplant'], kukuruz: ['corn', 'maize'], avokad: ['avocado'], cikl: ['beetroot'], poriluk: ['leek'],
  celer: ['celery', 'celeriac'], bundev: ['pumpkin'], maslin: ['olive'], jabuk: ['apple'], banan: ['banana'],
  naranc: ['orange'], krusk: ['pear'], jagod: ['strawberry'], grozd: ['grape'], kivi: ['kiwi'], limun: ['lemon'],
  bresk: ['peach'], sljiv: ['plum'], tresnj: ['cherry'], visnj: ['cherry'], marelic: ['apricot'], lubenic: ['watermelon'],
  dinj: ['melon'], borovnic: ['blueberry'], malin: ['raspberry'], smokv: ['fig'], mandarin: ['mandarin', 'clementine'],
  ananas: ['pineapple'], mango: ['mango'], datul: ['date'], grozdic: ['raisin'], badem: ['almond'], orah: ['walnut'],
  oras: ['walnut'], ljesnjak: ['hazelnut'], kikiriki: ['peanut'], indijsk: ['cashew'], suncokret: ['sunflower'],
  sjemenk: ['seed'], lan: ['flaxseed', 'linseed'], ulj: ['oil'], med: ['honey'], secer: ['sugar'], cokolad: ['chocolate'],
  dzem: ['jam'], keks: ['biscuit', 'cookie'], kolac: ['cake'], sladoled: ['ice cream'], kav: ['coffee'], caj: ['tea'],
  sok: ['juice'], pivo: ['beer'], vino: ['wine'], voda: ['water'], majonez: ['mayonnaise'], kecap: ['ketchup'],
  senf: ['mustard'], umak: ['sauce'], juh: ['soup'], pizz: ['pizza'], lazanj: ['lasagna'], kroasan: ['croissant'],
  sirov: ['raw'], kuhan: ['cooked', 'boiled'], pecen: ['roasted', 'baked', 'grilled'], przen: ['fried'],
};

function rijeci(t: string): string[] {
  return bezKvakica(t).split(/[^a-z0-9]+/).filter(Boolean);
}

/** Engleski oblici jedne hrvatske rijeci upita; prazno kad je rijec vec engleska ili nepoznata. */
function prijevodi(rijec: string): string[] {
  const cijeli: string[] = [];
  const zapoceti: string[] = [];
  for (const [pocetak, en] of Object.entries(RJECNIK)) {
    if (rijec.startsWith(pocetak)) cijeli.push(...en);
    // Dok korisnik tek tipka ("pilet"), i nedovrsena rijec smije pogoditi, ali tek od 4 slova.
    else if (rijec.length >= 4 && pocetak.startsWith(rijec)) zapoceti.push(...en);
  }
  return cijeli.length ? cijeli : zapoceti;
}

type Indeks = { n: Namirnica; hr: string[]; en: string[] };

const indeksi = new WeakMap<Namirnica[], Indeks[]>();

function indeks(baza: Namirnica[]): Indeks[] {
  let i = indeksi.get(baza);
  if (!i) {
    i = baza.map((n) => ({ n, hr: n.hr ? rijeci(n.i) : [], en: rijeci(n.en ?? (n.hr ? '' : n.i)) }));
    indeksi.set(baza, i);
  }
  return i;
}

// Rijeci koje pocinju isto, a znace drugo: "sir" nije "sirovo".
const NIJE: Record<string, string[]> = { sir: ['sirov'], med: ['medit'], luk: ['lukov'] };

const pocinje = (popis: string[], dio: string) =>
  popis.some((w) => w.startsWith(dio) && !(NIJE[dio] ?? []).some((x) => w.startsWith(x)));
const tocno = (popis: string[], dio: string) => popis.includes(dio);

/**
 * Svaka rijec upita mora pogoditi pocetak neke rijeci u nazivu, hrvatskom ili
 * engleskom (izravno ili preko rjecnika). Hrvatski nazivi i kraci nazivi idu prvi.
 */
export function traziNamirnice(baza: Namirnica[], upit: string, koliko = 8): Namirnica[] {
  const dijelovi = rijeci(upit).filter((w) => w.length >= 2);
  if (!dijelovi.length) return [];

  const pogoci: { n: Namirnica; bodovi: number }[] = [];
  for (const x of indeks(baza)) {
    let bodovi = 0;
    let sve = true;
    for (const d of dijelovi) {
      if (pocinje(x.hr, d)) {
        bodovi += (x.hr[0]?.startsWith(d) ? 6 : 4) + (tocno(x.hr, d) ? 2 : 0);
        continue;
      }
      if (pocinje(x.en, d)) {
        bodovi += (x.en[0]?.startsWith(d) ? 3 : 2) + (tocno(x.en, d) ? 2 : 0);
        continue;
      }
      const en = prijevodi(d);
      const pogodak = en.find((e) => {
        const ew = e.split(' ');
        return ew.every((w) => pocinje(x.en, w));
      });
      if (pogodak) {
        bodovi += x.en[0] === pogodak.split(' ')[0] ? 3 : 1;
        continue;
      }
      sve = false;
      break;
    }
    if (!sve) continue;
    if (x.n.hr) bodovi += 3;
    pogoci.push({ n: x.n, bodovi });
  }

  return pogoci
    .sort((a, b) => b.bodovi - a.bodovi || a.n.i.length - b.n.i.length || a.n.i.localeCompare(b.n.i))
    .slice(0, koliko)
    .map((p) => p.n);
}

/** Velike vrijednosti na cijeli broj, srednje na desetinku, male (µg, mg) na tisucinku. */
export function zaokruzi(x: number): number {
  return x >= 100 ? Math.round(x) : x >= 1 ? Math.round(x * 10) / 10 : Math.round(x * 1000) / 1000;
}

/** Nutrijenti porcije iz vrijednosti na 100 g. Zaokruzeno, bez praznih vrijednosti. */
export function porcija(na100: Record<string, number>, grama: number): Record<string, number> {
  const k = Math.max(0, grama) / 100;
  const izlaz: Record<string, number> = {};
  for (const [kod, v] of Object.entries(na100)) {
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    izlaz[kod] = zaokruzi(v * k);
  }
  return izlaz;
}
