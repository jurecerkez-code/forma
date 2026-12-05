import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const ZASTICENO = ['/nalog', '/ljudi', '/u'];

export async function middleware(request: NextRequest) {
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
  const put = request.nextUrl.pathname;

  if (!data.user && ZASTICENO.some((p) => put.startsWith(p))) {
    const login = request.nextUrl.clone();
    login.pathname = '/login';
    login.searchParams.set('dalje', put);
    return NextResponse.redirect(login);
  }

  if (data.user && put === '/login') {
    const doma = request.nextUrl.clone();
    doma.pathname = '/nalog';
    doma.search = '';
    return NextResponse.redirect(doma);
  }

  return response;
}

export const config = {
  matcher: ['/nalog/:path*', '/login', '/ljudi', '/u/:path*'],
};
