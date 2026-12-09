import { describe, expect, it } from 'vitest';
import { sastaviKardio, sastaviOporavak, sastaviSazetak } from '../lib/api/sazetak';
import { ocistiKardio, type AktivnostRed, type KardioRed, type Podaci } from '../lib/api/podaci';

/** Tri dana stvarnih Fitbit brojeva i dvije sesije iz uredaja. */
function dan(o: Partial<AktivnostRed> & { datum: string }): AktivnostRed {
  return {
    koraci: null,
    aktivne_kcal: null,
    dist_m: null,
    ukupno_kcal: null,
    tezina_kg: null,
    san_min: null,
    san_duboki_min: null,
    san_rem_min: null,
    san_budan_min: null,
    puls_odmor: null,
    hrv_ms: null,
    azm_min: null,
    zona_sagor_min: null,
    zona_kardio_min: null,
    zona_vrh_min: null,
    spo2_pct: null,
    disanje_bpm: null,
    ...o,
  };
}

function sesija(o: Partial<KardioRed> & { pocetak: string; kraj: string }): KardioRed {
  return {
    tip: null,
    naziv: null,
    trajanje_min: null,
    kcal: null,
    dist_m: null,
    koraci: null,
    puls_prosj: null,
    min_lako: null,
    min_umjereno: null,
    min_jako: null,
    min_vrh: null,
    ...o,
  };
}

const aktivnost: AktivnostRed[] = [
  dan({
    datum: '2026-11-27',
    koraci: 8432,
    aktivne_kcal: 412,
    dist_m: 6120,
    ukupno_kcal: 2410,
    tezina_kg: 82.4,
    san_min: 452,
    san_duboki_min: 88,
    san_rem_min: 76,
    san_budan_min: 38,
    puls_odmor: 54,
    hrv_ms: 48,
    azm_min: 32,
    zona_sagor_min: 24,
    zona_kardio_min: 12,
    zona_vrh_min: 4,
    spo2_pct: 96.4,
    disanje_bpm: 14.2,
  }),
  dan({
    datum: '2026-11-28',
    koraci: 11204,
    aktivne_kcal: 618,
    dist_m: 8340,
    ukupno_kcal: 2680,
    tezina_kg: 82.1,
    san_min: 486,
    san_duboki_min: 96,
    san_rem_min: 84,
    san_budan_min: 24,
    puls_odmor: 52,
    hrv_ms: 55,
    azm_min: 44,
    zona_sagor_min: 18,
    zona_kardio_min: 20,
    zona_vrh_min: 6,
    spo2_pct: 96.9,
    disanje_bpm: 13.8,
  }),
  dan({
    datum: '2026-11-29',
    koraci: 5310,
    aktivne_kcal: 238,
    dist_m: 3920,
    ukupno_kcal: 2210,
    tezina_kg: 82.3,
    san_min: 398,
    san_duboki_min: 70,
    san_rem_min: 62,
    san_budan_min: 52,
    puls_odmor: 57,
    hrv_ms: 41,
    azm_min: 16,
    zona_sagor_min: 22,
    zona_kardio_min: 8,
    zona_vrh_min: 0,
    spo2_pct: 95.8,
    disanje_bpm: 14.9,
  }),
];

const kardio: KardioRed[] = [
  sesija({
    pocetak: '2026-11-27T18:05:00+00:00',
    kraj: '2026-11-27T18:50:00+00:00',
    tip: 'trčanje',
    naziv: 'Večernje trčanje',
    trajanje_min: 45,
    kcal: 486,
    dist_m: 7200,
    koraci: 7100,
    puls_prosj: 148,
    min_lako: 6.5,
    min_umjereno: 24,
    min_jako: 12.5,
    min_vrh: 2,
  }),
  sesija({
    pocetak: '2026-11-28T09:00:00+00:00',
    kraj: '2026-11-28T10:30:00+00:00',
    tip: 'bicikl',
    naziv: 'Bicikl do Jaruna',
    trajanje_min: 90,
    kcal: 720,
    dist_m: 28100,
    koraci: 0,
    puls_prosj: 132,
    min_lako: 12,
    min_umjereno: 58,
    min_jako: 18,
    min_vrh: 2,
  }),
];

