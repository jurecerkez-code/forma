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
