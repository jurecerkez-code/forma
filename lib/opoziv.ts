import type { SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Klijent = SupabaseClient<any, any, any>;

/**
 * Opozove Google pristup za vezu prijavljenog korisnika, da token ne ostane
 * valjan kad veza ili racun nestanu. Nikad ne baca: bez mreze token istjece sam.
 */
export async function opozoviGoogle(sb: Klijent): Promise<void> {
  try {
    const { data: veza } = await sb.rpc("veza_dohvati");
    const red = (Array.isArray(veza) ? veza[0] : veza) as {
      osvjezi_token?: string | null;
      pristup_token?: string | null;
    } | null;
    const token = red?.osvjezi_token ?? red?.pristup_token;
    if (!token) return;
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Opoziv ne smije zaustaviti brisanje.
  }
}
