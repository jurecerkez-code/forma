import { describe, expect, it } from 'vitest';
import { mjesecZaIzvjestaj } from '../src/domain/dates';
import type { UnosDana } from '../src/domain/izvjestaj';
import { napredakVjezbi, ocijeniRazdoblje } from '../src/domain/napredak';
import type { LogSesije } from '../src/domain/sesija';

const OD = '2026-12-01';
const DO = '2026-12-31';
const plan = () => ({ repsMax: 12, incrementKg: 2.5 });

/** Jedna vjezba kroz vise treninga: [datum, kg, ponavljanja po setu]. */
const log = (ime: string, treninzi: [string, string, number[]][]): LogSesije =>
  Object.fromEntries(
    treninzi.map(([d, kg, reps]) => [d, { 'jurin:jurin_lower': { [ime]: reps.map((r) => ({ kg, reps: String(r), gotov: true })) } }]),
  );

describe('napredak po vjezbi', () => {
  it('dvostruka progresija raste i kad ponavljanja padnu nakon dizanja kilaze', () => {
    const [v] = napredakVjezbi(
      log('Leg Press', [
        ['2026-12-02', '100', [8, 8]],
        ['2026-12-09', '100', [10, 10]],
        ['2026-12-16', '100', [12, 12]],
        ['2026-12-23', '102,5', [8, 8]],
      ]),
      OD,
      DO,
      plan,
    );
    expect(v).toMatchObject({ treninga: 4, serija: 8, najteze: 102.5, stanje: 'raste', digniKilazu: false });
    expect(v.pocetak).toEqual({ kg: 100, reps: 10 });
    expect(v.sada).toEqual({ kg: 100, reps: 12 });
    // 100 * (1 + 12/30) prema 100 * (1 + 10/30) = +5 posto
    expect(v.promjenaPct).toBe(5);
    // 2*(800 + 1000 + 1200 + 820)
    expect(v.obujamKg).toBe(7640);
  });

  it('ista kilaza na vrhu raspona dva puta zaredom trazi vecu kilazu', () => {
    const l = log('Leg Curl', [
      ['2026-12-02', '40', [12, 12]],
      ['2026-12-09', '40', [12, 12]],
      ['2026-12-16', '40', [12, 12]],
    ]);
    const [v] = napredakVjezbi(l, OD, DO, plan);
    expect(v).toMatchObject({ stanje: 'stoji', promjenaPct: 0, digniKilazu: true });
    // Bez plana se ne zna gdje je vrh raspona.
    expect(napredakVjezbi(l, OD, DO)[0].digniKilazu).toBe(false);
  });

  it('dva treninga s padom su prerano za sud, tri nisu', () => {
    const dva: [string, string, number[]][] = [
      ['2026-12-02', '60', [10]],
      ['2026-12-09', '60', [7]],
    ];
    expect(napredakVjezbi(log('Romanian Deadlift', dva), OD, DO, plan)[0].stanje).toBe('rano');
    expect(napredakVjezbi(log('Romanian Deadlift', [...dva, ['2026-12-16', '60', [7]]]), OD, DO, plan)[0].stanje).toBe('pada');
  });

  it('tjedan se usporedjuje sa zadnjim treningom prije njega', () => {
    const l = log('Leg Press', [
      ['2026-12-02', '100', [8]],
      ['2026-12-09', '105', [8]],
    ]);
    const [v] = napredakVjezbi(l, '2026-12-07', '2026-12-13', plan);
    expect(v).toMatchObject({ treninga: 1, serija: 1, stanje: 'raste', promjenaPct: 5 });
    expect(napredakVjezbi(l, OD, '2026-12-05', plan)[0]).toMatchObject({ pocetak: null, stanje: 'rano', promjenaPct: null });
  });

  it('bez utega se mjere ponavljanja, a neoznacene serije se ne broje', () => {
    const l = log('Push-Up', [
      ['2026-12-02', '', [10]],
      ['2026-12-09', '', [12]],
      ['2026-12-16', '', [15]],
    ]);
    l['2026-12-23'] = { 'jurin:jurin_lower': { 'Push-Up': [{ kg: '', reps: '40', gotov: false }] } };
    expect(napredakVjezbi(l, OD, DO, plan)[0]).toMatchObject({ treninga: 3, najteze: 0, obujamKg: 0, sada: { kg: 0, reps: 15 }, stanje: 'raste' });
  });
});

const ciljevi = { kcalTrening: 2300, kcalOdmor: 2300, proteinTrening: 160, proteinOdmor: 160, danaTreninga: 4 };
const prazan = { ugljik_g: null, masti_g: null, volumen_kg: null, koraci: null, san_budan_min: null, azm_min: null, kardio_broj: 0, kardio_min: 0, kardio_km: 0 };

/** Cijeli prosinac: hrana, san i tezina svaki dan, trening svaki drugi. */
const mjesec = (p: { kcal?: number | null; protein?: number; san?: number | null; serija?: (i: number) => number | null; kg?: (i: number) => number | null }): UnosDana[] =>
  Array.from({ length: 31 }, (_, i) => ({
    ...prazan,
    datum: `2026-12-${String(i + 1).padStart(2, '0')}`,
    kcal: p.kcal === undefined ? 2300 : p.kcal,
    protein_g: p.kcal === null ? null : (p.protein ?? 165),
    san_min: p.san === undefined ? 460 : p.san,
    serija: p.serija ? p.serija(i) : i % 2 ? 17 : null,
    tezina_kg: p.kg ? p.kg(i) : 73,
  }));

