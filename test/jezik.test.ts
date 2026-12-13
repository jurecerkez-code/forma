import { describe, expect, it } from 'vitest';
import { jeJezik, jezikIzPreglednika } from '../src/domain/jezik';
import { poruke } from '../lib/i18n/poruke';

describe('jezik', () => {
  it('prepozna samo hr i en', () => {
    expect(jeJezik('hr')).toBe(true);
    expect(jeJezik('en')).toBe(true);
    expect(jeJezik('de')).toBe(false);
    expect(jeJezik(null)).toBe(false);
  });
  it('iz preglednika: hrvatski i srodni su hr, ostalo en, bez zaglavlja hr', () => {
    expect(jezikIzPreglednika('hr-HR,hr;q=0.9,en;q=0.8')).toBe('hr');
    expect(jezikIzPreglednika('bs-BA')).toBe('hr');
    expect(jezikIzPreglednika('de-DE,de;q=0.9')).toBe('en');
    expect(jezikIzPreglednika('en-US')).toBe('en');
    expect(jezikIzPreglednika(null)).toBe('hr');
  });
  it('engleski ima svaki kljuc koji ima hrvatski', () => {
    const kljucevi = (o: object, put = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? kljucevi(v, `${put}${k}.`) : [`${put}${k}`]));
    expect(kljucevi(poruke('en')).sort()).toEqual(kljucevi(poruke('hr')).sort());
  });
});
