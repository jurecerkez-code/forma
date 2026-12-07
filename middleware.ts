import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Jedini popis zasticenih stranica. Nova stranica koja trazi prijavu ide ovdje;
// matcher dolje pusta kroz sve stranice, pa se ne mora dopisivati na dva mjesta.
const ZASTICENO = ['/profil', '/dobrodosli', '/kljuc', '/spremnost', '/kardio', '/treniraj', '/hrana', '/kalendar', '/checkin', '/izvjestaj'];
// '/' se usporedjuje tocno, ostale po cijelom segmentu (/hrana i /hrana/..., ne /hranaX).
const zasticena = (put: string) => put === '/' || ZASTICENO.some((p) => put === p || put.startsWith(`${p}/`));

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

// Sve stranice osim API-ja (rute same provjeravaju prijavu), povratka prijave
// i staticnih datoteka. Tako i hvatanje Googleova koda radi na svakoj stranici.
export const config = {
  matcher: ['/((?!api/|auth/|_next/|vjezbe/|ikone/|podaci/|zxing/|sw\\.js|manifest\\.webmanifest|favicon\\.ico|robots\\.txt).*)'],
};