const ocijeni = (dani: UnosDana[], dopuna: Partial<Parameters<typeof ocijeniRazdoblje>[0]> = {}) =>
  ocijeniRazdoblje({ vjezbe: [], dani, od: OD, do: DO, danas: '2027-01-02', ciljevi, rezim: 'maintain', ...dopuna });

describe('sto ispraviti', () => {
  it('kad je sve u redu nema ni kocnica ni praznina', () => {
    expect(ocijeni(mjesec({}))).toEqual({ ispravi: [], fali: [] });
  });

  it('premalo hrane, proteina i sna, s brojevima', () => {
    const { ispravi, fali } = ocijeni(mjesec({ kcal: 1900, protein: 120, san: 380 }));
    expect(fali).toEqual([]);
    expect(ispravi.map((k) => k.kljuc)).toEqual(['hrana', 'san']);
    expect(ispravi[0].tekst).toBe(
      'Prosjek je 1.900 kcal, a cilj 2.300. Dodaj oko 400 kcal dnevno. Proteina je prosječno 120 g, a cilj 160 g. Ispod cilja 31 od 31 dana.',
    );
    expect(ispravi[1].tekst).toBe('Prosjek je 6 h 20 min, a ispod 7 h je bilo 31 od 31 noći. Ciljaj bar 7 h.');
  });

  it('bez zapisa hrane i sna ne nagadja nego kaze sto fali', () => {
    const { ispravi, fali } = ocijeni(mjesec({ kcal: null, san: null, kg: () => null }));
    expect(ispravi).toEqual([]);
    expect(fali).toHaveLength(3);
    // Prvi zapis uopce je trening 2.12., pa je pred njim 30 dana.
    expect(fali[0]).toBe('Hrana je upisana 0 od 30 dana, pa se ne može reći jedeš li dovoljno.');
  });

  it('plan se broji od prvog zapisa do danas, ne cijeli mjesec', () => {
    // Prvi zapis 8.12., danas 21.12.: 14 dana, 8 planiranih.
    const dani = mjesec({}).filter((d) => d.datum >= '2026-12-08' && d.datum <= '2026-12-21');
    expect(ocijeni(dani, { danas: '2026-12-21' }).ispravi).toEqual([]);
    const rijetko = dani.map((d, i) => ({ ...d, serija: i % 7 === 0 ? 17 : null }));
    expect(ocijeni(rijetko, { danas: '2026-12-21' }).ispravi[0].tekst).toContain('2 od 8 planiranih');
  });

  it('danasnji dan koji tek traje ne cini manjak', () => {
    const dani = mjesec({}).slice(0, 4).map((d, i) => (i === 3 ? { ...d, kcal: 200, protein_g: 10 } : d));
    expect(ocijeni(dani, { danas: '2026-12-04' }).ispravi).toEqual([]);
  });

  it('tezina i rezim: rast bez kilograma i manjak u kojem kilaze stoje', () => {
    expect(ocijeni(mjesec({}), { rezim: 'gain_muscle' }).ispravi[0]).toMatchObject({ kljuc: 'tezina', naslov: 'Težina ne raste' });
    // 73 kg, pa 0,15 kg manje svaki dan: 1,05 kg tjedno je preko 1 posto.
    expect(ocijeni(mjesec({ kg: (i) => 73 - i * 0.15 }), { rezim: 'cut' }).ispravi[0].tekst).toContain('-1,05 kg po tjednu');

    const stoje = ['A', 'B', 'C'].flatMap((ime) =>
      napredakVjezbi(log(ime, [['2026-12-02', '40', [8]], ['2026-12-09', '40', [8]], ['2026-12-16', '40', [8]]]), OD, DO, plan),
    );
    expect(ocijeni(mjesec({}), { rezim: 'cut', vjezbe: stoje }).ispravi[0].tekst).toContain('3 od 3 vježbi ne raste');
    expect(ocijeni(mjesec({}), { vjezbe: stoje }).ispravi).toEqual([]);
  });

  it('najvise tri stavke, po vaznosti, i na engleskom bez hrvatskog', () => {
    const vjezbe = napredakVjezbi(log('Leg Curl', [['2026-12-02', '40', [12]], ['2026-12-09', '40', [12]]]), OD, DO, plan);
    const lose = mjesec({ kcal: 1800, protein: 100, san: 350, serija: (i) => (i % 7 ? null : 17) });
    expect(ocijeni(lose, { vjezbe }).ispravi.map((k) => k.kljuc)).toEqual(['treninzi', 'hrana', 'san']);
    const en = ocijeni(lose, { vjezbe, jezik: 'en' }).ispravi.map((k) => `${k.naslov} ${k.tekst}`).join(' ');
    expect(en).not.toMatch(/[čćšžđ]|prosjek/i);
    expect(en).toContain('1,800 kcal');
  });
});

describe('mjesecni izvjestaj na Danas', () => {
  it('zadnji dan nudi ovaj mjesec, prvih pet dana prosli', () => {
    expect(mjesecZaIzvjestaj('2026-12-31')).toEqual({ mjesec: 'ovaj', od: '2026-12-01', do: '2026-12-31' });
    expect(mjesecZaIzvjestaj('2027-01-03')).toEqual({ mjesec: 'prosli', od: '2026-12-01', do: '2026-12-31' });
    expect(mjesecZaIzvjestaj('2027-01-06')).toBeNull();
    expect(mjesecZaIzvjestaj('2026-12-15')).toBeNull();
  });
});
