import { describe, expect, it } from 'vitest';
import { cijeli, decimalni, jeLokalnaSlika, ocistiPaket } from '../src/domain/paket';

describe('decimalni', () => {
  it('pretvara zarez u tocku', () => {
    expect(decimalni('72,5')).toBe('72.5');
    expect(decimalni(' 80 ')).toBe('80');
  });

  it('odbacuje ono sto nije broj ili je negativno', () => {
    expect(decimalni('abc')).toBe('');
    expect(decimalni('-3')).toBe('');
    expect(decimalni('')).toBe('');
    expect(decimalni(undefined)).toBe('');
  });
});

describe('cijeli', () => {
  it('ponavljanja su cijeli broj', () => {
    expect(cijeli('8')).toBe('8');
    expect(cijeli('8,0')).toBe('8');
    expect(cijeli('8,7')).toBe('8');
  });
});

describe('ocistiPaket', () => {
  it('check-in salje tocku i samo putanje slika', () => {
    const c = ocistiPaket('checkin', {
      kg: '80,4',
      struk: '84',
      ruka: '',
      noga: '58,5',
      foto: ['u/2026-12-06-0.jpg', 'data:image/jpeg;base64,AAAA', ''],
    });
    expect(c).toEqual({ kg: '80.4', struk: '84', ruka: '', noga: '58.5', foto: ['u/2026-12-06-0.jpg'] });
  });

  it('trening cuva oblik dana i cisti brojeve', () => {
    const l = ocistiPaket('log', {
      'ppl:push': { 'Bench Press': [{ kg: '77,5', reps: '8', gotov: true }, { kg: '', reps: '', gotov: false }] },
    });
    expect(l).toEqual({
      'ppl:push': { 'Bench Press': [{ kg: '77.5', reps: '8', gotov: true }, { kg: '', reps: '', gotov: false }] },
    });
  });

  it('hrana ostaje lista obroka s brojevima', () => {
    expect(ocistiPaket('hrana', [{ ime: 'Zob', kcal: '303', p: '11,2', u: 53, m: 6 }])).toEqual([
      { ime: 'Zob', kcal: 303, p: 11.2, u: 53, m: 6 },
    ]);
    expect(ocistiPaket('hrana', null)).toEqual([]);
  });

  it('prepoznaje lokalnu sliku', () => {
    expect(jeLokalnaSlika('data:image/jpeg;base64,AA')).toBe(true);
    expect(jeLokalnaSlika('abc/1.jpg')).toBe(false);
  });
});
