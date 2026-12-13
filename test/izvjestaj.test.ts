import { describe, expect, it } from 'vitest';
import { ciljRazdoblja, hrBroj, sastaviIzvjestaj, type UnosDana } from '../src/domain/izvjestaj';

const ciljevi = {
  kcalTrening: 2875,
  kcalOdmor: 2660,
  proteinTrening: 176,
  proteinOdmor: 158,
  danaTreninga: 4,
};

const dan = (datum: string, dopuna: Partial<UnosDana> = {}): UnosDana => ({
  datum,
  kcal: null,
  protein_g: null,
  ugljik_g: null,
  masti_g: null,
  volumen_kg: null,
  serija: null,
  tezina_kg: null,
  koraci: null,
  san_min: null,
  san_budan_min: null,
  azm_min: null,
  kardio_broj: 0,
  kardio_min: 0,
  kardio_km: 0,
  ...dopuna,
});

describe('hrBroj', () => {
  it('piše tisuće s točkom i decimale sa zarezom', () => {
    expect(hrBroj(2480)).toBe('2.480');
    expect(hrBroj(1.5, 1)).toBe('1,5');
    expect(hrBroj(79.06, 2)).toBe('79,06');
    expect(hrBroj(-0.3, 1)).toBe('-0,3');
    expect(hrBroj(1082)).toBe('1.082');
  });
});

describe('ciljRazdoblja', () => {
  it('važe cilj treninga i odmora po planiranim danima', () => {
    // 4/7 treninga: 2875*0.5714 + 2660*0.4286 = 2782.9
    expect(ciljRazdoblja(ciljevi).kcal).toBe(2783);
    // 176*0.5714 + 158*0.4286 = 167.9
    expect(ciljRazdoblja(ciljevi).protein_g).toBe(168);
  });

  it('svi dani treninga nose cilj treninga', () => {
    expect(ciljRazdoblja({ ...ciljevi, danaTreninga: 7 }).kcal).toBe(2875);
    expect(ciljRazdoblja({ ...ciljevi, danaTreninga: 0 }).kcal).toBe(2660);
  });
});

describe('sastaviIzvjestaj', () => {
  const tjedan = Array.from({ length: 7 }, (_, i) => {
    const datum = `2026-12-${String(i + 8).padStart(2, '0')}`;
    return dan(datum, {
      // 6 dana u granicama, jedan preko
      kcal: i === 6 ? 3600 : 2600 + i * 20,
      protein_g: i < 5 ? 180 : 150,
      volumen_kg: i === 0 || i === 2 || i === 4 || i === 6 ? 4200 : null,
      serija: i === 0 || i === 2 || i === 4 || i === 6 ? 16 : null,
      tezina_kg: i === 0 ? 80.2 : i === 6 ? 79.8 : null,
      koraci: 8000 + i * 100,
      san_min: 450 + i,
      san_budan_min: 40,
      azm_min: i === 1 ? 48 : 0,
      kardio_broj: i === 1 ? 1 : 0,
      kardio_min: i === 1 ? 42 : 0,
      kardio_km: i === 1 ? 7.4 : 0,
    });
  });

  const izvjestaj = sastaviIzvjestaj(tjedan, {
    od: '2026-12-08',
    do: '2026-12-14',
    ciljevi,
    prethodno: { volumen_kg: 15800, kcal_prosjek: 2450, tezina_kg: 80.4 },
  });

  it('pokriva točno sedam dana i priznaje nedovoljno podataka za analizu', () => {
    expect(izvjestaj.dana).toBe(7);
    expect(izvjestaj.dovoljno).toBe(false);
    expect(izvjestaj.fali_dana).toBe(3);
    expect(izvjestaj.analiza).toBeNull();
  });

  it('kalorije: prosjek, cilj i dani unutar granice', () => {
    const blok = izvjestaj.blokovi.find((b) => b.kljuc === 'kalorije')!;
    // 2600..2700 za šest dana plus 3600 = 19.500 / 7 = 2785,7
    expect(blok.broj).toBe('2.786');
    expect(blok.dana).toBe(7);
    expect(blok.recenica).toContain('prema cilju 2.783');
    expect(blok.recenica).toContain('6 od 7 dana unutar 10 posto');
  });

  it('protein računa pogođeni cilj po danu', () => {
    const blok = izvjestaj.blokovi.find((b) => b.kljuc === 'protein')!;
    // pet puta 180 plus dva puta 150 = 1200 / 7 = 171,4
    expect(blok.broj).toBe('171');
    expect(blok.recenica).toContain('cilj pogođen 5 od 7 dana');
  });

  it('trening: četiri od četiri planirana i promjena obujma', () => {
    const blok = izvjestaj.blokovi.find((b) => b.kljuc === 'trening')!;
    expect(blok.broj).toBe('4 od 4');
    expect(blok.recenica).toContain('16.800 kg');
    expect(blok.recenica).toContain('+6 posto prema prošlom razdoblju');
  });

  it('kardio i težina nose svoje brojeve', () => {
    const kardio = izvjestaj.blokovi.find((b) => b.kljuc === 'kardio')!;
    expect(kardio.broj).toBe('1');
    expect(kardio.recenica).toContain('42 minuta');
    expect(kardio.recenica).toContain('48 aktivnih zona minuta');
    expect(kardio.recenica).toContain('7,4 km');

    const tezina = izvjestaj.blokovi.find((b) => b.kljuc === 'tezina')!;
    expect(tezina.broj).toBe('79,8');
    expect(tezina.recenica).toContain('-0,4 kg');
    expect(tezina.recenica).toContain('-0,47 kg po tjednu');
  });

  it('san priznaje da nema podataka kad ih nema', () => {
    const prazan = sastaviIzvjestaj([dan('2026-12-08')], { od: '2026-12-08', do: '2026-12-14', ciljevi });
    const san = prazan.blokovi.find((b) => b.kljuc === 'san')!;
    expect(san.broj).toBe('–');
    expect(san.recenica).toBe('Nema podataka o snu.');
    expect(prazan.blokovi.find((b) => b.kljuc === 'kalorije')!.recenica).toBe('Nema unosa hrane u razdoblju.');
  });

  it('dani izvan razdoblja se ne broje', () => {
    const sVisom = [...tjedan, dan('2026-11-30', { kcal: 2200, protein_g: 170 })];
    const bez = sastaviIzvjestaj(sVisom, { od: '2026-12-08', do: '2026-12-14', ciljevi });
    expect(bez.blokovi.find((b) => b.kljuc === 'kalorije')!.dana).toBe(7);
  });
});

