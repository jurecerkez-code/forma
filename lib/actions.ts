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

export async function spremiProfil(podatak: string) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: 'Nisi prijavljen.' };

  let p: { ime?: string; sex?: string; godina?: number; visinaCm?: number; tezinaKg?: number; aktivnost?: string; rezim?: string; danaTjedno?: number };
  try {
    p = JSON.parse(podatak);
  } catch {
    return { greska: 'Profil nije citljiv.' };
  }

  const { error } = await sb.from('profiles').upsert(
    {
      id: ja.user.id,
      name: p.ime || null,
      sex: p.sex ?? 'male',
      birth_year: p.godina ? new Date().getFullYear() - Number(p.godina) : null,
      height_cm: p.visinaCm ?? null,
      weight_kg: p.tezinaKg ?? null,
      activity: p.aktivnost ?? 'moderate',
      regime: p.rezim ?? 'cut',
      training_days: p.danaTjedno ?? 4,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );

  if (error) return { greska: error.message };
  return { ok: true };
}

export type Paket = {
  checkin: Record<string, { kg?: string; struk?: string; ruka?: string; noga?: string; foto?: string[] }>;
  log: Record<string, Record<string, Record<string, { kg: string; reps: string; gotov: boolean }[]>>>;
  hrana: Record<string, { ime: string; kcal: number; p: number; u: number; m: number }[]>;
  izmjene: Record<string, Record<string, string>>;
};

export async function povuciSve(): Promise<Paket | null> {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return null;

  const [{ data: checkini }, { data: sesije }, { data: obroci }] = await Promise.all([
    sb
      .from('checkins')
      .select('date,weight_kg,waist_cm,arm_cm,thigh_cm,photos,updated_at')
      .eq('user_id', ja.user.id),
    sb.from('sessions').select('date,day_key,updated_at,sets(exercise,set_no,kg,reps)').eq('user_id', ja.user.id),
    sb
      .from('meals')
      .select('date,name,kcal,protein_g,carbs_g,fat_g,updated_at')
      .eq('user_id', ja.user.id)
      .order('id'),
  ]);

  const paket: Paket = { checkin: {}, log: {}, hrana: {}, izmjene: { checkin: {}, log: {}, hrana: {} } };

  for (const c of checkini ?? []) {
    paket.checkin[c.date] = {
      kg: c.weight_kg != null ? String(c.weight_kg) : '',
      struk: c.waist_cm != null ? String(c.waist_cm) : '',
      ruka: c.arm_cm != null ? String(c.arm_cm) : '',
      noga: c.thigh_cm != null ? String(c.thigh_cm) : '',
      foto: (c.photos ?? []) as string[],
    };
    paket.izmjene.checkin[c.date] = c.updated_at;
  }

  for (const s of sesije ?? []) {
    const dan: Record<string, { kg: string; reps: string; gotov: boolean }[]> = {};
    for (const set of (s.sets ?? []) as { exercise: string; set_no: number; kg: number | null; reps: number | null }[]) {
      (dan[set.exercise] ??= [])[set.set_no - 1] = {
        kg: set.kg != null ? String(set.kg) : '',
        reps: set.reps != null ? String(set.reps) : '',
        gotov: true,
      };
    }
    paket.log[s.date] ??= {};
    paket.log[s.date][s.day_key] = dan;
    paket.izmjene.log[`${s.date}|${s.day_key}`] = s.updated_at;
  }

  for (const o of obroci ?? []) {
    (paket.hrana[o.date] ??= []).push({
      ime: o.name,
      kcal: Number(o.kcal) || 0,
      p: Number(o.protein_g) || 0,
      u: Number(o.carbs_g) || 0,
      m: Number(o.fat_g) || 0,
    });
    paket.izmjene.hrana[o.date] = o.updated_at;
  }

  return paket;
}

