import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nazivNamirnice, porcija, traziNamirnice, zaokruzi, type Namirnica } from '../src/domain/pretraga';
import { nazivIzOff, nutrijentiIzOff, prikazNaziva, valjanBarkod } from '../src/domain/off';
import { imeIGrami, na100IzObroka, nedavno, nutrijentiDana, obrokIzNamirnice, ocistiNutrijente, promijeniKolicinu } from '../src/domain/obrok';
import { ocistiPaket } from '../src/domain/paket';
import { NUTRIENT_BY_CODE } from '../src/domain/nutrients';

const baza = (JSON.parse(readFileSync('public/podaci/namirnice.json', 'utf8')) as { namirnice: Namirnica[] }).namirnice;
const imena = (upit: string, n = 5) => traziNamirnice(baza, upit, n).map((x) => x.i);

describe('baza namirnica', () => {
  it('ima tisuce namirnica, svaka s energijom i poznatim kodovima', () => {
    expect(baza.length).toBeGreaterThan(3000);
    for (const n of baza) {
      expect(typeof n.n.kcal).toBe('number');
      for (const kod of Object.keys(n.n)) expect(NUTRIENT_BY_CODE[kod], kod).toBeDefined();
    }
  });

  it('id je jedinstven', () => {
    expect(new Set(baza.map((n) => n.id)).size).toBe(baza.length);
  });

  it('vecina ima mikronutrijente', () => {
    const sVitaminima = baza.filter((n) => n.n.vitamin_c_mg !== undefined || n.n.iron_mg !== undefined).length;
    expect(sVitaminima / baza.length).toBeGreaterThan(0.7);
  });
});

describe('traziNamirnice', () => {
  it('nalazi hrvatske nazive prve', () => {
    expect(imena('jaja')[0]).toMatch(/^Jaj/);
    expect(imena('piletina')[0]).toMatch(/^Pile/);
    expect(imena('zobene')[0]).toMatch(/^Zobene/);
  });

  it('sir nije sirovo', () => {
    for (const i of imena('sir', 8)) expect(i.toLowerCase()).not.toMatch(/^sirov/);
  });

  it('radi bez kvacica i s engleskim upitom', () => {
    expect(imena('cokolada').length).toBeGreaterThan(0);
    expect(imena('egg')[0].toLowerCase()).toMatch(/jaj|egg/);
  });

  it('prazan ili prekratak upit ne vraca nista', () => {
    expect(traziNamirnice(baza, '')).toEqual([]);
    expect(traziNamirnice(baza, 'a')).toEqual([]);
  });
});

describe('porcija i zaokruzivanje', () => {
  it('skalira na grame', () => {
    expect(porcija({ kcal: 350, protein_g: 12.5, iron_mg: 0.42 }, 50)).toEqual({ kcal: 175, protein_g: 6.3, iron_mg: 0.21 });
  });

  it('nula grama je nula, negativno se ne broji', () => {
    expect(porcija({ kcal: 100 }, -5)).toEqual({ kcal: 0 });
  });

  it('male vrijednosti cuvaju tisucinke', () => {
    expect(zaokruzi(0.0123)).toBe(0.012);
    expect(zaokruzi(12.34)).toBe(12.3);
    expect(zaokruzi(123.4)).toBe(123);
  });
});

describe('Open Food Facts', () => {
  it('pretvara grame u mg i µg', () => {
    const n = nutrijentiIzOff({
      'energy-kcal_100g': 539,
      proteins_100g: 6.3,
      carbohydrates_100g: 57.5,
      fat_100g: 30.9,
      sodium_100g: 0.0428,
      'vitamin-c_100g': 0.213,
      'vitamin-d_100g': 0.000005,
      calcium_100g: 0.12,
    })!;
    expect(n.kcal).toBe(539);
    expect(n.sodium_mg).toBe(42.8);
    expect(n.vitamin_c_mg).toBe(213);
    expect(n.vitamin_d_ug).toBe(5);
    expect(n.calcium_mg).toBe(120);
    expect(n.salt_g).toBe(0.107);
  });

  it('kJ bez kcal, i makro bez energije', () => {
    expect(nutrijentiIzOff({ energy_100g: 418.4, proteins_100g: 1 })!.kcal).toBe(100);
    expect(nutrijentiIzOff({ proteins_100g: 10, carbohydrates_100g: 10, fat_100g: 10 })!.kcal).toBe(170);
  });

  it('bez podataka ili s nemogucim brojevima vraca null', () => {
    expect(nutrijentiIzOff({})).toBeNull();
    expect(nutrijentiIzOff({ 'energy-kcal_100g': 4000 })).toBeNull();
    expect(nutrijentiIzOff({ 'energy-kcal_100g': 100, fat_100g: 150 })).toBeNull();
  });

  it('voda s nula kcal je podatak', () => {
    expect(nutrijentiIzOff({ 'energy-kcal_100g': 0 })).toMatchObject({ kcal: 0, protein_g: 0 });
  });

  it('naziv: hrvatski, marka ispred kad je nema u nazivu', () => {
    const p = nazivIzOff({ product_name: 'Yogurt', product_name_hr: 'Jogurt', brands: 'Dukat, Lactalis' }, '1');
    expect(prikazNaziva(p.naziv, p.marka)).toBe('Dukat Jogurt');
    expect(prikazNaziva('Cedevita naranča', 'Cedevita')).toBe('Cedevita naranča');
    expect(nazivIzOff({}, '385').naziv).toBe('Proizvod 385');
  });

  it('kontrolna znamenka barkoda', () => {
    expect(valjanBarkod('3017620422003')).toBe(true);
    expect(valjanBarkod('3017620422004')).toBe(false);
    expect(valjanBarkod('96385074')).toBe(true);
    expect(valjanBarkod('036000291452')).toBe(true);
    expect(valjanBarkod('12345')).toBe(false);
  });
});

