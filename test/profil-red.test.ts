import { describe, expect, it } from 'vitest';
import { imaPodatkeZaCiljeve, profilIzReda, redIzProfila } from '../src/domain/profile';

describe('profil i red u bazi', () => {
  it('prazan red daje nepotpun profil, pa ide na Dobrodošli', () => {
    const p = profilIzReda(null, 2026);
    expect(imaPodatkeZaCiljeve(p)).toBe(false);
  });

  it('red iz baze postaje profil s godinama', () => {
    const p = profilIzReda(
      { name: 'Jure', sex: 'male', birth_year: 1998, height_cm: 180, weight_kg: '80.5', activity: 'moderate', regime: 'cut', training_days: 4 },
      2026,
    );
    expect(p).toEqual({
      ime: 'Jure',
      sex: 'male',
      godina: 28,
      visinaCm: 180,
      tezinaKg: 80.5,
      aktivnost: 'moderate',
      rezim: 'cut',
      danaTjedno: 4,
    });
    expect(imaPodatkeZaCiljeve(p)).toBe(true);
  });

  it('nepoznata aktivnost i rezim padaju na sigurne vrijednosti', () => {
    const p = profilIzReda({ activity: 'high', regime: 'bulk' }, 2026);
    expect(p.aktivnost).toBe('moderate');
    expect(p.rezim).toBe('maintain');
  });

  it('povratno putovanje daje isti profil', () => {
    const p = profilIzReda({ sex: 'female', birth_year: 1990, height_cm: 168, weight_kg: 61, activity: 'light', regime: 'maintain', training_days: 3 }, 2026);
    const red = redIzProfila(p, 2026);
    expect(red).not.toBeNull();
    expect(profilIzReda(red, 2026)).toEqual(p);
  });

  it('brojevi izvan raspona iz migracije ne prolaze', () => {
    const dobar = profilIzReda({ sex: 'male', birth_year: 1998, height_cm: 180, weight_kg: 80, training_days: 4 }, 2026);
    expect(redIzProfila({ ...dobar, visinaCm: 90 }, 2026)).toBeNull();
    expect(redIzProfila({ ...dobar, tezinaKg: 20 }, 2026)).toBeNull();
    expect(redIzProfila({ ...dobar, danaTjedno: 0 }, 2026)).toBeNull();
    expect(redIzProfila({ ...dobar, godina: 5 }, 2026)).toBeNull();
  });
});
