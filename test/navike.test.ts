import { describe, expect, it } from 'vitest';
import { ciljVodeMl, navikeDana, promijeniVodu, vodaMl, zbrojNavika } from '../src/domain/navike';

describe('voda', () => {
  it('je jedan zapis po danu koji raste i pada', () => {
    let d = promijeniVodu([{ ime: 'Banana', kcal: 105, p: 1, u: 27, m: 0 }], 250);
    d = promijeniVodu(d, 250);
    expect(vodaMl(d)).toBe(500);
    expect(d.filter((o) => o.izvor === 'voda')).toHaveLength(1);
    expect(d[0].ime).toBe('Banana');
    d = promijeniVodu(d, -500);
    expect(d).toHaveLength(1);
    expect(vodaMl(d)).toBe(0);
  });
  it('ne ide ispod nule ni preko 5 l', () => {
    expect(promijeniVodu([], -250)).toEqual([]);
    expect(vodaMl(promijeniVodu([], 9000))).toBe(5000);
  });
  it('cilj iz pića po spolu', () => {
    expect(ciljVodeMl('male')).toBe(2000);
    expect(ciljVodeMl('female')).toBe(1600);
  });
});

describe('navike dana', () => {
  const osnova = { vodaMl: 2000, ciljVodeMl: 2000, proteinG: 150, ciljProteinaG: 160, ciljKoraka: 10000, ciljSnaMin: 420 };
  it('računa se iz podataka, devet desetina proteina je dovoljno', () => {
    const n = navikeDana({ ...osnova, koraci: 11000, sanMin: 400 });
    expect(n.map((x) => [x.kljuc, x.ispunjeno])).toEqual([
      ['voda', true],
      ['proteini', true],
      ['koraci', true],
      ['san', false],
    ]);
    expect(zbrojNavika(n)).toEqual({ ispunjeno: 3, od: 4 });
  });
  it('bez Fitbita koraci i san se ne broje', () => {
    const n = navikeDana({ ...osnova, koraci: null, sanMin: null });
    expect(zbrojNavika(n)).toEqual({ ispunjeno: 2, od: 2 });
    expect(n[2].opis).toBe('nema podatka s Fitbita');
  });
});
