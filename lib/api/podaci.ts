import { createClient } from '@supabase/supabase-js';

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

export type AktivnostRed = {
  datum: string;
  koraci: number | null;
  aktivne_kcal: number | null;
  tezina_kg: number | null;
};

export type Podaci = {
  od: string;
  do: string;
  profil: ProfilRed | null;
  checkins: CheckinRed[];
  obroci: ObrokRed[];
  treninzi: TreningRed[];
  aktivnost: AktivnostRed[];
};

export function tokenIz(zahtjev: Request): string | null {
  const h = zahtjev.headers.get('authorization') ?? '';
  const m = /^bearer\s+(\S+)$/i.exec(h.trim());
  return m ? m[1] : null;
}

export async function ucitaj(token: string, dana: number): Promise<Podaci | null> {
  const sb = createClient(url, key, { db: { schema: 'forma' }, auth: { persistSession: false } });
  const { data, error } = await sb.rpc('api_podaci', { token, dana });
  if (error) throw new Error(error.message);
  return (data as Podaci | null) ?? null;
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

/** Procitaj dane iz queryja, 1 do 730. */
export function danaIz(zahtjev: Request, pad = 30): number {
  const v = new URL(zahtjev.url).searchParams.get('dana');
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
  if (!token) return greska('Nedostaje kljuc. Posalji zaglavlje Authorization: Bearer <kljuc>.', 401);

  let podaci: Podaci | null;
  try {
    podaci = await ucitaj(token, dana);
  } catch {
    return greska('Baza nije odgovorila. Pokusaj ponovno.', 500);
  }
  if (!podaci) return greska('Kljuc nije valjan ili je opozvan.', 401);

  return odgovor(obradi(podaci));
}
