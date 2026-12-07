import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/health', async () => {
  const stvarni = await vi.importActual<typeof import('../lib/health')>('../lib/health');
  return {
    ...stvarni,
    dnevniPodaci: vi.fn(async () => [{ datum: '2026-12-05', koraci: 4200 }]),
    uredajiTreninzi: vi.fn(async () => []),
    osvjeziToken: vi.fn(async () => ({
      access_token: 'novi-pristup',
      expires_in: 3600,
      token_type: 'Bearer',
    })),
  };
});

import { broj, danIzRollupa, danIzTocke, dnevniPodaci, minuteFaze, osvjeziToken, sanIzSesije, treningIzTocke } from '../lib/health';
import {
  cronDopusten,
  istjeceOsvjezavanja,
  sinhroniziraj,
  sinhronizirajVezu,
  type VezaRed,
} from '../lib/health-sync';

const DAN = 86_400_000;

type Poziv = { fn: string; args: Record<string, unknown> };

function laznaBaza(odgovori: Record<string, { data?: unknown; error?: { message: string } | null }> = {}) {
  const pozivi: Poziv[] = [];
  const rpc = async (fn: string, args: Record<string, unknown> = {}) => {
    pozivi.push({ fn, args });
    return odgovori[fn] ?? { data: null, error: null };
  };
  return { sb: { rpc } as unknown as SupabaseClient<any, any, any>, pozivi };
}

const veza = (dopuna: Partial<VezaRed> = {}): VezaRed => ({
  user_id: '11111111-1111-1111-1111-111111111111',
  health_user_id: 'health-1',
  pristup_token: 'pristup-1',
  osvjezi_token: 'osvjezi-1',
  istjece: new Date(Date.now() + 30 * 60_000).toISOString(),
  ...dopuna,
});

beforeEach(() => {
  vi.mocked(dnevniPodaci).mockResolvedValue([{ datum: '2026-12-05', koraci: 4200 }]);
  vi.mocked(osvjeziToken).mockResolvedValue({
    access_token: 'novi-pristup',
    expires_in: 3600,
    token_type: 'Bearer',
  });
});

describe('brojevi iz Googleovih odgovora', () => {
  it('string broj pretvori u integer, prazno i smece u undefined', () => {
    expect(broj('1515')).toBe(1515);
    expect(broj('82.44')).toBeCloseTo(82.44, 5);
    expect(broj(4200)).toBe(4200);
    expect(broj('0')).toBe(0);
    expect(broj('')).toBeUndefined();
    expect(broj('   ')).toBeUndefined();
    expect(broj('nema')).toBeUndefined();
    expect(broj(null)).toBeUndefined();
    expect(broj(undefined)).toBeUndefined();
    expect(broj(Number.NaN)).toBeUndefined();
  });
});

describe('dnevni rollup u Formin redak', () => {
  const civil = { date: { year: 2026, month: 12, day: 5 } };

  it('cita datum iz civilStartTime', () => {
    expect(danIzTocke({ civilStartTime: civil })).toBe('2026-12-05');
    expect(danIzTocke({})).toBeNull();
    expect(danIzTocke({ civilStartTime: {} })).toBeNull();
  });

  it('koraci, kalorije, tezina, udaljenost i ukupno', () => {
    expect(danIzRollupa('steps', { civilStartTime: civil, steps: { countSum: '1515' } })).toEqual({
      datum: '2026-12-05',
      koraci: 1515,
    });
    expect(
      danIzRollupa('active-energy-burned', { civilStartTime: civil, activeEnergyBurned: { kcalSum: 380.6 } }),
    ).toEqual({ datum: '2026-12-05', aktivne_kcal: 381 });
    expect(
      danIzRollupa('weight', { civilStartTime: civil, weight: { weightAvg: '82.44' } }),
    ).toEqual({ datum: '2026-12-05', tezina_kg: 82.4 });
    expect(
      danIzRollupa('distance', { civilStartTime: civil, distance: { millimetersSum: '5400000' } }),
    ).toEqual({ datum: '2026-12-05', dist_m: 5400 });
    expect(
      danIzRollupa('total-calories', { civilStartTime: civil, totalCalories: { kcalSum: '2450' } }),
    ).toEqual({ datum: '2026-12-05', ukupno_kcal: 2450 });
  });

  it('tocka bez datuma ili nepoznat tip ne daje redak', () => {
    expect(danIzRollupa('steps', { steps: { countSum: '1515' } })).toBeNull();
    expect(danIzRollupa('puls', { civilStartTime: civil, steps: { countSum: '1515' } })).toBeNull();
  });

  it('prazna vrijednost ne upisuje nulu', () => {
    expect(danIzRollupa('steps', { civilStartTime: civil, steps: {} })).toEqual({ datum: '2026-12-05' });
  });
});

