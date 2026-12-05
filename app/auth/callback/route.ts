import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const kod = url.searchParams.get('code');
  const trazeno = url.searchParams.get('dalje') ?? '/nalog';
  const dalje = trazeno.startsWith('/') && !trazeno.startsWith('//') ? trazeno : '/nalog';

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

  return odgovor;
}

