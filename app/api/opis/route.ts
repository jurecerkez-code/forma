import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/supabase/server';
import { AI_ALAT, AI_UPUTA } from '@/src/domain/opis';
import { smijeAi } from '@/lib/ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Model razumije samo recenicu; nutrijente daje Formina baza na uredjaju.
// Salje se samo tekst obroka, bez imena, emaila i ikakvih drugih podataka.
const URL_API = process.env.ANTHROPIC_URL ?? 'https://api.anthropic.com';
const MODEL = process.env.ANTHROPIC_MODEL ?? 'claude-haiku-5-5';

export async function POST(req: Request) {
  const korisnik = await currentUser();
  if (!korisnik) return NextResponse.json({ greska: 'prijava' }, { status: 401 });

  const kljuc = process.env.ANTHROPIC_API_KEY;
  if (!kljuc) return NextResponse.json({ greska: 'nije_postavljeno' }, { status: 503 });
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
    const odgovor = await fetch(`${URL_API}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': kljuc, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1200,
        system: AI_UPUTA,
        tools: [AI_ALAT],
        tool_choice: { type: 'tool', name: AI_ALAT.name },
        messages: [{ role: 'user', content: tekst }],
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
    if (!odgovor.ok) {
      console.error('forma: AI odgovor', odgovor.status);
      return NextResponse.json({ greska: 'ai' }, { status: 502 });
    }
    const d = (await odgovor.json()) as { content?: { type: string; name?: string; input?: unknown }[] };
    const alat = d.content?.find((c) => c.type === 'tool_use' && c.name === AI_ALAT.name);
    if (!alat) return NextResponse.json({ greska: 'ai' }, { status: 502 });
    return NextResponse.json({ rezultat: alat.input });
  } catch {
    return NextResponse.json({ greska: 'ai' }, { status: 502 });
  }
}
