import { describe, expect, it } from 'vitest';
import { GRAM, mjereZa, opisKolicine, pakiranje, pocetnaKolicina, prikazKolicine, uGrame } from '../src/domain/mjere';

describe('mjere za namirnicu', () => {
  it('jaje ima grame i tri velicine, bez ml', () => {
    const m = mjereZa('Jaje, sirovo', 'baza:c22000');
    expect(m.map((x) => x.naziv)).toEqual(['g', 'malo jaje', 'srednje jaje', 'veliko jaje']);
  });
  it('mlijeko ima ml s gustocom', () => {
    const ml = mjereZa('Mlijeko, polumasno', 'baza:c19041').find((x) => x.id === 'ml');
    expect(ml?.g).toBe(1.03);
    expect(uGrame(250, ml!)).toBe(257.5);
  });
  it('tekucina bez id se prepozna po imenu, cokolada ne', () => {
    expect(mjereZa('Orange juice, pure').some((x) => x.id === 'ml')).toBe(true);
    expect(mjereZa('Milk chocolate, bar').some((x) => x.id === 'ml')).toBe(false);
    expect(mjereZa('Milk powder, skimmed').some((x) => x.id === 'ml')).toBe(false);
  });
  it('proizvod s barkodom dobije pakiranje i ml kad je pice', () => {
    const m = mjereZa('Cola', 'barkod:5449000000996', '330 ml');
    expect(m.find((x) => x.id === 'ml')?.g).toBe(1);
    expect(m.find((x) => x.id === 'kom:pak')).toEqual({ id: 'kom:pak', naziv: 'pakiranje (330 ml)', g: 330 });
  });
});

describe('pakiranje s deklaracije', () => {
  it('cita volumen, masu i visestruko pakiranje', () => {
    expect(pakiranje('1 l')).toEqual({ komad: 1000, tekucina: true });
    expect(pakiranje('500 g')).toEqual({ komad: 500, tekucina: false });
    expect(pakiranje('4 x 125 g')).toEqual({ komad: 125, tekucina: false });
    expect(pakiranje('0,5 L')).toEqual({ komad: 500, tekucina: true });
    expect(pakiranje('nepoznato')).toBeNull();
  });
});

describe('opis i prikaz kolicine', () => {
  it('jedan komad bez puta, vise s puta', () => {
    const m = mjereZa('Jaje, sirovo', 'baza:c22000').find((x) => x.id === 'kom:m')!;
    expect(opisKolicine(1, m)).toBe('1 srednje jaje');
    expect(opisKolicine(2, m)).toBe('2 × srednje jaje');
    expect(opisKolicine(250, { id: 'ml', naziv: 'ml', g: 1.03 })).toBe('250 ml');
  });
  it('upisane grame prikaze kao komad kad se slazu, inace u gramima', () => {
    expect(prikazKolicine(51, 'Jaje, sirovo', 'baza:c22000')).toBe('1 srednje jaje (51 g)');
    expect(prikazKolicine(102, 'Jaje, sirovo', 'baza:c22000')).toBe('2 × srednje jaje (102 g)');
    expect(prikazKolicine(100, 'Jaje, sirovo', 'baza:c22000')).toBe('100 g');
    expect(prikazKolicine(257.5, 'Mlijeko, polumasno', 'baza:c19041')).toBe('250 ml');
    expect(prikazKolicine(60, 'Zobene pahuljice', 'baza:c9311')).toBe('60 g');
  });
});

describe('pocetna kolicina', () => {
  it('nova namirnica pocne od srednjeg komada, 250 ml ili 100 g', () => {
    expect(pocetnaKolicina(mjereZa('Banana', 'baza:c13005')).mjera.naziv).toBe('srednja banana');
    expect(pocetnaKolicina(mjereZa('Mlijeko, polumasno', 'baza:c19041'))).toMatchObject({ kolicina: 250 });
    expect(pocetnaKolicina([GRAM])).toEqual({ kolicina: 100, mjera: GRAM });
  });
  it('poznati grami se vrate u istoj mjeri', () => {
    const r = pocetnaKolicina(mjereZa('Banana', 'baza:c13005'), 136);
    expect(r.kolicina).toBe(1);
    expect(r.mjera.naziv).toBe('velika banana');
  });
});

describe('mjere na engleskom', () => {
  it('komadi i pakiranje imaju engleske nazive', () => {
    const banana = mjereZa('Banana', 'baza:c13005', null, 'en').map((m) => m.naziv);
    expect(banana).toContain('large banana');
    expect(banana.join(' ')).not.toMatch(/srednja|velika|mala/);
    const mlijeko = mjereZa('Mlijeko', 'barkod:1', '1 l', 'en').map((m) => m.naziv);
    expect(mlijeko).toContain('package (1000 ml)');
  });

  it('prikaz kolicine koristi tocku i engleski naziv', () => {
    expect(prikazKolicine(136, 'Banana', 'baza:c13005', 'en')).toBe('1 large banana (136 g)');
    expect(opisKolicine(1.5, GRAM, 'en')).toBe('1.5 g');
  });
});
