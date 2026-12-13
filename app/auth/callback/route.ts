import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { sigurnoDalje } from '@/src/domain/dalje';
import { KOLACIC_JEZIKA, jeJezik } from '@/src/domain/jezik';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const kod = url.searchParams.get('code');
  const dalje = sigurnoDalje(url.searchParams.get('dalje'), url.origin);

  if (!kod) return NextResponse.redirect(new URL('/login', url.origin));

  const odgovor = NextResponse.redirect(new URL(dalje, url.origin));
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      db: { schema: 'forma' },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (kolacici) => {
          kolacici.forEach(({ name, value, options }) => odgovor.cookies.set(name, value, options));
        },
      },
    },
  );

  const { error } = await supabase.auth.exchangeCodeForSession(kod);

  if (error) {
    console.error('prijava pala', error.message);
    const nazad = new URL('/login', url.origin);
    nazad.searchParams.set('greska', error.message);
    return NextResponse.redirect(nazad);
  }

  // Jezik: racun je izvor istine. Novi racun preuzme jezik izabran na prijavi,
  // postojeci vrati svoj jezik u kolacic (odjava ga je obrisala).
  const { data: ja } = await supabase.auth.getUser();
  if (ja.user) {
    const izabran = request.cookies.get(KOLACIC_JEZIKA)?.value;
    const { data: profil, error: e } = await supabase.from('profiles').select('jezik').eq('id', ja.user.id).maybeSingle();
    if (!e) {
      if (jeJezik(profil?.jezik)) {
        odgovor.cookies.set(KOLACIC_JEZIKA, profil.jezik, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', secure: true });
      } else if (jeJezik(izabran)) {
        await supabase.from('profiles').update({ jezik: izabran }).eq('id', ja.user.id);
      }
    }
  }

  return odgovor;
}

