import { describe, expect, it } from 'vitest';
import { na100Jela, obrokIzJela, ocistiJela, sastojakIzObroka, ukupnoGrama, type Jelo } from '../src/domain/jela';
import { obrokIzNamirnice } from '../src/domain/obrok';

const zob = { kcal: 370, protein_g: 13, carbs_g: 60, fat_g: 7, fiber_g: 10 };
const banana = { kcal: 90, protein_g: 1.1, carbs_g: 20, fat_g: 0.3, potassium_mg: 360 };
const mlijeko = { kcal: 46, protein_g: 3.3, carbs_g: 4.8, fat_g: 1.5, calcium_mg: 120 };

const smoothie: Jelo = {
  id: 'j1',
  naziv: 'Smoothie',
  sastojci: [
    { ime: 'Zobene pahuljice', izvor: 'baza:c9310', g: 50, na100: zob },
    { ime: 'Banana', izvor: 'baza:c13005', g: 118, na100: banana },
    { ime: 'Mlijeko', g: 309, na100: mlijeko },
  ],
};

describe('vlastita jela', () => {
  it('zbraja grame i nutrijente sastojaka', () => {
    expect(ukupnoGrama(smoothie)).toBe(477);
    const o = obrokIzJela(smoothie);
    // 185 + 106,2 + 142,1 kcal
    expect(o.kcal).toBe(433);
    expect(o.p).toBeCloseTo(6.5 + 1.3 + 10.2, 0);
    expect(o.g).toBe(477);
    expect(o.izvor).toBe('jelo:j1');
    // Mikronutrijenti idu dalje: kalij iz banane, kalcij iz mlijeka, vlakna iz zobi.
    expect(o.n?.potassium_mg).toBeCloseTo(424.8, 0);
    expect(o.n?.calcium_mg).toBeCloseTo(370.8, 0);
    expect(o.n?.fiber_g).toBeCloseTo(5, 0);
  });

  it('pola porcije je pola svega', () => {
    const o = obrokIzJela(smoothie, ukupnoGrama(smoothie) / 2);
    expect(o.kcal).toBe(217);
  });

  it('vrijednosti na 100 g su ponderirane gramima', () => {
    const n = na100Jela(smoothie);
    expect(n.kcal).toBeCloseTo((433.3 * 100) / 477, 0);
  });

  it('sastojak iz obroka zadrzi vrijednosti na 100 g', () => {
    const s = sastojakIzObroka(obrokIzNamirnice('Banana', banana, 118, 'baza:c13005'));
    expect(s?.g).toBe(118);
    expect(s?.na100.kcal).toBe(90);
    expect(s?.izvor).toBe('baza:c13005');
    expect(sastojakIzObroka({ ime: 'Rucno', kcal: 300, p: 10, u: 20, m: 5 })).toBeNull();
  });

  it('krivi zapisi otpadaju, ispravni ostaju', () => {
    const r = ocistiJela({
      jela: [
        smoothie,
        { id: 'j2', naziv: '', sastojci: smoothie.sastojci },
        { id: 'j3', naziv: 'Prazno', sastojci: [] },
        { id: 'j4', naziv: 'Krivo', sastojci: [{ ime: 'X', g: -5, na100: zob }, { ime: 'Y', g: 10, na100: { otrov: 1 } }] },
        { ...smoothie },
      ],
    });
    expect(r.map((x) => x.id)).toEqual(['j1']);
  });
});
