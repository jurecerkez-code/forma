import type { SupabaseClient } from '@supabase/supabase-js';
import { dnevniPodaci, osvjeziToken, uredajiTreninzi } from '@/lib/health';

const DAN = 86_400_000;

function datumOd(dana: number) {
  return new Date(Date.now() - (dana - 1) * DAN).toISOString().slice(0, 10);
}

type Veza = { health_user_id: string | null; pristup_token: string; osvjezi_token: string | null; istjece: string | null };

/** Povuci sve sto Fitbit Air salje: dan, san, kardio zone i treninge. */
export async function sinhroniziraj(
  sb: SupabaseClient<any, any, any>,
  dana = 30,
): Promise<{ dana: number; treninga: number } | { greska: string }> {
  const { data, error } = await sb.rpc('veza_dohvati');
  if (error) return { greska: error.message };

  const veza = (Array.isArray(data) ? data[0] : data) as Veza | undefined;
  if (!veza?.pristup_token) return { greska: 'Nema veze s Google Healthom.' };

  let pristup = veza.pristup_token;
  const istjece = veza.istjece ? Date.parse(veza.istjece) : 0;

  if (istjece && istjece - Date.now() < 120_000 && veza.osvjezi_token) {
    try {
      const novi = await osvjeziToken(veza.osvjezi_token);
      pristup = novi.access_token;
      await sb.rpc('veza_postavi', {
        p_health_user_id: veza.health_user_id,
        p_legacy_user_id: null,
        p_pristup: novi.access_token,
        p_osvjezi: novi.refresh_token ?? veza.osvjezi_token,
        p_istjece: new Date(Date.now() + novi.expires_in * 1000).toISOString(),
        p_opseg: novi.scope ?? null,
      });
    } catch (e) {
      const poruka = e instanceof Error ? e.message : 'Osvjezavanje nije uspjelo.';
      await sb.rpc('veza_sync_zapis', { p_greska: poruka, p_ok: false });
      return { greska: poruka };
    }
  }

  try {
    const od = datumOd(dana);
    const do_ = new Date().toISOString().slice(0, 10);
    const dani = await dnevniPodaci(pristup, od, do_);
    await sb.rpc('aktivnost_upisi', { dani });

    const treninzi = await uredajiTreninzi(pristup, od, do_).catch(() => []);
    if (treninzi.length) {
      await sb.rpc('uredaji_upisi', { treninzi });
    }

    await sb.rpc('veza_sync_zapis', { p_greska: null, p_ok: true });
    return { dana: dani.length, treninga: treninzi.length };
  } catch (e) {
    const poruka = e instanceof Error ? e.message : 'Google Health nije odgovorio.';
    await sb.rpc('veza_sync_zapis', { p_greska: poruka, p_ok: false });
    return { greska: poruka };
  }
}
