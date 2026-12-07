import { createHash, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { addDays, danasU } from '../src/domain/dates';
import { dnevniPodaci, osvjeziToken, uredajiTreninzi } from './health';

const PREDNOST = 120_000;

/** supabase-js ne baca gresku, nego je vraca u { error }. Ovdje se pretvara u iznimku. */
async function rpc(sb: SupabaseClient<any, any, any>, ime: string, args: Record<string, unknown>) {
  const { data, error } = await sb.rpc(ime, args);
  if (error) throw new Error(`${ime}: ${error.message}`);
  return data;
}

export type VezaRed = {
  user_id?: string | null;
  health_user_id: string | null;
  pristup_token: string;
  osvjezi_token: string | null;
  istjece: string | null;
  osvjezi_istjece?: string | null;
};

export type IshodSync = { dana: number; treninga: number } | { greska: string };

/** Kad istjece novi refresh token; Google salje sekunde ili nista, pa tada ostaje null. */
export function istjeceOsvjezavanja(sekunde: unknown, sada = Date.now()): string | null {
  const n = typeof sekunde === 'string' ? Number(sekunde) : sekunde;
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return null;
  return new Date(sada + n * 1000).toISOString();
}

/**
 * Cron se pusta samo s ispravnom tajnom iz zaglavlja Authorization.
 * Usporedba traje jednako bez obzira gdje se nizovi razlikuju, da se tajna
 * ne moze pogadjati po vremenu odgovora.
 */
export function cronDopusten(zaglavlje: string | null, tajna: string | undefined): boolean {
  if (!tajna || !zaglavlje) return false;
  const a = createHash('sha256').update(zaglavlje).digest();
  const b = createHash('sha256').update(`Bearer ${tajna}`).digest();
  return timingSafeEqual(a, b);
}

function korisnik(userId?: string | null): { p_user?: string } {
  return userId ? { p_user: userId } : {};
}

/**
 * Povuci sve sto Fitbit Air salje za jednu vezu.
 * Kad je userId zadan, radi sa service rolom umjesto korisnicke sesije.
 */
export async function sinhronizirajVezu(
  sb: SupabaseClient<any, any, any>,
  veza: VezaRed,
  dana = 30,
  userId?: string | null,
): Promise<IshodSync> {
  if (!veza?.pristup_token) return { greska: 'Nema veze s Google Healthom.' };
  const p_user = korisnik(userId);

  let pristup = veza.pristup_token;
  const istjece = veza.istjece ? Date.parse(veza.istjece) : 0;

  if (istjece && istjece - Date.now() < PREDNOST && veza.osvjezi_token) {
    try {
      const novi = await osvjeziToken(veza.osvjezi_token);
      pristup = novi.access_token;
      await rpc(sb, 'veza_postavi', {
        p_health_user_id: veza.health_user_id,
        p_legacy_user_id: null,
        p_pristup: novi.access_token,
        p_osvjezi: novi.refresh_token ?? veza.osvjezi_token,
        p_istjece: new Date(Date.now() + novi.expires_in * 1000).toISOString(),
        p_osvjezi_istjece: istjeceOsvjezavanja(novi.refresh_token_expires_in),
        p_opseg: novi.scope ?? null,
        ...p_user,
      });
    } catch (e) {
      const poruka = e instanceof Error ? e.message : 'Osvjezavanje nije uspjelo.';
      await sb.rpc('veza_sync_zapis', { p_greska: poruka, p_ok: false, ...p_user });
      return { greska: poruka };
    }
  }

  try {
    const do_ = danasU();
    const od = addDays(do_, -(dana - 1));
    const dani = await dnevniPodaci(pristup, od, do_);
    await rpc(sb, 'aktivnost_upisi', { dani, ...p_user });

    const treninzi = await uredajiTreninzi(pristup, od, do_).catch(() => []);
    if (treninzi.length) {
      await rpc(sb, 'uredaji_upisi', { treninzi, ...p_user });
    }

    await rpc(sb, 'veza_sync_zapis', { p_greska: null, p_ok: true, ...p_user });
    return { dana: dani.length, treninga: treninzi.length };
  } catch (e) {
    const poruka = e instanceof Error ? e.message : 'Google Health nije odgovorio.';
    await sb.rpc('veza_sync_zapis', { p_greska: poruka, p_ok: false, ...p_user });
    return { greska: poruka };
  }
}

/** Povuci sve sto Fitbit Air salje: dan, san, kardio zone i treninge. */
export async function sinhroniziraj(
  sb: SupabaseClient<any, any, any>,
  dana = 30,
): Promise<IshodSync> {
  const { data, error } = await sb.rpc('veza_dohvati');
  if (error) return { greska: error.message };

  const veza = (Array.isArray(data) ? data[0] : data) as VezaRed | undefined;
  if (!veza?.pristup_token) return { greska: 'Nema veze s Google Healthom.' };

  return sinhronizirajVezu(sb, veza, dana);
}
