import { createClient } from '@supabase/supabase-js';
import { daysBetween, danasU } from '../../src/domain/dates';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export type ProfilRed = {
  ime: string | null;
  spol: 'male' | 'female' | null;
  godina_rodenja: number | null;
  visina_cm: number | null;
  tezina_kg: number | null;
  aktivnost: string | null;
  rezim: string | null;
  treninga_tjedno: number | null;
};

export type CheckinRed = {
  datum: string;
  tezina_kg: number | null;
  struk_cm: number | null;
  ruka_cm: number | null;
  noga_cm: number | null;
};

export type ObrokRed = {
  datum: string;
  ime: string;
  kcal: number;
  protein_g: number;
  ugljik_g: number;
  masti_g: number;
};

export type SetRed = {
  vjezba: string;
  serija: number;
  kg: number | null;
  ponavljanja: number | null;
};

export type TreningRed = {
  datum: string;
  program: string;
  dan: string;
  volumen_kg: number;
  serija: number;
  setovi: SetRed[];
};

/**
 * Jedna Fitbit sesija iz forma.uredaji_treninzi. RPC api_podaci vraca stupac kao
 * min_umereno (ime iz baze); ocistiKardio ga preimenuje u min_umjereno za API.
 */
export type KardioRed = {
  pocetak: string;
  kraj: string;
  tip: string | null;
  naziv: string | null;
  trajanje_min: number | null;
  kcal: number | null;
  dist_m: number | null;
  koraci: number | null;
  puls_prosj: number | null;
  min_lako: number | null;
  min_umjereno: number | null;
  min_jako: number | null;
  min_vrh: number | null;
};

/** Jedan dan s uredaja: koraci, san, HRV, zone i SpO2. */
export type AktivnostRed = {
  datum: string;
  koraci: number | null;
  aktivne_kcal: number | null;
  dist_m: number | null;
  ukupno_kcal: number | null;
  tezina_kg: number | null;
  san_min: number | null;
  san_duboki_min: number | null;
  san_rem_min: number | null;
  san_budan_min: number | null;
  puls_odmor: number | null;
  hrv_ms: number | null;
  azm_min: number | null;
  zona_sagor_min: number | null;
  zona_kardio_min: number | null;
  zona_vrh_min: number | null;
  spo2_pct: number | null;
  disanje_bpm: number | null;
};

export type Podaci = {
  od: string;
  do: string;
  profil: ProfilRed | null;
  checkins: CheckinRed[];
  obroci: ObrokRed[];
  treninzi: TreningRed[];
  aktivnost: AktivnostRed[];
  kardio: KardioRed[];
};

export function tokenIz(zahtjev: Request): string | null {
  const h = zahtjev.headers.get('authorization') ?? '';
  const m = /^bearer\s+(\S+)$/i.exec(h.trim());
  return m ? m[1] : null;
}

const niz = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : []);

/** Tip koji Forma sama upisuje na vremensku crtu za svaku vjezbu (lib/actions.ts). */
export const TIP_FORMA_VJEZBA = 'strength';

/**
 * Kardio za API: samo sesije s uredaja. Vjezbe koje Forma upise na vremensku crtu
 * vec su u treninzi sa svim serijama, pa bi ovdje bile dvaput i kvarile prosjeke
 * (bez pulsa, cesto 0 minuta). Fitbitov trening snage ima tip STRENGTH_TRAINING i ostaje.
 */
export function ocistiKardio(sirovo: unknown): KardioRed[] {
  return niz(sirovo as Record<string, unknown>[])
    .filter((k) => k && k.tip !== TIP_FORMA_VJEZBA)
    .map((k) => {
      const { min_umereno, min_umjereno, ...ostalo } = k as Record<string, unknown>;
      return { ...ostalo, min_umjereno: (min_umjereno ?? min_umereno ?? null) as number | null } as KardioRed;
    });
}

/** RPC u teoriji vraca sve, ali klijent ne smije puknuti ako polje izostane. */
function normaliziraj(p: Podaci): Podaci {
  return {
    ...p,
    checkins: niz(p.checkins),
    obroci: niz(p.obroci),
    treninzi: niz(p.treninzi),
    aktivnost: niz(p.aktivnost),
    kardio: ocistiKardio(p.kardio),
  };
}

