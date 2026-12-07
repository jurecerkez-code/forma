import { describe, expect, it } from 'vitest';
import { AZM_DNEVNO_MIN, ciljOpterecenja, osnovaAzm, preporukaOpterecenja } from '../src/domain/opterecenje';
import { ocjenaSna } from '../src/domain/spremnost';

describe('osnova aktivnih zona minuta', () => {
  it('je medijan prethodnih dana', () => {
    expect(osnovaAzm([20, 40, 60, 30, 50])).toBe(40);
  });
  it('nikad nije ispod dnevnog dijela tjednog cilja', () => {
    expect(osnovaAzm([0, 5, 10])).toBe(AZM_DNEVNO_MIN);
    expect(osnovaAzm([])).toBe(AZM_DNEVNO_MIN);
  });
  it('gleda samo zadnjih 28 dana', () => {
    const stari = Array(30).fill(100);
    const novi = Array(28).fill(40);
    expect(osnovaAzm([...stari, ...novi])).toBe(40);
  });
});

describe('cilj opterecenja', () => {
  const prije = Array(14).fill(40);
  it('raste sa spremnošću', () => {
    expect(ciljOpterecenja('spremno', prije)).toEqual({ od: 40, do: 60, osnova: 40 });
    expect(ciljOpterecenja('umjereno', prije)).toEqual({ od: 25, do: 40, osnova: 40 });
    expect(ciljOpterecenja('odmori', prije)).toEqual({ od: 0, do: 15, osnova: 40 });
  });
  it('gornja granica je barem 5 minuta', () => {
    expect(ciljOpterecenja('odmori', []).do).toBeGreaterThanOrEqual(5);
  });
});

describe('preporuka opterecenja', () => {
  const cilj = { od: 40, do: 60, osnova: 40 };
  it('kaže raspon prije treninga', () => {
    expect(preporukaOpterecenja('spremno', 0, cilj)).toBe('Dan za jači trening: ciljaj 40 do 60 min u aktivnim zonama.');
  });
  it('kaže koliko je ostalo u rasponu', () => {
    expect(preporukaOpterecenja('spremno', 45, cilj)).toBe('U rasponu si. Do gornje granice od 60 min ima još 15 min.');
  });
  it('kaže kad je cilj ispunjen', () => {
    expect(preporukaOpterecenja('spremno', 70, cilj)).toBe('Cilj za danas je ispunjen: 70 min u zonama. Dalje samo lagano.');
  });
  it('na dan odmora daje samo gornju granicu', () => {
    const odmor = { od: 0, do: 15, osnova: 40 };
    expect(preporukaOpterecenja('odmori', 5, odmor)).toBe('Dan za oporavak: najviše 15 min u aktivnim zonama, šetnja je dovoljna.');
    expect(preporukaOpterecenja('odmori', 20, odmor)).toBe('Za dan oporavka je dosta: 20 min u zonama, a gornja granica je 15.');
  });
});

describe('ocjena sna', () => {
  it('je 100 za 8 sati bez buđenja s dosta dubokog i REM sna', () => {
    expect(ocjenaSna({ datum: '2026-12-07', san_min: 480, san_duboki_min: 110, san_rem_min: 130, san_budan_min: 0 })).toBe(100);
  });
  it('pada s kraćim snom', () => {
    const kratko = ocjenaSna({ datum: '2026-12-07', san_min: 360, san_duboki_min: 75, san_rem_min: 90, san_budan_min: 0 });
    expect(kratko).toBeLessThan(80);
  });
  it('nema ocjene bez sna', () => {
    expect(ocjenaSna({ datum: '2026-12-07' })).toBeNull();
  });
});
