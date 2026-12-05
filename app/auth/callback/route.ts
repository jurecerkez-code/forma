import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const kod = url.searchParams.get('code');
  const trazeno = url.searchParams.get('dalje') ?? '/nalog';
  const dalje = trazeno.startsWith('/') && !trazeno.startsWith('//') ? trazeno : '/nalog';

  if (!kod) return NextResponse.redirect(new URL('/login', url.origin));

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.exchangeCodeForSession(kod);

  if (error) {
    const nazad = new URL('/login', url.origin);
    nazad.searchParams.set('greska', error.message);
    return NextResponse.redirect(nazad);
  }

  return NextResponse.redirect(new URL(dalje, url.origin));
}