export async function gurniDan(vrsta: 'checkin' | 'log' | 'hrana', datum: string, podatak: string) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: 'Nisi prijavljen.' };

  let l: unknown;
  try {
    l = JSON.parse(podatak);
  } catch {
    return { greska: 'Zapis nije citljiv.' };
  }

  if (vrsta === 'checkin') {
    const c = l as { kg?: string; struk?: string; ruka?: string; noga?: string; foto?: string[] };
    const { data, error } = await sb
      .from('checkins')
      .upsert(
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
      )
      .select('updated_at')
      .maybeSingle();
    if (error) return { greska: error.message };
    return { ok: true, ts: data?.updated_at ?? new Date().toISOString() };
  }

  if (vrsta === 'hrana') {
    const obroci = l as { ime: string; kcal: number; p: number; u: number; m: number }[];
    await sb.from('meals').delete().eq('user_id', ja.user.id).eq('date', datum);
    if (obroci.length) {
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
      if (error) return { greska: error.message };
    }
    return { ok: true, ts: new Date().toISOString() };
  }

  const dani = l as Record<string, Record<string, { kg: string; reps: string; gotov: boolean }[]>>;
  const kljucevi = Object.keys(dani);

  const { data: postojece } = await sb
    .from('sessions')
    .select('id,day_key')
    .eq('user_id', ja.user.id)
    .eq('date', datum);
  const viska = (postojece ?? []).filter((s) => !kljucevi.includes(s.day_key));
  if (viska.length) {
    await sb.from('sessions').delete().in(
      'id',
      viska.map((s) => s.id),
    );
  }

  for (const [kljuc, vjezbe] of Object.entries(dani)) {
    const [program, ...ostatak] = kljuc.split(':');
    const day_key = ostatak.join(':') || kljuc;

    let obujam = 0;
    let serija = 0;
    const redovi: { exercise: string; set_no: number; kg: number | null; reps: number | null }[] = [];
    for (const [vjezba, setovi] of Object.entries(vjezbe)) {
      setovi.forEach((s, i) => {
        if (!s?.gotov) return;
        const kg = broj(s.kg);
        const reps = broj(s.reps);
        obujam += (kg ?? 0) * (reps ?? 0);
        serija += 1;
        redovi.push({ exercise: vjezba, set_no: i + 1, kg, reps });
      });
    }

    if (serija === 0) {
      const stara = (postojece ?? []).find((s) => s.day_key === kljuc || s.day_key === day_key);
      if (stara) await sb.from('sessions').delete().eq('id', stara.id);
      continue;
    }

    const { data: sesija, error } = await sb
      .from('sessions')
      .upsert(
        {
          user_id: ja.user.id,
          date: datum,
          program: program || 'ppl',
          day_key: kljuc,
          volume_kg: Math.round(obujam),
          sets: serija,
        },
        { onConflict: 'user_id,date,day_key' },
      )
      .select('id')
      .maybeSingle();
    if (error) return { greska: error.message };
    if (!sesija) continue;
    await sb.from('sets').delete().eq('session_id', sesija.id);
    await sb.from('sets').insert(redovi.map((r) => ({ ...r, session_id: sesija.id })));
  }

  return { ok: true, ts: new Date().toISOString() };
}

export async function posaljiSliku(datum: string, mjesto: number, slika: string) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: 'Nisi prijavljen.' };

  const base64 = slika.split(',')[1] ?? '';
  const bajtovi = Buffer.from(base64, 'base64');
  if (bajtovi.length > 5 * 1024 * 1024) return { greska: 'Slika je prevelika.' };

  const putanja = `${ja.user.id}/${datum}-${mjesto}.jpg`;
  const { error } = await sb.storage.from('checkini').upload(putanja, bajtovi, {
    contentType: 'image/jpeg',
    upsert: true,
  });
  if (error) return { greska: error.message };
  return { putanja };
}

export async function potpisiSlike(putanje: string[]) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user || putanje.length === 0) return {} as Record<string, string>;

  const { data } = await sb.storage.from('checkini').createSignedUrls(putanje, 3600);
  const mapa: Record<string, string> = {};
  for (const s of data ?? []) {
    if (s.signedUrl && s.path) mapa[s.path] = s.signedUrl;
  }
  return mapa;
}