describe('san iz sesija', () => {
  const sesija = {
    interval: { endTime: '2026-12-05T06:30:00Z', endUtcOffset: '+3600s' },
    summary: { minutesAsleep: '465' },
    stages: [
      { startTime: '2026-12-04T23:00:00Z', endTime: '2026-12-05T00:30:00Z', type: 'DEEP' },
      { startTime: '2026-12-05T02:00:00Z', endTime: '2026-12-05T02:30:00Z', type: 'REM' },
      { startTime: '2026-12-05T02:30:00Z', endTime: '2026-12-05T02:42:00Z', type: 'AWAKE' },
    ],
    metadata: { mainSleep: true },
  };

  it('zbroji faze u minute i uzme lokalni datum zavrsetka', () => {
    expect(sanIzSesije(sesija)).toEqual({
      datum: '2026-12-05',
      san_min: 465,
      san_duboki_min: 90,
      san_rem_min: 30,
      san_budan_min: 12,
    });
  });

  it('minute faza zbroje samo trajanja koja postoje', () => {
    expect(minuteFaze(sesija.stages, 'DEEP')).toBe(90);
    expect(minuteFaze(sesija.stages, 'REM')).toBe(30);
    expect(minuteFaze(undefined, 'DEEP')).toBe(0);
    expect(minuteFaze([{ type: 'DEEP' }], 'DEEP')).toBe(0);
  });

  it('bez odsjeka faza koristi sazetak po fazama', () => {
    const red = sanIzSesije({
      interval: { endTime: '2026-12-05T06:00:00Z', endUtcOffset: '+0000s' },
      summary: {
        minutesAsleep: '430',
        stagesSummary: [
          { type: 'DEEP', minutes: '88' },
          { type: 'REM', minutes: '71' },
          { type: 'AWAKE', minutes: '9' },
        ],
      },
    });
    expect(red?.san_duboki_min).toBe(88);
    expect(red?.san_rem_min).toBe(71);
    expect(red?.san_budan_min).toBe(9);
  });

  it('sesija bez intervala ili bez sna ne daje redak', () => {
    expect(sanIzSesije(undefined)).toBeNull();
    expect(sanIzSesije({ interval: { endTime: '2026-12-05T06:00:00Z' }, summary: {} })).toBeNull();
    expect(
      sanIzSesije({ interval: { endTime: 'nije-datum' }, summary: { minutesAsleep: '400' } }),
    ).toBeNull();
  });
});

