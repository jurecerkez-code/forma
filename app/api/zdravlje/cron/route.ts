import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { cronDopusten, sinhronizirajVezu, type VezaRed } from '@/lib/health-sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Rezultat =
  | { user: string | null; dana: number; treninga: number }
  | { user: string | null; greska: string };

/** Dnevni cron: jedna veza po korisniku, greska jedne ne rusi ostale. */
export async function GET(zahtjev: Request) {
  if (!cronDopusten(zahtjev.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ greska: 'Nije dopusteno.' }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const kljuc = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !kljuc) {
    return NextResponse.json({ greska: 'Nedostaje konfiguracija za cron.' }, { status: 500 });
  }

  const sb = createClient(url, kljuc, {
    db: { schema: 'forma' },
    auth: { persistSession: false },
  });

  const { data, error } = await sb.rpc('veza_za_sync');
  if (error) {
    console.error('cron veza_za_sync', error.message);
    return NextResponse.json({ greska: error.message }, { status: 500 });
  }

  const veze = (data ?? []) as VezaRed[];
  const rezultati: Rezultat[] = [];

  for (const veza of veze) {
    if (!veza?.pristup_token) {
      rezultati.push({ user: veza?.user_id ?? null, greska: 'Nema pristupnog tokena.' });
      continue;
    }
    const ishod = await sinhronizirajVezu(sb, veza, 30, veza.user_id);
    rezultati.push({ user: veza.user_id ?? null, ...ishod });
  }

  return NextResponse.json({ veza: veze.length, rezultati });
}