const podaci = (): Podaci => ({
  od: '2026-11-27',
  do: '2026-11-29',
  profil: {
    ime: 'Jure',
    spol: 'male',
    godina_rodenja: 1996,
    visina_cm: 183,
    tezina_kg: 82.3,
    aktivnost: 'moderate',
    rezim: 'maintain',
    treninga_tjedno: 4,
  },
  checkins: [
    { datum: '2026-11-27', tezina_kg: 82.4, struk_cm: null, ruka_cm: null, noga_cm: null },
    { datum: '2026-11-29', tezina_kg: 82.3, struk_cm: null, ruka_cm: null, noga_cm: null },
  ],
  obroci: [
    { datum: '2026-11-27', ime: 'Zobena kaša', kcal: 420, protein_g: 18, ugljik_g: 62, masti_g: 9 },
    { datum: '2026-11-27', ime: 'Piletina i riža', kcal: 780, protein_g: 52, ugljik_g: 88, masti_g: 18 },
    { datum: '2026-11-28', ime: 'Omlet', kcal: 510, protein_g: 31, ugljik_g: 12, masti_g: 36 },
  ],
  treninzi: [
    {
      datum: '2026-11-28',
      program: 'Push',
      dan: 'A',
      volumen_kg: 4200,
      serija: 2,
      setovi: [
        { vjezba: 'Bench press', serija: 1, kg: 80, ponavljanja: 8 },
        { vjezba: 'Bench press', serija: 2, kg: 80, ponavljanja: 7 },
      ],
    },
  ],
  aktivnost,
  kardio,
});

describe('sazetak: oporavak', () => {
  it('racuna prosjeke sna, HRV-a, pulsa i SpO2 iz stvarnih dana', () => {
    const o = sastaviOporavak(aktivnost);
    expect(o.dana_s_podacima).toBe(3);
    expect(o.prosjek_san_min).toBe(445); // (452 + 486 + 398) / 3
    expect(o.prosjek_duboki_min).toBe(85); // (88 + 96 + 70) / 3
    expect(o.prosjek_rem_min).toBe(74); // (76 + 84 + 62) / 3
    expect(o.efikasnost_san_pct).toBe(92.1); // 1336 / (1336 + 114)
    expect(o.prosjek_hrv_ms).toBe(48);
    expect(o.osnova_hrv_ms).toBe(51.5); // medijan prve polovice [48, 55]
    expect(o.prosjek_puls_odmor).toBe(54);
    expect(o.prosjek_spo2_pct).toBe(96.4);
    expect(o.prosjek_disanje_bpm).toBe(14.3);
  });

  it('spremnost je u granicama 0-100 i odrazava dobar tjedan', () => {
    const o = sastaviOporavak(aktivnost);
    expect(o.spremnost).not.toBeNull();
    expect(o.spremnost as number).toBeGreaterThanOrEqual(0);
    expect(o.spremnost as number).toBeLessThanOrEqual(100);
    expect(o.spremnost).toBe(63);
  });

  it('kratak san i nizak HRV obaraju spremnost, ali ne ispod nule', () => {
    // Prva polovica razdoblja je osnova: dobar tjedan, pa tri lose noci.
    const los = [
      dan({ datum: '2026-11-24', san_min: 480, san_budan_min: 30, hrv_ms: 55, puls_odmor: 52 }),
      dan({ datum: '2026-11-25', san_min: 470, san_budan_min: 35, hrv_ms: 56, puls_odmor: 51 }),
      dan({ datum: '2026-11-26', san_min: 490, san_budan_min: 25, hrv_ms: 54, puls_odmor: 53 }),
      dan({ datum: '2026-11-27', san_min: 240, san_budan_min: 120, hrv_ms: 25, puls_odmor: 66 }),
      dan({ datum: '2026-11-28', san_min: 210, san_budan_min: 150, hrv_ms: 24, puls_odmor: 67 }),
      dan({ datum: '2026-11-29', san_min: 200, san_budan_min: 140, hrv_ms: 26, puls_odmor: 66 }),
    ];
    const o = sastaviOporavak(los);
    expect(o.osnova_hrv_ms).toBe(55); // medijan prve tri noci
    expect(o.spremnost).not.toBeNull();
    expect(o.spremnost as number).toBeGreaterThanOrEqual(0);
    expect(o.spremnost as number).toBeLessThan(50);
  });

  it('bez podataka s uredaja sve je null, ne nula', () => {
    const o = sastaviOporavak([]);
    expect(o.dana_s_podacima).toBe(0);
    expect(o.prosjek_san_min).toBeNull();
    expect(o.prosjek_duboki_min).toBeNull();
    expect(o.prosjek_rem_min).toBeNull();
    expect(o.efikasnost_san_pct).toBeNull();
    expect(o.prosjek_hrv_ms).toBeNull();
    expect(o.osnova_hrv_ms).toBeNull();
    expect(o.prosjek_puls_odmor).toBeNull();
    expect(o.prosjek_spo2_pct).toBeNull();
    expect(o.prosjek_disanje_bpm).toBeNull();
    expect(o.spremnost).toBeNull();
  });

  it('dan samo s koracima ne ulazi u oporavak', () => {
    const o = sastaviOporavak([dan({ datum: '2026-11-27', koraci: 8000, aktivne_kcal: 300 })]);
    expect(o.dana_s_podacima).toBe(0);
    expect(o.spremnost).toBeNull();
  });
});

