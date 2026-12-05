import { describe, expect, it } from 'vitest';
import {
  ciljAktivnihKcal,
  medijan,
  omjerTereta,
  osnova,
  preporuka,
  spremnost,
  udioCilja,
  type DanOporavka,
} from '../src/domain/spremnost.js';

const bazniDani = (): DanOporavka[] =>
  Array.from({ length: 28 }, (_, i) => ({
    datum: `2026-11-${String(i + 1).padStart(2, '0')}`,
    hrv_ms: 40 + (i % 3),
    puls_odmor: 58 + (i % 2),
    aktivne_kcal: 500,
  }));

describe('spremnost', () => {
  it('medijan ne mijenja ulaz i ne ovisi o redu', () => {
    expect(medijan([3, 1, 2])).toBe(2);
    expect(medijan([4, 1, 3, 2])).toBe(2.5);
    expect(medijan([])).toBeNull();
  });

  it('osnova gleda samo dane prije ocjenjivanog dana', () => {
    const dani: DanOporavka[] = [
      { datum: '2026-11-01', hrv_ms: 30 },
      { datum: '2026-11-02', hrv_ms: 50 },
      { datum: '2026-11-03', hrv_ms: 10 },
    ];
    expect(osnova(dani, 'hrv_ms', '2026-11-03')).toBe(40);
    expect(osnova(dani, 'hrv_ms', '2026-11-01')).toBeNull();
  });

  it('dobar san, HRV iznad osnove i miran puls daju visoku ocjenu', () => {
    const dani = bazniDani();
    dani.push({
      datum: '2026-11-29',
      san_min: 480,
      san_duboki_min: 100,
      san_rem_min: 90,
      san_budan_min: 20,
      hrv_ms: 46,
      puls_odmor: 57,
      aktivne_kcal: 520,
    });
    const s = spremnost(dani, '2026-11-29');
    expect(s.ocjena).toBeGreaterThanOrEqual(85);
    expect(s.razina).toBe('spremno');
    expect(s.dijelovi).toHaveLength(4);
  });

  it('preporuka za spreman dan nosi hrvatske dijakritike', () => {
    const dani = bazniDani();
    dani.push({
      datum: '2026-11-29',
      san_min: 480,
      san_duboki_min: 100,
      san_rem_min: 90,
      san_budan_min: 20,
      hrv_ms: 47,
      puls_odmor: 52,
      aktivne_kcal: 520,
    });
    const s = spremnost(dani, '2026-11-29');
    const recenica = preporuka(s);
    expect(s.razina).toBe('spremno');
    expect(recenica).toContain('možeš ići na težak trening');
    expect(recenica).not.toMatch(/mozes|tezak/);
  });

  it('kratak san i HRV pod osnovom ruse ocjenu i prica kaze zasto', () => {
    const dani = bazniDani();
    dani.push({
      datum: '2026-11-29',
      san_min: 300,
      san_budan_min: 60,
      hrv_ms: 31,
      puls_odmor: 58,
      aktivne_kcal: 700,
    });
    const s = spremnost(dani, '2026-11-29');
    expect(s.ocjena).toBeLessThan(60);
    expect(s.razina).toBe('odmori');
    expect(preporuka(s)).toContain('ispod osnove');
  });

  it('bez podataka s uredaja ocjena je nula i kaze da nema podataka', () => {
    const s = spremnost([], '2026-11-29');
    expect(s.ocjena).toBe(0);
    expect(s.dijelovi).toHaveLength(0);
    expect(preporuka(s)).toContain('Nema podataka');
  });

  it('dan bez vlastitog sna nasljeduje nista, ali koristi HRV iz osnove', () => {
    const dani = bazniDani();
    dani.push({ datum: '2026-11-29', hrv_ms: 41 });
    const s = spremnost(dani, '2026-11-29');
    expect(s.dijelovi.map((d) => d.kljuc)).toEqual(['hrv', 'opterecenje']);
    expect(s.sanMin).toBeNull();
  });

  it('teret iznad navike obara dio opterecenja', () => {
    const dani = bazniDani();
    for (let i = 0; i < 7; i += 1) dani[dani.length - 1 - i].aktivne_kcal = 900;
    dani.push({ datum: '2026-11-29', aktivne_kcal: 900 });
    const omjer = omjerTereta(dani, '2026-11-29');
    expect(omjer).not.toBeNull();
    expect(omjer as number).toBeGreaterThan(1.4);
  });

  it('cilj aktivnih kalorija je razlika potrosnje i bazalnog metabolizma', () => {
    expect(ciljAktivnihKcal(1800, 2790)).toBe(990);
    expect(ciljAktivnihKcal(2000, 1900)).toBe(0);
  });

  it('udio cilja se reze na nulu i jedan', () => {
    expect(udioCilja(4000, 8000)).toBe(0.5);
    expect(udioCilja(12000, 8000)).toBe(1);
    expect(udioCilja(null, 8000)).toBe(0);
    expect(udioCilja(100, 0)).toBe(0);
  });
});
