import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';

/**
 * Odjava. Osim sesije brise i sve sto je Forma spremila u pregledniku
 * (lokalni zapis, red cekanja, stranice za rad bez mreze), da sljedeca osoba
 * na istom uredjaju ne vidi tudje podatke ni ih ne posalje na svoj racun.
 * Klijent to radi i sam prije poziva; zaglavlje pokriva i obicnu formu.
 */
export async function POST(request: Request) {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  const odgovor = NextResponse.redirect(new URL('/login', new URL(request.url).origin), { status: 303 });
  odgovor.headers.set('Clear-Site-Data', '"cache", "storage"');
  return odgovor;
}
