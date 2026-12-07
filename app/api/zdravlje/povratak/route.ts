import { NextResponse } from 'next/server';
import { identitet, podrazumijevaniPovratak, razmijeniKod } from '@/lib/health';
import { sinhroniziraj, istjeceOsvjezavanja } from '@/lib/health-sync';
import { supabaseServer } from '@/lib/supabase/server';
import { provjeriState } from '@/lib/zdravlje-state';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(zahtjev: Request) {
  const url = new URL(zahtjev.url);
  const kod = url.searchParams.get('code');
  const greska = url.searchParams.get('error');
  const userId = provjeriState(url.searchParams.get('state'));

  if (greska) return NextResponse.redirect(new URL(`/profil?veza=odbijeno`, zahtjev.url));
  if (!kod || !userId) return NextResponse.redirect(new URL('/profil?veza=state', zahtjev.url));

  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user || ja.user.id !== userId) return NextResponse.redirect(new URL('/profil?veza=sesija', zahtjev.url));

  try {
    const tokeni = await razmijeniKod(kod, podrazumijevaniPovratak());
    const id = await identitet(tokeni.access_token).catch(() => ({ healthUserId: undefined, legacyUserId: undefined }));

    const { error } = await sb.rpc('veza_postavi', {
      p_health_user_id: id.healthUserId ?? null,
      p_legacy_user_id: id.legacyUserId ?? null,
      p_pristup: tokeni.access_token,
      p_osvjezi: tokeni.refresh_token ?? null,
      p_istjece: new Date(Date.now() + tokeni.expires_in * 1000).toISOString(),
      p_opseg: tokeni.scope ?? null,
      p_osvjezi_istjece: istjeceOsvjezavanja(tokeni.refresh_token_expires_in),
    });
    if (error) throw new Error(error.message);

    await sinhroniziraj(sb, 30);
    return NextResponse.redirect(new URL('/profil?veza=ok', zahtjev.url));
  } catch (e) {
    const poruka = e instanceof Error ? e.message : 'Povezivanje nije uspjelo.';
    console.error('google health povratak', poruka);
    return NextResponse.redirect(new URL('/profil?veza=greska', zahtjev.url));
  }
}
