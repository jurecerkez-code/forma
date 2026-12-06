import { describe, expect, it } from 'vitest';
import { izServera, spoji, zaPrijenos, type Lokalno } from '../src/domain/spajanje';

const prazno = (): Lokalno => ({ checkin: {}, log: {}, hrana: {} });

describe('izServera', () => {
  it('trening: serije po broju, preskoceni set ne ostavlja rupu', () => {
    const l = izServera('log', {
      'ppl:push': { 'Bench Press': [{ set_no: 1, kg: 80, reps: 8 }, { set_no: 3, kg: 77.5, reps: 8 }] },
    });
    expect(l).toEqual({
      'ppl:push': {
        'Bench Press': [
          { kg: '80', reps: '8', gotov: true },
          { kg: '', reps: '', gotov: false },
          { kg: '77.5', reps: '8', gotov: true },
        ],
      },
    });
  });

  it('obrisan dan s racuna je null', () => {
    expect(izServera('checkin', null)).toBeNull();
    expect(izServera('hrana', [])).toBeNull();
    expect(izServera('log', {})).toBeNull();
  });

  it('obrok cuva grame i nutrijente', () => {
    expect(izServera('hrana', [{ ime: 'Jaje', kcal: 86, p: 7.6, u: 0.4, m: 5.7, g: 60, n: { vitamin_d_ug: 1.2 }, izvor: 'ciqual:22000' }])).toEqual([
      { ime: 'Jaje', kcal: 86, p: 7.6, u: 0.4, m: 5.7, g: 60, n: { vitamin_d_ug: 1.2 }, izvor: 'ciqual:22000' },
    ]);
  });
});

describe('spoji', () => {
  const dan = { vrsta: 'hrana' as const, datum: '2026-12-06', ts: '2026-12-06T10:00:00.000Z', sadrzaj: [{ ime: 'Zob', kcal: 303, p: 11, u: 53, m: 6 }] };

  it('novi dan s racuna dolazi na uredjaj', () => {
    const r = spoji(prazno(), {}, new Set(), [dan]);
    expect(r.lokalno.hrana['2026-12-06']).toHaveLength(1);
    expect(r.izmjene.hrana?.['2026-12-06']).toBe(dan.ts);
    expect(r.promijenjeno).toEqual(['hrana']);
  });

  it('lokalno noviji dan ostaje', () => {
    const l = prazno();
    l.hrana['2026-12-06'] = [{ ime: 'Lokalno', kcal: 1, p: 0, u: 0, m: 0 }];
    const r = spoji(l, { hrana: { '2026-12-06': '2026-12-06T11:00:00.000Z' } }, new Set(), [dan]);
    expect((r.lokalno.hrana['2026-12-06'] as { ime: string }[])[0].ime).toBe('Lokalno');
    expect(r.promijenjeno).toEqual([]);
  });

  it('dan koji ceka u redu ostaje lokalni', () => {
    const l = prazno();
    l.hrana['2026-12-06'] = [{ ime: 'Ceka', kcal: 1, p: 0, u: 0, m: 0 }];
    const r = spoji(l, {}, new Set(['hrana:2026-12-06']), [dan]);
    expect((r.lokalno.hrana['2026-12-06'] as { ime: string }[])[0].ime).toBe('Ceka');
  });

  it('obrisan dan na racunu brise se i na uredjaju', () => {
    const l = prazno();
    l.checkin['2026-12-01'] = { kg: '80' };
    const r = spoji(l, { checkin: { '2026-12-01': '2026-12-01T08:00:00.000Z' } }, new Set(), [
      { vrsta: 'checkin', datum: '2026-12-01', ts: '2026-12-02T08:00:00.000Z', sadrzaj: null },
    ]);
    expect(r.lokalno.checkin).toEqual({});
    expect(r.promijenjeno).toEqual(['checkin']);
  });

  it('ne mijenja ulaz', () => {
    const l = prazno();
    spoji(l, {}, new Set(), [dan]);
    expect(l.hrana).toEqual({});
  });
});

describe('zaPrijenos', () => {
  it('salje samo dane kojih nema na racunu i koji nisu prazni', () => {
    const l = prazno();
    l.hrana['2026-12-01'] = [{ ime: 'Zob', kcal: 303, p: 11, u: 53, m: 6 }];
    l.hrana['2026-12-02'] = [];
    l.checkin['2026-12-01'] = { kg: '80' };
    l.log['krivi-kljuc'] = { x: {} };
    expect(zaPrijenos(l, new Set(['checkin:2026-12-01']))).toEqual([{ vrsta: 'hrana', datum: '2026-12-01' }]);
  });
});