describe('trening iz Googleove exercise tocke', () => {
  const tocka = {
    name: 'users/me/dataTypes/exercise/dataPoints/abc',
    exercise: {
      interval: {
        startTime: '2026-12-04T17:00:00Z',
        endTime: '2026-12-04T17:52:00Z',
        startUtcOffset: '+3600s',
      },
      exerciseType: 'RUNNING',
      displayName: 'Trčanje u parku',
      activeDuration: '3120s',
      metricsSummary: {
        caloriesKcal: 412.6,
        distanceMillimeters: '5250000',
        steps: '6100',
        averageHeartRateBeatsPerMinute: '142',
        heartRateZoneDurations: {
          lightTime: '1500s',
          moderateTime: '900s',
          vigorousTime: '420s',
          peakTime: '300s',
        },
      },
    },
    dataSource: { platform: 'FITBIT' },
  };

  it('preslika trajanje, zone i brojeve', () => {
    expect(treningIzTocke(tocka)).toEqual({
      vanjski_id: 'users/me/dataTypes/exercise/dataPoints/abc',
      datum: '2026-12-04',
      pocetak: '2026-12-04T17:00:00Z',
      kraj: '2026-12-04T17:52:00Z',
      tip: 'RUNNING',
      naziv: 'Trčanje u parku',
      trajanje_s: 3120,
      kcal: 413,
      dist_m: 5250,
      koraci: 6100,
      puls_prosj: 142,
      zona_lako_s: 1500,
      zona_umereno_s: 900,
      zona_jako_s: 420,
      zona_vrh_s: 300,
      izvor: 'FITBIT',
    });
  });

  it('bez intervala ili bez kraja nema retka', () => {
    expect(treningIzTocke({ name: 'x' })).toBeNull();
    expect(
      treningIzTocke({ exercise: { interval: { startTime: '2026-12-04T17:00:00Z' } } }),
    ).toBeNull();
  });

  it('nedostajuci sazetak ne baca gresku i ne izmislja brojeve', () => {
    const red = treningIzTocke({
      exercise: {
        interval: { startTime: '2026-12-04T17:00:00Z', endTime: '2026-12-04T17:30:00Z' },
        exerciseType: 'WALKING',
      },
    });
    expect(red?.datum).toBe('2026-12-04');
    expect(red?.trajanje_s).toBe(1800);
    expect(red?.kcal).toBeUndefined();
    expect(red?.koraci).toBeUndefined();
    expect(red?.izvor).toBe('GOOGLE');
  });
});

describe('istek refresh tokena i cron tajna', () => {
  it('sekunde pretvori u ISO ili null', () => {
    const sada = Date.parse('2026-12-05T12:00:00Z');
    expect(istjeceOsvjezavanja(604_800, sada)).toBe('2026-12-12T12:00:00.000Z');
    expect(istjeceOsvjezavanja('604800', sada)).toBe('2026-12-12T12:00:00.000Z');
    expect(istjeceOsvjezavanja(undefined, sada)).toBeNull();
    expect(istjeceOsvjezavanja(null, sada)).toBeNull();
    expect(istjeceOsvjezavanja(0, sada)).toBeNull();
    expect(istjeceOsvjezavanja(-60, sada)).toBeNull();
    expect(istjeceOsvjezavanja('nema', sada)).toBeNull();
  });

  it('cron prima samo tocno zaglavlje', () => {
    expect(cronDopusten('Bearer tajna', 'tajna')).toBe(true);
    expect(cronDopusten('Bearer druga', 'tajna')).toBe(false);
    expect(cronDopusten('tajna', 'tajna')).toBe(false);
    expect(cronDopusten(null, 'tajna')).toBe(false);
    expect(cronDopusten('Bearer tajna', undefined)).toBe(false);
    expect(cronDopusten('Bearer tajna-duza', 'tajna')).toBe(false);
    expect(cronDopusten('', 'tajna')).toBe(false);
  });
});

