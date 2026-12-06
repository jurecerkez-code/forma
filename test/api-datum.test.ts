import { describe, expect, it } from 'vitest';
import { danaIz, danaZaDatum } from '../lib/api/podaci';
import { danasU, prikaziDatum } from '../src/domain/dates';
import { nazivMisica } from '../src/domain/programs';

const zahtjev = (q: string) => new Request(`https://forma.test/api/v1/sazetak${q}`);

describe('danaIz', () => {
  it('bez parametra vraca pad, ne jedan dan', () => {
    expect(danaIz(zahtjev(''), 30)).toBe(30);
    expect(danaIz(zahtjev('?dana='), 30)).toBe(30);
  });

  it('postuje raspon 1 do 730', () => {
    expect(danaIz(zahtjev('?dana=0'))).toBe(1);
    expect(danaIz(zahtjev('?dana=9999'))).toBe(730);
    expect(danaIz(zahtjev('?dana=14'))).toBe(14);
  });
});

describe('danaZaDatum', () => {
  it('danas treba jedan dan, prije 59 dana treba 60', () => {
    expect(danaZaDatum('2026-12-06', '2026-12-06')).toBe(1);
    expect(danaZaDatum('2026-10-08', '2026-12-06')).toBe(60);
  });

  it('buducnost, nepostojeci datum i preko 730 dana ne prolaze', () => {
    expect(danaZaDatum('2026-12-07', '2026-12-06')).toBeNull();
    expect(danaZaDatum('2026-02-30', '2026-12-06')).toBeNull();
    expect(danaZaDatum('2024-12-01', '2026-12-06')).toBeNull();
  });
});

describe('danasU', () => {
  it('nakon ponoci u Berlinu je vec sljedeci dan', () => {
    expect(danasU('Europe/Berlin', new Date('2026-12-05T23:30:00Z'))).toBe('2026-12-06');
    expect(danasU('UTC', new Date('2026-12-05T23:30:00Z'))).toBe('2026-12-05');
  });

  it('ljetno vrijeme pomice granicu na 22:00 UTC', () => {
    expect(danasU('Europe/Berlin', new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02');
  });
});

describe('prikaz', () => {
  it('datum za ekran', () => {
    expect(prikaziDatum('2026-12-05')).toBe('05.12.2026');
  });

  it('misici na hrvatskom', () => {
    expect(nazivMisica('chest')).toBe('prsa');
    expect(nazivMisica('nesto')).toBe('nesto');
  });
});