describe('sazetak: kardio', () => {
  it('zbraja minute po zonama i kalorije iz sesija', () => {
    const k = sastaviKardio(kardio, aktivnost);
    expect(k.broj).toBe(2);
    expect(k.ukupno_min).toBe(135);
    expect(k.ukupno_kcal).toBe(1206);
    expect(k.min_po_zonama).toEqual({ lako: 18.5, umjereno: 82, jako: 30.5, vrh: 4 });
  });

  it('grupira po tipu s prosjekom trajanja i pulsa', () => {
    const k = sastaviKardio(kardio, aktivnost);
    expect(k.po_tipu).toHaveLength(2);
    expect(k.po_tipu.every((t) => t.broj === 1)).toBe(true);

    const trcanje = k.po_tipu.find((t) => t.tip === 'trčanje');
    expect(trcanje).toEqual({ tip: 'trčanje', broj: 1, prosjek_min: 45, prosjek_puls: 148 });

    const bicikl = k.po_tipu.find((t) => t.tip === 'bicikl');
    expect(bicikl).toEqual({ tip: 'bicikl', broj: 1, prosjek_min: 90, prosjek_puls: 132 });
  });

  it('najduzi i zadnji dolaze iz stvarnih sesija, s datumom pocetka', () => {
    const k = sastaviKardio(kardio, aktivnost);
    expect(k.najduzi).toEqual({
      tip: 'bicikl',
      naziv: 'Bicikl do Jaruna',
      min: 90,
      kcal: 720,
      datum: '2026-11-28',
    });
    expect(k.zadnji).toEqual({
      datum: '2026-11-28',
      tip: 'bicikl',
      naziv: 'Bicikl do Jaruna',
      min: 90,
      kcal: 720,
    });
  });

  it('azm_min_prosjek je prosjek samo dana koji ga imaju', () => {
    const k = sastaviKardio(kardio, aktivnost);
    expect(k.azm_min_prosjek).toBe(31); // (32 + 44 + 16) / 3
    expect(sastaviKardio([], []).azm_min_prosjek).toBeNull();
  });

  it('prazan kardio vraca nule i nullove, ne puca', () => {
    const k = sastaviKardio([], []);
    expect(k.broj).toBe(0);
    expect(k.ukupno_min).toBe(0);
    expect(k.ukupno_kcal).toBe(0);
    expect(k.min_po_zonama).toEqual({ lako: 0, umjereno: 0, jako: 0, vrh: 0 });
    expect(k.po_tipu).toEqual([]);
    expect(k.najduzi).toBeNull();
    expect(k.zadnji).toBeNull();
  });
});

