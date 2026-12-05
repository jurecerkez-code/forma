import { describe, expect, it } from 'vitest';
import { imaPodatkeZaCiljeve } from '../src/domain/profile';

const osnovni = { godina: 28, visinaCm: 180, tezinaKg: 80, danaTjedno: 4 };

describe('imaPodatkeZaCiljeve', () => {
  it('prihvaća popunjen profil', () => {
    expect(imaPodatkeZaCiljeve(osnovni)).toBe(true);
  });

  it('odbija prazno polje jer se broj izbriše u nulu', () => {
    expect(imaPodatkeZaCiljeve({ ...osnovni, tezinaKg: 0 })).toBe(false);
    expect(imaPodatkeZaCiljeve({ ...osnovni, godina: 0 })).toBe(false);
    expect(imaPodatkeZaCiljeve({ ...osnovni, visinaCm: 0 })).toBe(false);
    expect(imaPodatkeZaCiljeve({ ...osnovni, danaTjedno: 0 })).toBe(false);
  });

  it('odbija NaN koji dolazi iz praznog inputa', () => {
    expect(imaPodatkeZaCiljeve({ ...osnovni, tezinaKg: Number('') })).toBe(false);
  });
});
