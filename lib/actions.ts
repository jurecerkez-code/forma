'use server';

import { revalidatePath } from 'next/cache';
import { supabaseServer } from '@/lib/supabase/server';
import { profilIzReda, redIzProfila, type ProfilPodaci } from '@/src/domain/profile';

type Lokalno = {
  log?: Record<string, Record<string, Record<string, { kg?: string; reps?: string; gotov?: boolean }[]>>>;
  checkin?: Record<string, { kg?: string; struk?: string; ruka?: string; noga?: string; foto?: string[] }>;
  hrana?: Record<string, { ime: string; kcal: number; p: number; u: number; m: number }[]>;
};

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/** Slike koje jos nisu na racunu (data: URL) ne idu u bazu, samo putanje u storageu. */
const samoPutanje = (foto?: string[]) => (foto ?? []).filter((f) => typeof f === 'string' && f && !f.startsWith('data:'));

/**
 * Prenesi lokalni zapis na racun. Svaki dan ide kroz isti gurni_dan kao i obicna
 * sinkronizacija, pa vrijede iste provjere raspona i program se cita iz kljuca dana.
 * Hrana se ne prepisuje ako na racunu za taj dan vec postoji.
 */
export async function prenesi(paket: string) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: 'Nisi prijavljen.' };

  let l: Lokalno;
  try {
    l = JSON.parse(paket) as Lokalno;
  } catch {
    return { greska: 'Zapisi nisu čitljivi.' };
  }

  let checkina = 0;
  let treninga = 0;
  let obroka = 0;
  let palo = 0;

  for (const [datum, c] of Object.entries(l.checkin ?? {})) {
    if (!DATUM.test(datum)) continue;
    const { error } = await sb.rpc('gurni_dan', {
      p_vrsta: 'checkin',
      p_datum: datum,
      p_podaci: { ...c, foto: samoPutanje(c.foto) },
    });
    if (error) palo += 1;
    else checkina += 1;
  }

  for (const [datum, dani] of Object.entries(l.log ?? {})) {
    if (!DATUM.test(datum)) continue;
    const gotovih = Object.values(dani ?? {}).some((vjezbe) =>
      Object.values(vjezbe ?? {}).some((setovi) => (setovi ?? []).some((s) => s?.gotov)),
    );
    if (!gotovih) continue;
    const { error } = await sb.rpc('gurni_dan', { p_vrsta: 'log', p_datum: datum, p_podaci: dani });
    if (error) palo += 1;
    else treninga += 1;
  }

  for (const [datum, obroci] of Object.entries(l.hrana ?? {})) {
    if (!DATUM.test(datum) || !obroci?.length) continue;
    const { data: postojeci } = await sb.from('meals').select('id').eq('user_id', ja.user.id).eq('date', datum).limit(1);
    if (postojeci?.length) continue;
    const { error } = await sb.rpc('gurni_dan', { p_vrsta: 'hrana', p_datum: datum, p_podaci: obroci });
    if (error) palo += 1;
    else obroka += obroci.length;
  }

  revalidatePath('/kalendar');
  revalidatePath('/nalog');
  const dio = `Preneseno: ${checkina} check-ina, ${treninga} dana treninga, ${obroka} obroka.`;
  return palo ? { ok: `${dio} ${palo} dana nije prošlo provjeru, ostaju samo na uređaju.` } : { ok: dio };
}

export async function spremiProfil(podatak: string): Promise<{ ok: true } | { greska: string }> {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: 'Nisi prijavljen.' };

  let p: ProfilPodaci;
  try {
    p = JSON.parse(podatak) as ProfilPodaci;
  } catch {
    return { greska: 'Profil nije čitljiv.' };
  }

  const red = redIzProfila(p, new Date().getFullYear());
  if (!red) return { greska: 'Provjeri brojeve: godine 10 do 110, visina 100 do 250 cm, težina 30 do 400 kg, 1 do 7 treninga.' };

  const { error } = await sb
    .from('profiles')
    .upsert({ id: ja.user.id, ...red, updated_at: new Date().toISOString() }, { onConflict: 'id' });

  if (error) return { greska: 'Profil nije spremljen. Pokušaj ponovno kad bude mreže.' };
  revalidatePath('/');
  revalidatePath('/nalog');
  return { ok: true };
}

