'use server';

import { revalidatePath } from 'next/cache';
import { supabaseServer } from '@/lib/supabase/server';
import { prijevod } from '@/lib/i18n/server';

export async function napraviKljuc(naziv: string) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  const { t } = await prijevod();
  if (!ja.user) return { greska: t.greske.prijava };

  const { data, error } = await sb.rpc('api_novi_kljuc', { naziv: naziv.trim() || t.kljuc.zadanoIme });
  if (error) return { greska: error.message };

  revalidatePath('/kljuc');
  return { token: String(data) };
}

export async function opozoviKljuc(id: string) {
  const sb = await supabaseServer();
  const { error } = await sb.rpc('api_kljuc_opozovi', { kljuc: id });
  revalidatePath('/kljuc');
  return error ? { greska: error.message } : { ok: (await prijevod()).t.kljuc.opozvan };
}