describe('analiza za mjesec', () => {
  it('s deset dana hrane daje tri odjeljka sa brojevima', () => {
    const dani = Array.from({ length: 10 }, (_, i) => {
      const datum = `2026-12-${String(i + 1).padStart(2, '0')}`;
      return dan(datum, {
        kcal: 2300,
        protein_g: 150,
        tezina_kg: 80 - i * 0.1,
        volumen_kg: i % 3 === 0 ? 4000 : null,
        san_min: 400,
        san_budan_min: 60,
      });
    });

    const izvjestaj = sastaviIzvjestaj(dani, {
      od: '2026-12-01',
      do: '2026-12-10',
      ciljevi,
      prethodno: { volumen_kg: 12000, kcal_prosjek: 2500, tezina_kg: 80.2 },
    });

    expect(izvjestaj.dovoljno).toBe(true);
    expect(izvjestaj.analiza).not.toBeNull();
    const a = izvjestaj.analiza!;
    expect(a.pomaklo.length).toBeGreaterThan(0);
    expect(a.stoji.some((r) => r.includes('San ispod 7 h'))).toBe(true);
    expect(a.sljedece.length).toBeGreaterThan(0);
    expect(a.sljedece.length).toBeLessThanOrEqual(3);
    // Svaka tvrdnja mora nositi broj.
    for (const recenica of [...a.pomaklo, ...a.stoji, ...a.sljedece]) {
      expect(recenica).toMatch(/\d/);
    }
  });

  it('kad je sve u granicama, analiza to kaže bez izmišljanja', () => {
    const dani = Array.from({ length: 12 }, (_, i) => {
      const datum = `2026-12-${String(i + 1).padStart(2, '0')}`;
      return dan(datum, { kcal: 2750, protein_g: 175, tezina_kg: 80, volumen_kg: 5000, serija: 18, san_min: 480, san_budan_min: 30 });
    });

    const a = sastaviIzvjestaj(dani, { od: '2026-12-01', do: '2026-12-12', ciljevi, prethodno: { volumen_kg: 60000, kcal_prosjek: null, tezina_kg: 80 } }).analiza!;
    expect(a.pomaklo).toContain('Kalorije unutar 10 posto cilja 12 od 12 dana.');
    expect(a.sljedece[0]).toBe('Ništa ne mijenjaj, brojevi drže smjer.');
  });
});

describe('oblikSerija', () => {
  it('slaze broj i rijec', async () => {
    const { oblikSerija } = await import('../src/domain/izvjestaj');
    expect([1, 2, 3, 4, 5, 11, 12, 21, 22, 25].map((n) => `${n} ${oblikSerija(n)}`)).toEqual([
      '1 serija',
      '2 serije',
      '3 serije',
      '4 serije',
      '5 serija',
      '11 serija',
      '12 serija',
      '21 serija',
      '22 serije',
      '25 serija',
    ]);
  });
});

describe('izvjestaj na engleskom', () => {
  it('rečenice i brojevi na engleskom', () => {
    expect(hrBroj(2480, 0, 'en')).toBe('2,480');
    expect(hrBroj(1.5, 1, 'en')).toBe('1.5');
    const dani = Array.from({ length: 7 }, (_, i) => dan(`2026-12-0${i + 1}`, { kcal: 2600, protein_g: 120, volumen_kg: 4200, serija: 18, tezina_kg: 80.4 }));
    const r = sastaviIzvjestaj(dani, { od: '2026-12-01', do: '2026-12-07', ciljevi, jezik: 'en' });
    const kcal = r.blokovi.find((x) => x.kljuc === 'kalorije')!;
    expect(kcal.naslov).toBe('Calories');
    expect(kcal.recenica).toMatch(/^Average 2,600 kcal against a target of 2,7\d\d, \d of 7 days within 10 percent\.$/);
    expect(r.blokovi.find((x) => x.kljuc === 'trening')!.recenica).toBe('Volume 29,400 kg in 126 sets.');
    const tekst = r.blokovi.map((x) => `${x.naslov} ${x.jedinica} ${x.recenica}`).join(' ');
    expect(tekst).not.toMatch(/[čćšžđ]|prosjek|razdoblju/);
  });
});