export async function ucitaj(token: string, dana: number): Promise<Podaci | null> {
  const sb = createClient(url, key, { db: { schema: 'forma' }, auth: { persistSession: false } });
  const { data, error } = await sb.rpc('api_podaci', { token, dana });
  if (error) throw new Error(error.message);
  if (!data) return null;
  return normaliziraj(data as Podaci);
}

const ZAGLAVLJA = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'cache-control': 'no-store',
};

export function odgovor(tijelo: unknown, status = 200) {
  return new Response(JSON.stringify(tijelo, null, 2), { status, headers: ZAGLAVLJA });
}

export function greska(poruka: string, status: number) {
  return odgovor({ greska: poruka }, status);
}

/**
 * Koliko dana unatrag treba ucitati da trazeni datum bude u rezultatu.
 * Null kad je datum u buducnosti, nije pravi datum ili je stariji od 730 dana.
 */
export function danaZaDatum(datum: string, danas = danasU()): number | null {
  let razlika: number;
  try {
    razlika = daysBetween(datum, danas);
  } catch {
    return null;
  }
  if (razlika < 0 || razlika > 729) return null;
  return razlika + 1;
}

/** Procitaj dane iz queryja, 1 do 730. */
export function danaIz(zahtjev: Request, pad = 30): number {
  const v = new URL(zahtjev.url).searchParams.get('dana');
  // Bez parametra Number(null) je 0, pa bi izostavljen ?dana vratio jedan dan umjesto pada.
  if (v === null || v.trim() === '') return pad;
  const n = Number(v);
  if (!Number.isFinite(n)) return pad;
  return Math.max(1, Math.min(730, Math.round(n)));
}

export async function sTokenom(
  zahtjev: Request,
  dana: number,
  obradi: (p: Podaci) => unknown,
): Promise<Response> {
  const token = tokenIz(zahtjev);
  if (!token) return greska('Nedostaje kljuc. Posalji zaglavlje Authorization: Bearer ***', 401);

  let podaci: Podaci | null;
  try {
    podaci = await ucitaj(token, dana);
  } catch {
    return greska('Baza nije odgovorila. Pokusaj ponovno.', 500);
  }
  if (!podaci) return greska('Kljuc nije valjan ili je opozvan.', 401);

  return odgovor(obradi(podaci));
}

const broj = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};

/** Datum sesije: dan kad je pocela, a ako pocetka nema, dan kad je zavrsila. */
export function datumKardio(k: KardioRed): string {
  if (typeof k.pocetak === 'string' && k.pocetak.length >= 10) return k.pocetak.slice(0, 10);
  if (typeof k.kraj === 'string' && k.kraj.length >= 10) return k.kraj.slice(0, 10);
  return '';
}

export type Dan = {
  datum: string;
  obroci: ObrokRed[];
  zbroj: { kcal: number; protein_g: number; ugljik_g: number; masti_g: number };
  treninzi: TreningRed[];
  checkin: CheckinRed | null;
  kardio: KardioRed[];
  aktivnost: AktivnostRed | null;
};

/** Jedan dan iz istih podataka za REST i MCP, da se dva izlaza ne razidu. */
export function sloziDan(p: Podaci, datum: string): Dan {
  const obroci = (p.obroci ?? []).filter((o) => o.datum === datum);
  const treninzi = (p.treninzi ?? []).filter((t) => t.datum === datum);
  const checkin = (p.checkins ?? []).find((c) => c.datum === datum) ?? null;
  const kardio = (p.kardio ?? []).filter((k) => datumKardio(k) === datum);
  const aktivnost = (p.aktivnost ?? []).find((a) => a.datum === datum) ?? null;

  const zbroj = obroci.reduce(
    (s, o) => ({
      kcal: s.kcal + broj(o.kcal),
      protein_g: s.protein_g + broj(o.protein_g),
      ugljik_g: s.ugljik_g + broj(o.ugljik_g),
      masti_g: s.masti_g + broj(o.masti_g),
    }),
    { kcal: 0, protein_g: 0, ugljik_g: 0, masti_g: 0 },
  );

  return {
    datum,
    obroci,
    zbroj: {
      kcal: Math.round(zbroj.kcal),
      protein_g: Math.round(zbroj.protein_g),
      ugljik_g: Math.round(zbroj.ugljik_g),
      masti_g: Math.round(zbroj.masti_g),
    },
    treninzi,
    checkin,
    kardio,
    aktivnost,
  };
}
