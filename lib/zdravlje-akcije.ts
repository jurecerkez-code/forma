'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { sinhroniziraj } from '@/lib/health-sync';
import { opozoviGoogle } from '@/lib/opoziv';
import { supabaseServer } from '@/lib/supabase/server';

export async function sinhronizuj(): Promise<void> {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) redirect('/login');

  await sinhroniziraj(sb, 30);
  revalidatePath('/profil');
  redirect('/profil?veza=povuceno');
}

export async function odvezi(): Promise<void> {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) redirect('/login');

  await opozoviGoogle(sb);
  await sb.rpc('veza_brisi');
  revalidatePath('/profil');
  redirect('/profil?veza=odvezano');
}

/** Koliko cesto Danas smije sam povuci s Fitbita; Google ima ogranicenja poziva. */
const SVJEZE_MS = 10 * 60 * 1000;

/**
 * Povuci zadnja tri dana kad je zadnje povlacenje starije od 10 minuta.
 * Zove se kad se Danas otvori ili aplikacija vrati u prvi plan, pa brojke
 * prate Fitbit aplikaciju umjesto da cekaju nocni cron.
 */
export async function osvjeziAkoTreba(): Promise<{ povuceno: boolean }> {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { povuceno: false };

  const { data: stanje } = await sb.rpc('veza_stanje');
  const s = stanje as { povezano?: boolean; zadnji_sync?: string | null } | null;
  if (!s?.povezano) return { povuceno: false };
  const zadnje = s.zadnji_sync ? Date.parse(s.zadnji_sync) : 0;
  if (Date.now() - zadnje < SVJEZE_MS) return { povuceno: false };

  const ishod = await sinhroniziraj(sb, 3);
  if ('greska' in ishod) return { povuceno: false };
  revalidatePath('/');
  return { povuceno: true };
}
