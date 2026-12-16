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
  // Skripti ide obican odgovor: preusmjerenje uz Clear-Site-Data u WebKitu (Safari) nikad
  // ne zavrsi, pa bi odjava na iPhoneu ostala visjeti. Obicna forma i dalje ide na /login.
  const izSkripte = request.headers.get('accept') === 'application/json';
  const odgovor = izSkripte
    ? NextResponse.json({ ok: true })
    : NextResponse.redirect(new URL('/login', new URL(request.url).origin), { status: 303 });
  odgovor.headers.set('Clear-Site-Data', '"cache", "storage"');
  return odgovor;
}
