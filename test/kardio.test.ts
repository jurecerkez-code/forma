import { describe, expect, it } from 'vitest';
import {
  aktivneZoneMinute,
  nazivTreninga,
  formatTrajanje,
  prazneZone,
  udjeli,
  ukupnoSekundi,
  usporedi,
} from '../src/domain/kardio';

describe('kardio zone', () => {
  it('zbroj sekundi i prazne zone', () => {
    expect(ukupnoSekundi(prazneZone())).toBe(0);
    expect(ukupnoSekundi({ lako: 60, umereno: 120, jako: 30, vrh: 10 })).toBe(220);
    expect(ukupnoSekundi(null)).toBe(0);
  });

  it('aktivne zone minute broje kardio i vrh dvostruko', () => {
    expect(aktivneZoneMinute({ lako: 600, umereno: 600, jako: 300, vrh: 60 })).toBe(10 + 10 + 2);
    expect(aktivneZoneMinute({ umereno: 120 })).toBe(2);
    expect(aktivneZoneMinute(prazneZone())).toBe(0);
  });

  it('udjeli se zbrajaju na jedan', () => {
    const u = udjeli({ lako: 60, umereno: 60, jako: 60, vrh: 0 });
    expect(u.map((x) => x.kljuc)).toEqual(['lako', 'umereno', 'jako', 'vrh']);
    expect(u.reduce((z, x) => z + x.udio, 0)).toBeCloseTo(1, 10);
    expect(u[3].udio).toBe(0);
    expect(udjeli(null).every((x) => x.udio === 0)).toBe(true);
  });

  it('trajanje se pise kratko', () => {
    expect(formatTrajanje(0)).toBe('0 min');
    expect(formatTrajanje(59)).toBe('1 min');
    expect(formatTrajanje(1380)).toBe('23 min');
    expect(formatTrajanje(3600)).toBe('1 h');
    expect(formatTrajanje(3840)).toBe('1 h 04');
  });

  it('usporedba s prosjekom ignorira sum i male razlike', () => {
    expect(usporedi(10, null)).toBeNull();
    expect(usporedi(10, 0)).toBeNull();
    expect(usporedi(101, 100)).toEqual({ deltaPct: 0, smjer: 'isto' });
    expect(usporedi(110, 100)).toEqual({ deltaPct: 10, smjer: 'gore' });
    expect(usporedi(90, 100)).toEqual({ deltaPct: -10, smjer: 'dolje' });
  });
});

describe('naziv treninga', () => {
  it('engleski naziv iz tipa, hrvatski iz Fitbita, Forma ostaje', () => {
    expect(nazivTreninga({ naziv: 'Trčanje', tip: 'RUNNING' }, 'en')).toBe('Running');
    expect(nazivTreninga({ naziv: 'Trčanje', tip: 'OUTDOOR_BIKE' }, 'en')).toBe('Outdoor bike');
    expect(nazivTreninga({ naziv: 'Trčanje', tip: 'RUNNING' }, 'hr')).toBe('Trčanje');
    expect(nazivTreninga({ naziv: 'Push-Up', tip: 'strength', izvor: 'forma' }, 'en')).toBe('Push-Up');
    expect(nazivTreninga({ naziv: null, tip: null }, 'en', 'Workout')).toBe('Workout');
  });
});