describe('sinhronizacija veze', () => {
  it('salje p_user kad radi bez korisnicke sesije', async () => {
    const { sb, pozivi } = laznaBaza();
    const ishod = await sinhronizirajVezu(sb, veza(), 7, 'korisnik-1');

    expect(ishod).toEqual({ dana: 1, treninga: 0 });
    const upisi = pozivi.find((p) => p.fn === 'aktivnost_upisi');
    expect(upisi?.args.p_user).toBe('korisnik-1');
    expect((upisi?.args.dani as unknown[]).length).toBe(1);
    const zapis = pozivi.find((p) => p.fn === 'veza_sync_zapis');
    expect(zapis?.args).toMatchObject({ p_ok: true, p_user: 'korisnik-1' });
    expect(pozivi.some((p) => p.fn === 'veza_postavi')).toBe(false);
  });

  it('osvjezi token i zapamti istek refresh tokena', async () => {
    const sada = Date.now();
    vi.mocked(osvjeziToken).mockResolvedValueOnce({
      access_token: 'novi-pristup',
      expires_in: 3600,
      token_type: 'Bearer',
      refresh_token_expires_in: 604_800,
    });

    const { sb, pozivi } = laznaBaza();
    const ishod = await sinhronizirajVezu(
      sb,
      veza({ istjece: new Date(sada - 60_000).toISOString() }),
      7,
      'korisnik-1',
    );

    expect(ishod).toEqual({ dana: 1, treninga: 0 });
    const postavi = pozivi.find((p) => p.fn === 'veza_postavi');
    expect(postavi?.args.p_pristup).toBe('novi-pristup');
    expect(postavi?.args.p_user).toBe('korisnik-1');
    const istek = Date.parse(String(postavi?.args.p_osvjezi_istjece));
    expect(istek - sada).toBeGreaterThan(604_000_000);
    expect(istek - sada).toBeLessThan(605_000_000);
  });

  it('bez refresh_token_expires_in ostavlja istek prazan', async () => {
    const { sb, pozivi } = laznaBaza();
    await sinhronizirajVezu(sb, veza({ istjece: new Date(Date.now() - 60_000).toISOString() }), 7, 'korisnik-1');
    const postavi = pozivi.find((p) => p.fn === 'veza_postavi');
    expect(postavi?.args.p_osvjezi_istjece).toBeNull();
  });

  it('greska Googlea zavrsi u veza_sync_zapis i ne baci iznimku', async () => {
    vi.mocked(dnevniPodaci).mockRejectedValueOnce(new Error('Google Health vratio 500.'));
    const { sb, pozivi } = laznaBaza();

    const ishod = await sinhronizirajVezu(sb, veza(), 7, 'korisnik-1');

    expect(ishod).toEqual({ greska: 'Google Health vratio 500.' });
    const zapis = pozivi.find((p) => p.fn === 'veza_sync_zapis');
    expect(zapis?.args).toMatchObject({ p_greska: 'Google Health vratio 500.', p_ok: false, p_user: 'korisnik-1' });
  });

  it('sinhroniziraj i dalje radi iz korisnicke sesije preko veza_dohvati', async () => {
    const { sb, pozivi } = laznaBaza({
      veza_dohvati: { data: [{ health_user_id: 'health-1', pristup_token: 'pristup-1', osvjezi_token: null, istjece: null }] },
    });

    const ishod = await sinhroniziraj(sb, 7);

    expect(ishod).toEqual({ dana: 1, treninga: 0 });
    expect(pozivi[0].fn).toBe('veza_dohvati');
    const upisi = pozivi.find((p) => p.fn === 'aktivnost_upisi');
    expect(upisi?.args.p_user).toBeUndefined();
  });

  it('veza bez tokena ne dira Google', async () => {
    const { sb, pozivi } = laznaBaza();
    const ishod = await sinhronizirajVezu(sb, veza({ pristup_token: '' }), 7, 'korisnik-1');
    expect(ishod).toEqual({ greska: 'Nema veze s Google Healthom.' });
    expect(pozivi.length).toBe(0);
  });
});

describe('dnevni raspon', () => {
  it('dana ogranicava koliko dana se trazi', async () => {
    const { sb } = laznaBaza();
    await sinhronizirajVezu(sb, veza(), 7, 'korisnik-1');
    const poziv = vi.mocked(dnevniPodaci).mock.calls.at(-1);
    const od = String(poziv?.[1]);
    const do_ = String(poziv?.[2]);
    const razlika = (Date.parse(`${do_}T00:00:00Z`) - Date.parse(`${od}T00:00:00Z`)) / DAN;
    expect(razlika).toBe(6);
  });
});
