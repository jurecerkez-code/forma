import { describe, expect, it } from 'vitest';
import { minuteIzmedju, minuteVjezbi, noviRekordi, obujamKljuca, obujamSetova, rekordPrije, stoNedostaje } from '../src/domain/sesija';
import type { LogSesije } from '../src/domain/sesija';

const serija = (kg: string, reps: string, gotov = true) => ({ kg, reps, gotov });

describe('obujam', () => {
  it('broji samo gotove serije i decimalni zarez', () => {
    const o = obujamSetova([serija('40', '10'), serija('42,5', '8'), serija('60', '5', false)]);
    expect(o.kg).toBe(740);
    expect(o.serija).toBe(2);
    expect(o.ponavljanja).toBe(18);
  });

  it('zbraja sve vjezbe u danu i kljucu', () => {
    const log: LogSesije = {
      '2026-12-06': { 'ppl:push': { 'Bench Press': [serija('60', '5')], Dip: [serija('', '12')] } },
    };
    const o = obujamKljuca(log, '2026-12-06', 'ppl:push');
    expect(o.kg).toBe(300);
    expect(o.serija).toBe(2);
  });

  it('prazan dan vraca nulu', () => {
    expect(obujamKljuca({}, '2026-12-06', 'ppl:push')).toEqual({ kg: 0, serija: 0, ponavljanja: 0 });
  });
});

describe('set bez brojki', () => {
  it('vježba s utegom traži kilažu i ponavljanja', () => {
    expect(stoNedostaje({ kg: '', reps: '' }, true)).toEqual(['kg', 'reps']);
    expect(stoNedostaje({ kg: '62,5', reps: '' }, true)).toEqual(['reps']);
    expect(stoNedostaje({ kg: ' ', reps: '8' }, true)).toEqual(['kg']);
    expect(stoNedostaje({ kg: '62,5', reps: '8' }, true)).toEqual([]);
  });

  it('upisana nula kilograma je odgovor, nula ponavljanja nije', () => {
    expect(stoNedostaje({ kg: '0', reps: '12' }, true)).toEqual([]);
    expect(stoNedostaje({ kg: '60', reps: '0' }, true)).toEqual(['reps']);
  });

  it('vježba bez utega traži samo ponavljanja', () => {
    expect(stoNedostaje({ kg: '', reps: '12' }, false)).toEqual([]);
    expect(stoNedostaje({ kg: '', reps: '' }, false)).toEqual(['reps']);
  });
});

describe('rekordi', () => {
  const log: LogSesije = {
    '2026-11-20': { 'ppl:push': { 'Bench Press': [serija('70', '5')] } },
    '2026-11-27': { 'ppl:push': { 'Bench Press': [serija('75', '5')] } },
    '2026-12-06': { 'ppl:push': { 'Bench Press': [serija('80', '5')], Dip: [serija('', '15')] } },
  };

  it('gleda samo dane prije odabranog', () => {
    const r = rekordPrije(log, 'Bench Press', '2026-12-06');
    expect(r?.kg).toBe(75);
    expect(r?.datum).toBe('2026-11-27');
  });

  it('prijavljuje samo stvarno oboren rekord', () => {
    const r = noviRekordi(log, '2026-12-06', 'ppl:push');
    expect(r).toHaveLength(1);
    expect(r[0].vjezba).toBe('Bench Press');
    expect(r[0].danas.kg).toBe(80);
    expect(r[0].prije?.kg).toBe(75);
    expect(r[0].prije?.datum).toBe('2026-11-27');
  });

  it('ne prijavljuje nista kad je isti teret kao prosli put', () => {
    const isti: LogSesije = {
      '2026-11-27': { 'ppl:push': { 'Bench Press': [serija('75', '5')] } },
      '2026-12-06': { 'ppl:push': { 'Bench Press': [serija('75', '5')] } },
    };
    expect(noviRekordi(isti, '2026-12-06', 'ppl:push')).toEqual([]);
  });

  it('prvi zapis u vjezbi je rekord bez starog broja', () => {
    const r = noviRekordi(log, '2026-12-06', 'ppl:push');
    expect(r.every((x) => x.prije === null || x.prije.e1rm > 0)).toBe(true);
  });
});

describe('trajanje', () => {
  it('zaokruzuje minute', () => {
    expect(minuteIzmedju('2026-12-06T18:00:00.000Z', '2026-12-06T18:05:20.000Z')).toBe(5);
    expect(minuteIzmedju('2026-12-06T18:00:00.000Z', '2026-12-06T18:00:20.000Z')).toBe(0);
  });

  it('bez kraja mjeri do sada', () => {
    const sada = new Date('2026-12-06T18:07:00.000Z').getTime();
    expect(minuteIzmedju('2026-12-06T18:00:00.000Z', null, sada)).toBe(7);
  });

  it('vremena po vjezbi idu redom kako su radene', () => {
    const v = {
      od: '2026-12-06T18:00:00.000Z',
      do: '2026-12-06T18:40:00.000Z',
      vjezbe: {
        Dip: { od: '2026-12-06T18:20:00.000Z', do: '2026-12-06T18:26:00.000Z' },
        'Bench Press': { od: '2026-12-06T18:00:00.000Z', do: '2026-12-06T18:20:00.000Z' },
      },
    };
    expect(minuteVjezbi(v).map((x) => [x.ime, x.minuta])).toEqual([
      ['Bench Press', 20],
      ['Dip', 6],
    ]);
  });
});
