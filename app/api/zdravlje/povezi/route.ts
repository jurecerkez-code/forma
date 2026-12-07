import { NextResponse } from 'next/server';
import { adresaPristanka, podrazumijevaniPovratak } from '@/lib/health';
import { currentUser } from '@/lib/supabase/server';
import { imaTajnu, potpisiState } from '@/lib/zdravlje-state';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(zahtjev: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL('/login', zahtjev.url));
  if (!process.env.GOOGLE_HEALTH_CLIENT_ID || !imaTajnu()) {
    return NextResponse.redirect(new URL('/profil?veza=nema_kljuca', zahtjev.url));
  }

  const state = potpisiState(user.id);
  return NextResponse.redirect(adresaPristanka(state, podrazumijevaniPovratak()));
}
