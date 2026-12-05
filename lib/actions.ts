'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';

export async function zatraziPristup(kod: string) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: 'Nisi prijavljen.' };

  const cist = kod.trim().toLowerCase();
  if (cist.length < 4) return { greska: 'Kod ima najmanje 4 znaka.' };

  const { data: vlasnik, error } = await sb.rpc('nadji_kod', { k: cist });
  if (error || !vlasnik) return { greska: 'Taj kod ne postoji.' };
  if (vlasnik === ja.user.id) return { greska: 'To je tvoj kod.' };

  const { error: upis } = await sb
    .from('connections')
    .upsert({ owner_id: vlasnik, viewer_id: ja.user.id, status: 'pending' }, { onConflict: 'owner_id,viewer_id' });

  if (upis) return { greska: upis.message };
  revalidatePath('/ljudi');
  return { ok: 'Zahtjev je poslan. Osoba ga mora odobriti.' };
}

export async function odobri(veza: string) {
  const sb = await supabaseServer();
  const { error } = await sb.rpc('odobri_vezu', { veza });
  revalidatePath('/ljudi');
  return error ? { greska: error.message } : { ok: 'Odobreno, sada vidite jedno drugo.' };
}

export async function ukloni(veza: string) {
  const sb = await supabaseServer();
  const { error } = await sb.from('connections').delete().eq('id', veza);
  revalidatePath('/ljudi');
  return error ? { greska: error.message } : { ok: 'Veza je uklonjena.' };
}

type Lokalno = {
  log?: Record<string, Record<string, Record<string, { kg?: string; reps?: string; gotov?: boolean }[]>>>;
  checkin?: Record<string, { kg?: string; struk?: string; ruka?: string; noga?: string; foto?: string[] }>;
  hrana?: Record<string, { ime: string; kcal: number; p: number; u: number; m: number }[]>;
};

const broj = (v?: string | number) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};

export async function prenesi(paket: string) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: 'Nisi prijavljen.' };

  let l: Lokalno;
  try {
    l = JSON.parse(paket) as Lokalno;
  } catch {
    return { greska: 'Zapisi nisu citljivi.' };
  }

  let checkina = 0;
  let serija = 0;
  let obroka = 0;

  for (const [datum, c] of Object.entries(l.checkin ?? {})) {
    const { error } = await sb.from('checkins').upsert(
      {
        user_id: ja.user.id,
        date: datum,
        weight_kg: broj(c.kg),
        waist_cm: broj(c.struk),
        arm_cm: broj(c.ruka),
        thigh_cm: broj(c.noga),
        photos: c.foto ?? [],
      },
      { onConflict: 'user_id,date' },
    );
    if (!error) checkina += 1;
  }

  for (const [datum, dani] of Object.entries(l.log ?? {})) {
    for (const [danKey, vjezbe] of Object.entries(dani)) {
      let obujam = 0;
      let brojSerija = 0;
      const redovi: { exercise: string; set_no: number; kg: number | null; reps: number | null }[] = [];

      for (const [vjezba, setovi] of Object.entries(vjezbe)) {
        setovi.forEach((s, i) => {
          if (!s.gotov) return;
          const kg = broj(s.kg);
          const reps = broj(s.reps);
          obujam += (kg ?? 0) * (reps ?? 0);
          brojSerija += 1;
          redovi.push({ exercise: vjezba, set_no: i + 1, kg, reps });
        });
      }

      if (brojSerija === 0) continue;

      const { data: sesija } = await sb
        .from('sessions')
        .upsert(
          { user_id: ja.user.id, date: datum, program: 'ppl', day_key: danKey, volume_kg: Math.round(obujam), sets: brojSerija },
          { onConflict: 'user_id,date,day_key' },
        )
        .select('id')
        .maybeSingle();

      if (!sesija) continue;
      await sb.from('sets').delete().eq('session_id', sesija.id);
      await sb.from('sets').insert(redovi.map((r) => ({ ...r, session_id: sesija.id })));
      serija += brojSerija;
    }
  }

  for (const [datum, obroci] of Object.entries(l.hrana ?? {})) {
    const { data: postojeci } = await sb.from('meals').select('id').eq('user_id', ja.user.id).eq('date', datum);
    if (postojeci?.length) continue;
    if (!obroci.length) continue;
    const { error } = await sb.from('meals').insert(
      obroci.map((o) => ({
        user_id: ja.user.id,
        date: datum,
        name: o.ime,
        kcal: o.kcal,
        protein_g: o.p,
        carbs_g: o.u,
        fat_g: o.m,
      })),
    );
    if (!error) obroka += obroci.length;
  }

  revalidatePath('/ljudi');
  revalidatePath('/kalendar');
  return { ok: `Preneseno: ${checkina} check-ina, ${serija} serija, ${obroka} obroka.` };
}

export async function zatraziIzForme(fd: FormData) {
  const r = await zatraziPristup(String(fd.get('kod') ?? ''));
  redirect(`/ljudi?poruka=${encodeURIComponent(r.greska ?? r.ok ?? '')}`);
}

export async function odobriIzForme(fd: FormData) {
  const r = await odobri(String(fd.get('veza') ?? ''));
  redirect(`/ljudi?poruka=${encodeURIComponent(r.greska ?? r.ok ?? '')}`);
}

export async function ukloniIzForme(fd: FormData) {
  const r = await ukloni(String(fd.get('veza') ?? ''));
  redirect(`/ljudi?poruka=${encodeURIComponent(r.greska ?? r.ok ?? '')}`);
}
