import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const ZASTICENO = ['/', '/profil', '/dobrodosli', '/kljuc', '/spremnost', '/kardio', '/treniraj', '/hrana', '/kalendar', '/checkin', '/izvjestaj'];
// '/' se usporedjuje tocno, inace bi svaka ruta pala pod zasticeno.
const zasticena = (put: string) => put === '/' || ZASTICENO.some((p) => p !== '/' && put.startsWith(p));

export async function middleware(request: NextRequest) {
  const put = request.nextUrl.pathname;
  const params = request.nextUrl.searchParams;

  // Ako Google vrati kod na bilo koju stranicu (redirect_to nije prosao),
  // uhvati ga i odvedi na /auth/callback. Inace se prijava tiho izgubi.
  if (params.has('code') && put !== '/auth/callback') {
    const razmjena = request.nextUrl.clone();
    razmjena.pathname = '/auth/callback';
    return NextResponse.redirect(razmjena);
  }

  if (params.has('error') || params.has('error_description')) {
    const nazad = request.nextUrl.clone();
    nazad.pathname = '/login';
    nazad.search = '';
    nazad.searchParams.set(
      'greska',
      params.get('error_description') ?? params.get('error') ?? 'prijava nije prosla',
    );
    return NextResponse.redirect(nazad);
  }

  const cuvaj = put === '/login' || zasticena(put);
  if (!cuvaj) return NextResponse.next({ request });

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items) => {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getUser();

  if (!data.user && zasticena(put)) {
    const login = request.nextUrl.clone();
    login.pathname = '/login';
    login.searchParams.set('dalje', put);
    return NextResponse.redirect(login);
  }

  if (data.user && put === '/login') {
    const doma = request.nextUrl.clone();
    doma.pathname = '/';
    doma.search = '';
    return NextResponse.redirect(doma);
  }

  return response;
}

export const config = {
  matcher: [
    '/',
    '/login',
    '/profil/:path*',
    '/dobrodosli',
    '/kljuc',
    '/spremnost',
    '/kardio',
    '/treniraj/:path*',
    '/hrana',
    '/kalendar',
    '/checkin',
    '/izvjestaj',
  ],
};
