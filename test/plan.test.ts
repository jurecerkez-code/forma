import { describe, expect, it } from 'vitest';
import { odmorSekundi, prijedlog, sljedeciDan, zatvoriZaboravljene } from '../src/domain/plan';

const set = (kg: string, reps: string, gotov = true) => ({ kg, reps, gotov });
const DANI = ['push', 'pull', 'legs'];

describe('sljedeciDan', () => {
  it('bez povijesti prvi dan', () => {
    expect(sljedeciDan({}, 'ppl', DANI, '2026-12-07')).toBe('push');
  });

  it('dan nakon zadnjeg odradjenog, ukrug', () => {
    const log = {
      '2026-12-03': { 'ppl:push': { Bench: [set('60', '8')] } },
      '2026-12-05': { 'ppl:pull': { Row: [set('50', '10')] } },
    };
    expect(sljedeciDan(log, 'ppl', DANI, '2026-12-07')).toBe('legs');
    const log2 = { '2026-12-05': { 'ppl:legs': { Squat: [set('80', '5')] } } };
    expect(sljedeciDan(log2, 'ppl', DANI, '2026-12-07')).toBe('push');
  });

  it('danas zapocet trening ostaje danasnji dan', () => {
    const log = {
      '2026-12-05': { 'ppl:push': { Bench: [set('60', '8')] } },
      '2026-12-07': { 'ppl:pull': { Row: [set('50', '10')] } },
    };
    expect(sljedeciDan(log, 'ppl', DANI, '2026-12-07')).toBe('pull');
  });

  it('neodradjeni setovi i drugi programi se ne broje', () => {
    const log = {
      '2026-12-04': { 'ppl:push': { Bench: [set('60', '8')] } },
      '2026-12-05': { 'ppl:pull': { Row: [set('', '', false)] }, 'fb:a': { Squat: [set('80', '5')] } },
    };
    expect(sljedeciDan(log, 'ppl', DANI, '2026-12-07')).toBe('pull');
  });

  it('dan kojeg vise nema u programu se preskace', () => {
    const log = { '2026-12-05': { 'ppl:stari': { X: [set('10', '10')] } } };
    expect(sljedeciDan(log, 'ppl', DANI, '2026-12-07')).toBe('push');
  });
});

describe('prijedlog', () => {
  const plan = { repsMin: 8, repsMax: 10, incrementKg: 2.5 };

  it('svi setovi na vrhu raspona: dodaj tezinu, vrati na dno', () => {
    expect(prijedlog([set('60', '10'), set('60', '10'), set('60', '10')], plan)).toMatchObject({
      kg: 62.5,
      reps: 8,
      akcija: 'add_weight',
    });
  });

  it('ispod vrha: ista tezina, puni raspon', () => {
    expect(prijedlog([set('60', '10'), set('60', '9'), set('60', '8')], plan)).toMatchObject({ kg: 60, reps: 10, akcija: 'add_reps' });
  });

  it('decimalni zarez iz unosa', () => {
    expect(prijedlog([set('62,5', '10'), set('62,5', '10')], plan)?.kg).toBe(65);
  });

  it('bez zadnjeg treninga nema prijedloga', () => {
    expect(prijedlog(null, plan)).toBeNull();
    expect(prijedlog([set('', '')], plan)).toBeNull();
  });

  it('razlog s decimalnim zarezom', () => {
    expect(prijedlog([set('60', '10'), set('60', '10')], plan)?.razlog).toBe('Sve serije na 10, dodaj 2,5 kg');
  });
});

describe('odmorSekundi', () => {
  it('teze serije, dulji odmor', () => {
    expect(odmorSekundi(5)).toBe(180);
    expect(odmorSekundi(10)).toBe(120);
    expect(odmorSekundi(15)).toBe(90);
  });
});

describe('zatvoriZaboravljene', () => {
  const sada = new Date('2026-12-07T18:00:00Z');

  it('aktivan trening se ne dira', () => {
    const sva = { '2026-12-07': { 'ppl:push': { od: '2026-12-07T17:00:00Z', do: null, akt: '2026-12-07T17:50:00Z' } } };
    expect(zatvoriZaboravljene(sva, sada, '2026-12-07')).toBeNull();
  });

  it('90 minuta bez aktivnosti: kraj je zadnja aktivnost', () => {
    const sva = {
      '2026-12-07': {
        'ppl:push': {
          od: '2026-12-07T15:00:00Z',
          do: null,
          akt: '2026-12-07T16:10:00Z',
          vjezbe: { Bench: { od: '2026-12-07T15:00:00Z', do: null } },
        },
      },
    };
    const z = zatvoriZaboravljene(sva, sada, '2026-12-07')!;
    expect(z['2026-12-07']['ppl:push'].do).toBe('2026-12-07T16:10:00Z');
    expect(z['2026-12-07']['ppl:push'].vjezbe?.Bench.do).toBe('2026-12-07T16:10:00Z');
  });

  it('trening s prethodnog dana se zatvara odmah', () => {
    const sva = { '2026-12-06': { 'ppl:legs': { od: '2026-12-06T20:00:00Z', do: null } } };
    const z = zatvoriZaboravljene(sva, new Date('2026-12-07T00:30:00Z'), '2026-12-07')!;
    expect(z['2026-12-06']['ppl:legs'].do).toBe('2026-12-06T20:00:00Z');
  });

  it('zavrseni treninzi ostaju kakvi jesu', () => {
    const sva = { '2026-12-06': { 'ppl:legs': { od: '2026-12-06T20:00:00Z', do: '2026-12-06T21:00:00Z' } } };
    expect(zatvoriZaboravljene(sva, sada, '2026-12-07')).toBeNull();
  });
});
