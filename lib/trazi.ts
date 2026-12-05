export type Namirnica = {
  i: string;
  k: number;
  p: number;
  u: number;
  m: number;
  f?: number;
  s?: number;
};

const SINONIMI: Record<string, string> = {
  pile: 'chicken breast',
  piletina: 'chicken breast',
  pijetao: 'chicken',
  puretina: 'turkey',
  govedina: 'beef',
  junetina: 'beef',
  svinjetina: 'pork',
  svinjsko: 'pork',
  jaje: 'egg whole',
  jaja: 'egg whole',
  riza: 'rice white',
  riža: 'rice white',
  tjestenina: 'pasta cooked',
  pasta: 'pasta cooked',
  kruh: 'bread white',
  pecivo: 'bread roll',
  zob: 'oats',
  zobene: 'oats',
  pahuljice: 'oats',
  mlijeko: 'milk whole',
  jogurt: 'yoghurt greek',
  sir: 'cheese cheddar',
  skuta: 'cottage cheese',
  vrhnje: 'cream heavy',
  maslac: 'butter',
  maslinovo: 'olive oil',
  ulje: 'oil olive',
  med: 'honey',
  secer: 'sugars granulated',
  čokolada: 'chocolate dark',
  cokolada: 'chocolate dark',
  banana: 'bananas raw',
  jabuka: 'apples raw',
  naranca: 'oranges raw',
  jagoda: 'strawberries raw',
  borovnica: 'blueberries raw',
  grozde: 'grapes raw',
  krumpir: 'potatoes raw',
  batat: 'sweet potato',
  brokula: 'broccoli raw',
  spinat: 'spinach raw',
  rajcica: 'tomatoes red ripe raw',
  paprika: 'peppers sweet red raw',
  krastavac: 'cucumber raw',
  salata: 'lettuce iceberg raw',
  mrkva: 'carrots raw',
  luk: 'onions raw',
  cesnjak: 'garlic raw',
  gljive: 'mushrooms white raw',
  grah: 'beans snap',
  leca: 'lentils raw',
  slanutak: 'chickpeas',
  badem: 'almonds',
  orah: 'walnuts',
  ljesnjak: 'hazelnuts',
  kikiriki: 'peanuts',
  avokado: 'avocados raw',
  losos: 'salmon',
  tuna: 'tuna light canned',
  sardina: 'sardines',
  skampi: 'shrimp',
  whey: 'whey protein',
  protein: 'whey protein',
  soja: 'soybeans',
  tofu: 'tofu',
  humus: 'hummus',
};

export const bezKvakica = (s: string) =>
  s
    .toLowerCase()
    .replace(/č/g, 'c')
    .replace(/ć/g, 'c')
    .replace(/ž/g, 'z')
    .replace(/š/g, 's')
    .replace(/đ/g, 'd');

export function upiti(trazi: string): string[] {
  const t = bezKvakica(trazi.trim());
  if (t.length < 2) return [];
  const dodatni = new Set<string>([t]);
  for (const [hr, en] of Object.entries(SINONIMI)) {
    const k = bezKvakica(hr);
    if (k.startsWith(t) || t.startsWith(k)) {
      dodatni.add(bezKvakica(en));
    }
  }
  return [...dodatni];
}

export function traziUSDA(sve: Namirnica[], trazi: string, koliko = 6): Namirnica[] {
  const upiti_ = upiti(trazi);
  if (!upiti_.length) return [];
  const dobri: { n: Namirnica; mjesto: number; duljina: number }[] = [];
  for (const n of sve) {
    const ime = bezKvakica(n.i);
    let mjesto = -1;
    let najbolje = Infinity;
    for (const u of upiti_) {
      const i = ime.indexOf(u);
      if (i === -1) continue;
      if (i < najbolje) {
        najbolje = i;
        mjesto = i === 0 ? 0 : 1;
      }
    }
    if (mjesto === -1) continue;
    dobri.push({ n, mjesto, duljina: n.i.length });
  }
  return dobri
    .sort((a, b) => a.mjesto - b.mjesto || a.duljina - b.duljina)
    .slice(0, koliko)
    .map((d) => d.n);
}