describe('obrok', () => {
  const zob = { kcal: 370, protein_g: 13, carbs_g: 60, fat_g: 7, iron_mg: 4.2, fiber_g: 10 };

  it('od namirnice: makro na vrhu, ostalo u n, grami i izvor', () => {
    const o = obrokIzNamirnice('Zobene pahuljice', zob, 60, 'baza:c1');
    expect(o).toEqual({
      ime: 'Zobene pahuljice',
      kcal: 222,
      p: 7.8,
      u: 36,
      m: 4.2,
      g: 60,
      n: { iron_mg: 2.5, fiber_g: 6 },
      izvor: 'baza:c1',
    });
  });

  it('promjena kolicine skalira sve, ime ostaje', () => {
    const o = promijeniKolicinu(obrokIzNamirnice('Zob', zob, 60), 120);
    expect(o.g).toBe(120);
    expect(o.kcal).toBe(444);
    expect(o.n?.iron_mg).toBe(5);
    expect(o.ime).toBe('Zob');
  });

  it('rucni unos bez grama se ne skalira', () => {
    const r = { ime: 'Ručak', kcal: 600, p: 30, u: 50, m: 20 };
    expect(promijeniKolicinu(r, 200)).toBe(r);
    expect(na100IzObroka(r)).toBeNull();
  });

  it('stari zapis s gramima u imenu', () => {
    expect(imeIGrami({ ime: 'Riža kuhana 150 g', kcal: 195, p: 4, u: 42, m: 0.5 })).toEqual({ ime: 'Riža kuhana', g: 150 });
    expect(imeIGrami({ ime: 'Ručak', kcal: 1, p: 0, u: 0, m: 0 })).toEqual({ ime: 'Ručak', g: null });
  });

  it('nedavno: najnovije prvo, bez ponavljanja, samo s gramima', () => {
    const hrana = {
      '2026-12-05': [obrokIzNamirnice('Zob', zob, 60), { ime: 'Ručak', kcal: 600, p: 30, u: 50, m: 20 }],
      '2026-12-06': [obrokIzNamirnice('Jaje', { kcal: 140, protein_g: 12.5, carbs_g: 0.7, fat_g: 9.5 }, 120), obrokIzNamirnice('Zob', zob, 80)],
    };
    const n = nedavno(hrana);
    expect(n.map((x) => x.ime)).toEqual(['Zob', 'Jaje']);
    expect(n[0].g).toBe(80);
    expect(n[0].na100.kcal).toBe(370);
  });

  it('vitamini i minerali dana s postotkom EU preporuke', () => {
    const d = nutrijentiDana([obrokIzNamirnice('Zob', zob, 100), { ime: 'Ručak', kcal: 600, p: 30, u: 50, m: 20 }]);
    expect(d.saPodacima).toBe(1);
    expect(d.ukupno).toBe(2);
    expect(d.stavke.find((s) => s.kod === 'iron_mg')).toMatchObject({ iznos: 4.2, jedinica: 'mg', postotak: 30 });
    expect(d.stavke.find((s) => s.kod === 'fiber_g')?.postotak).toBeNull();
  });

  it('cisti nepoznate kodove i krive brojeve', () => {
    expect(ocistiNutrijente({ iron_mg: '2', zlo: 5, kcal: -1, salt_g: 'x' })).toEqual({ iron_mg: 2 });
    expect(ocistiNutrijente(null)).toBeUndefined();
    expect(ocistiNutrijente([1])).toBeUndefined();
  });

  it('paket za bazu nosi grame, nutrijente i izvor', () => {
    const o = obrokIzNamirnice('Zob', zob, 60, 'baza:c1');
    expect(ocistiPaket('hrana', [o])).toEqual([o]);
    expect(ocistiPaket('hrana', [{ ime: 'X', kcal: 1, p: 0, u: 0, m: 0, g: -3, n: 'ne', izvor: 5 }])).toEqual([
      { ime: 'X', kcal: 1, p: 0, u: 0, m: 0 },
    ]);
  });
});

describe('nazivi na dva jezika', () => {
  it('svaka namirnica ima hrvatski i engleski naziv', () => {
    for (const n of baza) {
      expect(n.i, n.id).toBeTruthy();
      expect(n.en, n.id).toBeTruthy();
    }
    // Hrvatski naziv nije samo prepisani engleski (osim imena koja su ista na oba jezika).
    const isti = baza.filter((n) => n.i === n.en).length;
    expect(isti / baza.length).toBeLessThan(0.05);
  });

  it('pretraga radi na oba jezika, a prikazuje jezik aplikacije', () => {
    const en = traziNamirnice(baza, 'piletina', 3, 'en').map((n) => nazivNamirnice(n, 'en'));
    expect(en.join(' ')).toMatch(/Chicken/);
    const hr = traziNamirnice(baza, 'chicken', 3, 'hr').map((n) => nazivNamirnice(n, 'hr'));
    expect(hr.join(' ')).toMatch(/Pile/);
    expect(nazivNamirnice(baza.find((n) => n.i === 'Sarma')!, 'en')).toBe('Sarma (stuffed cabbage rolls)');
  });
});