export type Paket = {
  /** Ciji je zapis. Uredjaj ga pamti da tudji lokalni zapis nikad ne ode na krivi racun. */
  korisnik: string;
  /** Profil s racuna; on je izvor istine, uredjaj ga samo cuva za rad bez mreze. */
  profil: ProfilPodaci;
  checkin: Record<string, { kg?: string; struk?: string; ruka?: string; noga?: string; foto?: string[] }>;
  log: Record<string, Record<string, Record<string, { kg: string; reps: string; gotov: boolean }[]>>>;
  hrana: Record<string, { ime: string; kcal: number; p: number; u: number; m: number }[]>;
  izmjene: Record<string, Record<string, string>>;
};

export async function povuciSve(): Promise<Paket | null> {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return null;

  const [{ data: checkini }, { data: sesije }, { data: obroci }, { data: profilRed }] = await Promise.all([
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
    sb
      .from('profiles')
      .select('name, sex, birth_year, height_cm, weight_kg, activity, regime, training_days')
      .eq('id', ja.user.id)
      .maybeSingle(),
  ]);

  const paket: Paket = {
    korisnik: ja.user.id,
    profil: profilIzReda(profilRed, new Date().getFullYear()),
    checkin: {},
    log: {},
    hrana: {},
    izmjene: { checkin: {}, log: {}, hrana: {} },
  };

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
  if (!DATUM.test(datum)) return { greska: 'Datum mora biti YYYY-MM-DD.' };

  let l: unknown;
  try {
    l = JSON.parse(podatak);
  } catch {
    return { greska: 'Zapis nije čitljiv.' };
  }

  const { data, error } = await sb.rpc('gurni_dan', { p_vrsta: vrsta, p_datum: datum, p_podaci: l });
  if (error) return { greska: error.message };
  return { ok: true, ts: data as string };
}

export async function posaljiSliku(datum: string, mjesto: number, slika: string) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: 'Nisi prijavljen.' };

  const base64 = slika.split(',')[1] ?? '';
  const bajtovi = Buffer.from(base64, 'base64');
  if (bajtovi.length > 5 * 1024 * 1024) return { greska: 'Slika je prevelika.' };
  if (bajtovi.length < 1024) return { greska: 'Slika je prazna.' };

  if (!DATUM.test(datum)) return { greska: 'Datum mora biti YYYY-MM-DD.' };
  const mjestoSigurno = Math.max(0, Math.min(5, Math.trunc(mjesto)));
  const putanja = `${ja.user.id}/${datum}-${mjestoSigurno}.jpg`;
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

  const svoje = putanje.filter((p) => typeof p === 'string' && p.startsWith(`${ja.user.id}/`)).slice(0, 60);
  if (!svoje.length) return {} as Record<string, string>;
  const { data } = await sb.storage.from('checkini').createSignedUrls(svoje, 3600);
  const mapa: Record<string, string> = {};
  for (const s of data ?? []) {
    if (s.signedUrl && s.path) mapa[s.path] = s.signedUrl;
  }
  return mapa;
}

// Trening ide na istu vremensku crtu kao Fitbit: jedan red po vjezbi.
export async function zapisiTreningNaVremensku(trening: {
  datum: string;
  kljuc: string;
  od: string;
  do: string;
  vjezbe: { ime: string; od: string; do: string }[];
}) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: 'Nisi prijavljen.' };

  const sekunde = (a: string, b: string) => Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 1000));

  const redovi = trening.vjezbe.length
    ? trening.vjezbe.map((v) => ({
        vanjski_id: `forma:${trening.datum}:${trening.kljuc}:${v.ime}`,
        datum: trening.datum,
        pocetak: v.od,
        kraj: v.do,
        tip: 'strength',
        naziv: v.ime,
        trajanje_s: sekunde(v.od, v.do),
        izvor: 'forma',
      }))
    : [
        {
          vanjski_id: `forma:${trening.datum}:${trening.kljuc}`,
          datum: trening.datum,
          pocetak: trening.od,
          kraj: trening.do,
          tip: 'strength',
          naziv: trening.kljuc,
          trajanje_s: sekunde(trening.od, trening.do),
          izvor: 'forma',
        },
      ];

  const { data, error } = await sb.rpc('uredaji_upisi', { treninzi: redovi });
  if (error) return { greska: error.message };
  revalidatePath('/kardio');
  return { ok: true, redova: data as number };
}