describe('sazetak: sastaviSazetak', () => {
  it('novi blokovi su u izlazu uz postojece', () => {
    const s = sastaviSazetak(podaci());
    expect(s.oporavak.prosjek_san_min).toBe(445);
    expect(s.oporavak.spremnost).toBe(63);
    expect(s.kardio.broj).toBe(2);
    expect(s.kardio.ukupno_min).toBe(135);
    expect(s.aktivnost?.prosjek_koraka).toBe(8315);
    expect(s.treninzi.broj).toBe(1);
    expect(s.razdoblje.dana).toBe(3);
  });

  it('radi i kad RPC ne posalje aktivnost ni kardio', () => {
    const sirovo = {
      od: '2026-11-27',
      do: '2026-11-29',
      profil: null,
      checkins: [],
      obroci: [],
      treninzi: [],
    } as unknown as Podaci;

    const s = sastaviSazetak(sirovo);
    expect(s.oporavak.dana_s_podacima).toBe(0);
    expect(s.oporavak.spremnost).toBeNull();
    expect(s.kardio.broj).toBe(0);
    expect(s.kardio.najduzi).toBeNull();
    expect(s.aktivnost).toBeNull();
  });
});

describe('sazetak: odmak od cilja', () => {
  it('svaki dan mjeri prema svom cilju: dan s treningom prema treningu, ostali prema odmoru', () => {
    const s = sastaviSazetak(podaci());
    const c = s.ciljevi!;
    // 27.11. bez treninga (1200 kcal, 70 g), 28.11. s treningom (510 kcal, 31 g)
    expect(s.prehrana.dana_treninga).toBe(1);
    expect(s.prehrana.odmak_kcal_od_cilja).toBe(Math.round((1200 - c.odmor.kcal + (510 - c.trening.kcal)) / 2));
    expect(s.prehrana.odmak_protein_g_od_cilja).toBe(Math.round((70 - c.odmor.proteinG + (31 - c.trening.proteinG)) / 2));
  });

  it('trening bez ijedne serije ne cini dan treninga', () => {
    const p = podaci();
    p.treninzi = p.treninzi.map((t) => ({ ...t, serija: 0, setovi: [] }));
    const s = sastaviSazetak(p);
    const c = s.ciljevi!;
    expect(s.prehrana.dana_treninga).toBe(0);
    expect(s.prehrana.odmak_kcal_od_cilja).toBe(Math.round((1200 - c.odmor.kcal + (510 - c.odmor.kcal)) / 2));
  });
});

describe('podaci: ocistiKardio', () => {
  it('mice vjezbe koje Forma upise na vremensku crtu, a Fitbitov trening snage ostavlja', () => {
    const k = ocistiKardio([
      { pocetak: '2026-12-08T22:34:12Z', kraj: '2026-12-08T22:43:07Z', tip: 'strength', naziv: 'Barbell Row', trajanje_min: 8.9 },
      { pocetak: '2026-12-08T22:11:31Z', kraj: '2026-12-08T22:52:01Z', tip: 'STRENGTH_TRAINING', naziv: 'Trening snage', trajanje_min: 40.5, min_umereno: 12 },
    ]);
    expect(k).toHaveLength(1);
    expect(k[0].tip).toBe('STRENGTH_TRAINING');
  });

  it('preimenuje min_umereno iz baze u min_umjereno', () => {
    const [k] = ocistiKardio([{ pocetak: '2026-12-08T10:00:00Z', kraj: '2026-12-08T10:30:00Z', tip: 'WALKING', min_umereno: 15 }]);
    expect(k.min_umjereno).toBe(15);
    expect('min_umereno' in k).toBe(false);
  });

  it('podnosi prazan ili nevaljan ulaz', () => {
    expect(ocistiKardio(null)).toEqual([]);
    expect(ocistiKardio(undefined)).toEqual([]);
  });
});
