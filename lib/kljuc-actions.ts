'use server';

import { revalidatePath } from 'next/cache';
import { supabaseServer } from '@/lib/supabase/server';

export async function napraviKljuc(naziv: string) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: 'Nisi prijavljen.' };

  const { data, error } = await sb.rpc('api_novi_kljuc', { naziv: naziv.trim() || 'AI pristup' });
  if (error) return { greska: error.message };

  revalidatePath('/kljuc');
  return { token: String(data) };
}

export async function opozoviKljuc(id: string) {
  const sb = await supabaseServer();
  const { error } = await sb.rpc('api_kljuc_opozovi', { kljuc: id });
  revalidatePath('/kljuc');
  return error ? { greska: error.message } : { ok: 'Kljuc je opozvan.' };
}
