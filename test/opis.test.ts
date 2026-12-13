import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { korijen, kljucUpita, prepoznajOpis, rastaviOpis } from '../src/domain/opis';
import { type Namirnica } from '../src/domain/pretraga';

const baza = (JSON.parse(readFileSync('public/podaci/namirnice.json', 'utf8')) as { namirnice: Namirnica[] }).namirnice;
const kratko = (q: string, j: 'hr' | 'en' = 'hr') =>
  prepoznajOpis(baza, q, j).stavke.map((s) => [s.kandidati[0]?.i ?? null, s.grama, s.sigurno] as const);

describe('rastavljanje recenice', () => {
  it('naziv jela, kolicine, jedinice i velicine', () => {
    const r = rastaviOpis('Napravio sam smuti od 50g zobenih i 1 srednje banane i 300ml mlijeka i 2 datulje.');
    expect(r.naziv).toBe('Smuti');
    expect(r.stavke.map((s) => [s.upit, s.kolicina, s.jedinica, s.velicina])).toEqual([
      ['zobenih', 50, 'g', null],
      ['banane', 1, null, 'm'],
      ['mlijeka', 300, 'ml', null],
      ['datulje', 2, null, null],
    ]);
  });

  it('brojevi rijecima, decimale sa zarezom, dl i kg', () => {
    const r = rastaviOpis('pola kile piletine, 1,5 dl soka i dvije jabuke');
    expect(r.stavke.map((s) => [s.upit, s.kolicina, s.jedinica, s.faktor])).toEqual([
      ['piletine', 0.5, 'g', 1000],
      ['soka', 1.5, 'ml', 100],
      ['jabuke', 2, null, 1],
    ]);
  });

  it('"s" dijeli samo kad lijevo vec ima kolicinu', () => {
    expect(rastaviOpis('šnita kruha s maslacem').stavke.map((s) => s.upit)).toEqual(['kruha', 'maslacem']);
    expect(rastaviOpis('kava s mlijekom').stavke.map((s) => s.upit)).toEqual(['kava mlijekom']);
    expect(rastaviOpis('mjerica proteina u 300 ml vode').stavke.map((s) => s.upit)).toEqual(['proteina', 'vode']);
  });

  it('korijen hvata padeze', () => {
    expect(['zobenih', 'mlijeka', 'banane', 'datulje', 'jaja', 'eggs'].map(korijen)).toEqual(['zoben', 'mlijek', 'banan', 'datulj', 'jaj', 'egg']);
    expect(kljucUpita('mlijeka')).toBe(kljucUpita('mlijeko'));
  });
});

describe('prepoznavanje u bazi', () => {
  it('smoothie iz primjera', () => {
    const r = kratko('napravio sam smuti od 50g zobenih i 1 srednje banane i 300ml mlijeka i 2 datulje');
    expect(r[0]).toEqual(['Zobene pahuljice', 50, true]);
    expect(r[1]).toEqual(['Banana', 118, true]);
    expect(r[2][0]).toMatch(/^Mlijeko/);
    expect(r[2][1]).toBeGreaterThan(300);
    expect(r[3][0]).toMatch(/^Datulj/);
  });

  it('komadi, jedinice i pretpostavke', () => {
    const r = kratko('dva jaja, šnita kruha s maslacem, šaka badema i ajvar');
    expect(r[0]).toEqual(['Jaje, sirovo', 102, true]);
    expect(r[1][0]).toMatch(/^Kruh/);
    expect(r[3]).toEqual(['Bademi', 30, false]);
    // Namaz bez kolicine je zlica, i trazi provjeru.
    expect(r[4]).toEqual(['Ajvar', 15, false]);
  });

  it('engleski naziv jela s clanom', () => {
    const r = rastaviOpis('a smoothie with 50 g oats, a medium banana, 300 ml milk and two dates');
    expect(r.naziv).toBe('Smoothie');
    expect(r.stavke.map((s) => s.upit)).toEqual(['oats', 'banana', 'milk', 'dates']);
  });

  it('engleski', () => {
    const r = prepoznajOpis(baza, 'a large banana, two eggs and 250 ml of milk', 'en').stavke;
    expect(r.map((s) => s.kandidati[0]?.en)).toEqual(['Banana, pulp, raw', 'Egg, raw', expect.stringMatching(/^Milk/)]);
    expect(r.map((s) => s.grama)).toEqual([136, 102, expect.any(Number)]);
  });

  it('zapamceni izbor ide prvi', () => {
    const punomasno = baza.find((n) => n.i === 'Mlijeko, punomasno')!;
    const r = prepoznajOpis(baza, '200 ml mlijeka', 'hr', { [kljucUpita('mlijeko')]: punomasno.id });
    expect(r.stavke[0].kandidati[0].id).toBe(punomasno.id);
  });

  it('nepoznato ostaje nepoznato', () => {
    const r = prepoznajOpis(baza, '2 qwzx', 'hr').stavke[0];
    expect(r.kandidati).toEqual([]);
    expect(r.grama).toBeNull();
  });
});

describe('diktat bez zareza', () => {
  it('nova stavka pocinje kod svake kolicine; "bez X" se preskace', () => {
    expect(kratko('50 g zobenih 300 ml mlijeka 3 datulje bez špice jedna velika banana').map(([i]) => i)).toEqual([
      'Zobene pahuljice',
      expect.stringMatching(/^Mlijeko/),
      expect.stringMatching(/^Datulje/),
      'Banana',
    ]);
    expect(kratko('2 jaja 2 kriske kruha 10 g maslaca').map(([, g]) => g)).toEqual([102, 60, 10]);
  });

  it('kolicina iza namirnice ostaje uz nju', () => {
    expect(kratko('banana 120 g')).toEqual([['Banana', 120, true]]);
  });
});
