import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/supabase/server';
import { procitajObrok, pruzatelj, smijeAi } from '@/lib/ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Model razumije samo recenicu; nutrijente daje Formina baza na uredjaju.
// Salje se samo tekst obroka, bez imena, emaila i ikakvih drugih podataka.
export async function POST(req: Request) {
  const korisnik = await currentUser();
  if (!korisnik) return NextResponse.json({ greska: 'prijava' }, { status: 401 });
  if (!pruzatelj()) return NextResponse.json({ greska: 'nije_postavljeno' }, { status: 503 });
  if (!smijeAi(korisnik.email)) return NextResponse.json({ greska: 'nije_dopusteno' }, { status: 403 });

  let tekst = '';
  try {
    const tijelo = (await req.json()) as { tekst?: unknown };
    tekst = typeof tijelo.tekst === 'string' ? tijelo.tekst.trim().slice(0, 600) : '';
  } catch {
    // prazno tijelo ide u provjeru ispod
  }
  if (tekst.length < 2) return NextResponse.json({ greska: 'prazno' }, { status: 400 });

  try {
    return NextResponse.json({ rezultat: await procitajObrok(tekst) });
  } catch (e) {
    console.error('forma: AI', e instanceof Error ? e.message : 'greska');
    return NextResponse.json({ greska: 'ai' }, { status: 502 });
  }
}
