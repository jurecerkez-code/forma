'use server';

import { opozoviGoogle } from '@/lib/opoziv';
import { ocistiNutrijente } from '@/src/domain/obrok';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { KOLACIC_JEZIKA, jeJezik } from '@/src/domain/jezik';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { profilIzReda, redIzProfila, type ProfilPodaci } from '@/src/domain/profile';
import type { DanPromjena } from '@/src/domain/spajanje';
import { ocistiJela } from '@/src/domain/jela';
import { prijevod } from '@/lib/i18n/server';
import type { Poruke } from '@/lib/i18n/poruke';

/** Poruka o gresci na jeziku korisnika (kolacic, pa preglednik). */
async function greska(k: keyof Poruke['greske']): Promise<string> {
  return (await prijevod()).t.greske[k];
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Promijeni jezik: odmah u kolacicu (radi i prije prijave) i na racunu kad je
 * korisnik prijavljen, da ga odjava i drugi uredjaj ne izgube.
 */
export async function postaviJezik(j: string): Promise<{ ok: true; naRacunu: boolean } | { greska: string }> {
  if (!jeJezik(j)) return { greska: await greska('jezik') };
  (await cookies()).set(KOLACIC_JEZIKA, j, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', secure: true });
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  let naRacunu = false;
  if (ja.user) {
    const { error } = await sb.from('profiles').update({ jezik: j }).eq('id', ja.user.id);
    naRacunu = !error;
  }
  revalidatePath('/', 'layout');
  return { ok: true, naRacunu };
}

export async function spremiProfil(podatak: string): Promise<{ ok: true } | { greska: string }> {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: await greska('prijava') };

  let p: ProfilPodaci;
  try {
    p = JSON.parse(podatak) as ProfilPodaci;
  } catch {
    return { greska: await greska('profilCitljiv') };
  }

  const red = redIzProfila(p, new Date().getFullYear());
  if (!red) return { greska: await greska('profilBrojevi') };

  const { error } = await sb
    .from('profiles')
    .upsert({ id: ja.user.id, ...red, updated_at: new Date().toISOString() }, { onConflict: 'id' });

  if (error) return { greska: await greska('profilNijeSpremljen') };
  revalidatePath('/');
  revalidatePath('/profil');
  return { ok: true };
}

export type Kursor = { ts: string; vrsta: string; datum: string };

export type Paket = {
  /** Ciji je zapis. Uredjaj ga pamti da tudji lokalni zapis nikad ne ode na krivi racun. */
  korisnik: string;
  /** Profil s racuna; on je izvor istine, uredjaj ga samo cuva za rad bez mreze. Samo na prvoj stranici. */
  profil: ProfilPodaci | null;
  /** Vlastiti program s racuna i kad je zadnji put promijenjen. Samo na prvoj stranici. */
  vlastiti: { program: unknown; ts: string } | null;
  /** Vlastita jela s racuna i kad su zadnji put promijenjena. Samo na prvoj stranici. */
  jela?: { jela: unknown; ts: string } | null;
  dani: DanPromjena[];
  /** Gdje sljedeca stranica pocinje. Null kad baza jos nema promjene (prije migracije 0014). */
  kursor: Kursor | null;
  jos: boolean;
};

const STRANICA = 200;
const REDOVA = 1000;

/** Sve stranice jednog upita; Supabase bez stranica tiho vrati najvise 1000 redova. */
async function sveStranice<T>(upit: (od: number, doReda: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const svi: T[] = [];
  for (let od = 0; ; od += REDOVA) {
    const { data, error } = await upit(od, od + REDOVA - 1);
    if (error) throw new Error(error.message);
    svi.push(...(data ?? []));
    if (!data || data.length < REDOVA) return svi;
  }
}

/**
 * Stari put, dok migracija 0014 nije pokrenuta: cijela povijest, ali po stranicama,
 * pa nijedan obrok ne ostane izvan limita.
 */
async function sviDani(sb: Awaited<ReturnType<typeof supabaseServer>>, korisnik: string): Promise<DanPromjena[]> {
  const [checkini, sesije, obroci] = await Promise.all([
    sveStranice<{ date: string; weight_kg: number | null; waist_cm: number | null; arm_cm: number | null; thigh_cm: number | null; photos: string[] | null; updated_at: string }>((od, doReda) =>
      sb.from('checkins').select('date,weight_kg,waist_cm,arm_cm,thigh_cm,photos,updated_at').eq('user_id', korisnik).order('date').range(od, doReda),
    ),
    sveStranice<{ id: string; date: string; day_key: string; updated_at: string; sets: { exercise: string; set_no: number; kg: number | null; reps: number | null }[] }>((od, doReda) =>
      sb.from('sessions').select('id,date,day_key,updated_at,sets(exercise,set_no,kg,reps)').eq('user_id', korisnik).order('id').range(od, doReda),
    ),
    sveStranice<{ id: number; date: string; name: string; kcal: number; protein_g: number; carbs_g: number; fat_g: number; updated_at: string }>((od, doReda) =>
      sb.from('meals').select('id,date,name,kcal,protein_g,carbs_g,fat_g,updated_at').eq('user_id', korisnik).order('id').range(od, doReda),
    ),
  ]);

  const dani: DanPromjena[] = [];
  for (const c of checkini) {
    dani.push({
      vrsta: 'checkin',
      datum: c.date,
      ts: c.updated_at,
      sadrzaj: { kg: c.weight_kg, struk: c.waist_cm, ruka: c.arm_cm, noga: c.thigh_cm, foto: c.photos ?? [] },
    });
  }

  const treninzi = new Map<string, { ts: string; sadrzaj: Record<string, Record<string, unknown[]>> }>();
  for (const s of sesije) {
    const dan = treninzi.get(s.date) ?? { ts: s.updated_at, sadrzaj: {} };
    if (s.updated_at > dan.ts) dan.ts = s.updated_at;
    const vjezbe: Record<string, unknown[]> = {};
    for (const t of s.sets ?? []) (vjezbe[t.exercise] ??= []).push(t);
    dan.sadrzaj[s.day_key] = vjezbe;
    treninzi.set(s.date, dan);
  }
  for (const [datum, d] of treninzi) dani.push({ vrsta: 'log', datum, ts: d.ts, sadrzaj: d.sadrzaj });

  const hrana = new Map<string, { ts: string; sadrzaj: unknown[] }>();
  for (const o of obroci) {
    const dan = hrana.get(o.date) ?? { ts: o.updated_at, sadrzaj: [] };
    if (o.updated_at > dan.ts) dan.ts = o.updated_at;
    dan.sadrzaj.push({ ime: o.name, kcal: o.kcal, p: o.protein_g, u: o.carbs_g, m: o.fat_g });
    hrana.set(o.date, dan);
  }
  for (const [datum, d] of hrana) dani.push({ vrsta: 'hrana', datum, ts: d.ts, sadrzaj: d.sadrzaj });

  return dani;
}

/**
 * Jedna stranica promjena od kursora. Uredjaj zove dok jos === true.
 * Na prvoj stranici (sProfilom) vraca i profil i vlastiti program.
 */
export async function povuciPromjene(kursor: Kursor | null, sProfilom: boolean): Promise<Paket | null> {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return null;

  let profil: ProfilPodaci | null = null;
  let vlastiti: Paket['vlastiti'] = null;
  let jela: Paket['jela'] = null;
  if (sProfilom) {
    const [{ data: red }, vl, je] = await Promise.all([
      sb
        .from('profiles')
        .select('name, sex, birth_year, height_cm, weight_kg, activity, regime, training_days')
        .eq('id', ja.user.id)
        .maybeSingle(),
      // Odvojeno, jer stupac stize tek s migracijom 0014; bez nje ostatak radi.
      sb.from('profiles').select('vlastiti, vlastiti_updated_at').eq('id', ja.user.id).maybeSingle(),
      // Jela stizu s migracijom 0017; bez nje ostaju samo na uredjaju.
      sb.from('profiles').select('jela, jela_updated_at').eq('id', ja.user.id).maybeSingle(),
    ]);
    profil = profilIzReda(red, new Date().getFullYear());
    const v = vl.data as { vlastiti: unknown; vlastiti_updated_at: string | null } | null;
    if (!vl.error && v?.vlastiti && v.vlastiti_updated_at) vlastiti = { program: v.vlastiti, ts: v.vlastiti_updated_at };
    const jr = je.data as { jela: unknown; jela_updated_at: string | null } | null;
    if (!je.error && jr?.jela && jr.jela_updated_at) jela = { jela: jr.jela, ts: jr.jela_updated_at };
  }

  const { data, error } = await sb.rpc('promjene', {
    p_ts: kursor?.ts ?? null,
    p_vrsta: kursor?.vrsta ?? null,
    p_datum: kursor?.datum ?? null,
    p_limit: STRANICA,
  });

  if (error) {
    // Funkcija promjene jos ne postoji: cijela povijest po stranicama, bez kursora.
    if (error.code === 'PGRST202' || /promjene/.test(error.message)) {
      const dani = await sviDani(sb, ja.user.id);
      return { korisnik: ja.user.id, profil, vlastiti, jela, dani, kursor: null, jos: false };
    }
    throw new Error(error.message);
  }

  const dani = (data ?? []) as DanPromjena[];
  const zadnji = dani[dani.length - 1];
  return {
    korisnik: ja.user.id,
    profil,
    vlastiti,
    jela,
    dani,
    kursor: zadnji ? { ts: zadnji.ts, vrsta: zadnji.vrsta, datum: zadnji.datum } : kursor,
    jos: dani.length === STRANICA,
  };
}

/** Vlastiti program na racun. Vraca vrijeme promjene ili gresku; uredjaj ga cuva i bez ovoga. */
export async function spremiVlastiti(podatak: string): Promise<{ ts: string } | { greska: string }> {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: await greska('prijava') };

  let program: { days?: unknown };
  try {
    program = JSON.parse(podatak);
  } catch {
    return { greska: await greska('programCitljiv') };
  }
  const dani = Array.isArray(program?.days) ? program.days : [];
  if (dani.length > 7) return { greska: await greska('program7') };
  if (podatak.length > 32_000) return { greska: await greska('programVelik') };

  const ts = new Date().toISOString();
  const { error } = await sb
    .from('profiles')
    .update({ vlastiti: { days: dani }, vlastiti_updated_at: ts })
    .eq('id', ja.user.id);
  if (error) return { greska: await greska('programUredaj') };
  return { ts };
}

/** Vlastita jela na racun, cijeli popis odjednom. Uredjaj ih cuva i bez ovoga. */
export async function spremiJela(podatak: string): Promise<{ ts: string } | { greska: string }> {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: await greska('prijava') };
  if (podatak.length > 250_000) return { greska: await greska('jelaVelika') };

  let ulaz: unknown;
  try {
    ulaz = JSON.parse(podatak);
  } catch {
    return { greska: await greska('zapisCitljiv') };
  }
  const jela = ocistiJela(ulaz);
  const ts = new Date().toISOString();
  const { error } = await sb.from('profiles').update({ jela: { jela }, jela_updated_at: ts }).eq('id', ja.user.id);
  if (error) return { greska: await greska('jelaUredaj') };
  return { ts };
}

export async function gurniDan(vrsta: 'checkin' | 'log' | 'hrana', datum: string, podatak: string) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: await greska('prijava') };
  if (!DATUM.test(datum)) return { greska: await greska('datum') };

  let l: unknown;
  try {
    l = JSON.parse(podatak);
  } catch {
    return { greska: await greska('zapisCitljiv') };
  }

  const { data, error } = await sb.rpc('gurni_dan', { p_vrsta: vrsta, p_datum: datum, p_podaci: l });
  if (error) return { greska: error.message };
  return { ok: true, ts: data as string };
}

export async function posaljiSliku(datum: string, mjesto: number, slika: string) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: await greska('prijava') };

  const base64 = slika.split(',')[1] ?? '';
  const bajtovi = Buffer.from(base64, 'base64');
  if (bajtovi.length > 5 * 1024 * 1024) return { greska: await greska('slikaVelika') };
  if (bajtovi.length < 1024) return { greska: await greska('slikaPrazna') };

  if (!DATUM.test(datum)) return { greska: await greska('datum') };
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
  if (!ja.user) return { greska: await greska('prijava') };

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

  // Vjezba otvorena i zatvorena bez rada (0 s) nije trening; ne ide na vremensku crtu.
  const sRadom = redovi.filter((r) => r.trajanje_s > 0);
  if (!sRadom.length) return { ok: true, redova: 0 };

  const { data, error } = await sb.rpc('uredaji_upisi', { treninzi: sRadom });
  if (error) return { greska: error.message };
  revalidatePath('/kardio');
  return { ok: true, redova: data as number };
}

/**
 * Brise trening s vremenske crte (Kardio, Zadnji trening) kad ga korisnik
 * obrise u Treningu. Samo vlastiti redovi koje je napisala Forma za taj dan i dan programa.
 */
export async function obrisiTreningSVremenske(datum: string, kljuc: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || !kljuc || kljuc.length > 80) return { greska: await greska('trening') };
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: await greska('prijava') };

  // Korisnik ne smije sam pisati u uredaji_treninzi, pa brise server, i to samo njegove redove.
  const klijent = supabaseAdmin() ?? sb;
  const { data: redovi, error } = await klijent
    .from('uredaji_treninzi')
    .select('id, vanjski_id')
    .eq('user_id', ja.user.id)
    .eq('izvor', 'forma')
    .eq('datum', datum);
  if (error) return { greska: error.message };

  const id = `forma:${datum}:${kljuc}`;
  const ids = (redovi ?? [])
    .filter((r: { vanjski_id: string | null }) => r.vanjski_id === id || r.vanjski_id?.startsWith(`${id}:`))
    .map((r: { id: string | number }) => r.id);
  if (ids.length) {
    const { error: e } = await klijent.from('uredaji_treninzi').delete().eq('user_id', ja.user.id).in('id', ids);
    if (e) return { greska: e.message };
  }
  revalidatePath('/');
  revalidatePath('/kardio');
  return { ok: true, obrisano: ids.length };
}

/** Brise slike check-ina iz storagea. Samo vlastite, putanja pocinje id-om korisnika. */
export async function obrisiSlike(putanje: string[]) {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: await greska('prijava') };
  const svoje = putanje.filter((p) => typeof p === 'string' && p.startsWith(`${ja.user.id}/`)).slice(0, 20);
  if (!svoje.length) return { ok: true };
  const { error } = await sb.storage.from('checkini').remove(svoje);
  return error ? { greska: error.message } : { ok: true };
}

/** Proizvod kojeg nema u Open Food Factsu, upisan s deklaracije. Vidi ga samo ovaj korisnik. */
export async function spremiMojProizvod(barkod: string, naziv: string, nutrijenti: string): Promise<{ ok: true } | { greska: string }> {
  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: await greska('prijava') };
  const kod = barkod.replace(/\D/g, '');
  if (!/^\d{6,14}$/.test(kod)) return { greska: await greska('barkod') };
  const ime = naziv.trim().slice(0, 200);
  if (!ime) return { greska: await greska('nazivProizvoda') };

  let n: Record<string, number> | undefined;
  try {
    n = ocistiNutrijente(JSON.parse(nutrijenti));
  } catch {
    n = undefined;
  }
  if (!n || n.kcal === undefined) return { greska: await greska('kalorije100') };

  const { error } = await sb
    .from('moji_proizvodi')
    .upsert({ user_id: ja.user.id, barkod: kod, naziv: ime, nutrijenti: n, azurirano: new Date().toISOString() });
  if (error) return { greska: await greska('proizvodUredaj') };
  return { ok: true };
}

/**
 * Brise racun i sve podatke. Redom: slike iz storagea, opoziv Google veze,
 * pa red u auth.users, za kojim kaskadno nestaje sve ostalo (migracija 0015).
 * Potvrda je rijec OBRIŠI, s kvacicom ili bez, da se ne obrise slucajnim dodirom.
 */
export async function obrisiRacun(potvrda: string): Promise<{ ok: true } | { greska: string }> {
  const rijec = potvrda.trim().toUpperCase().replace('Š', 'S');
  if (rijec !== 'OBRISI' && rijec !== 'DELETE') return { greska: await greska('potvrda') };

  const sb = await supabaseServer();
  const { data: ja } = await sb.auth.getUser();
  if (!ja.user) return { greska: await greska('prijava') };
  const uid = ja.user.id;

  // Slike su u mapi korisnika; brisu se u komadima dok mapa ne ostane prazna.
  for (let krug = 0; krug < 50; krug++) {
    const { data: datoteke, error } = await sb.storage.from('checkini').list(uid, { limit: 100 });
    if (error) return { greska: await greska('slikeBrisanje') };
    if (!datoteke?.length) break;
    const { error: e2 } = await sb.storage.from('checkini').remove(datoteke.map((f) => `${uid}/${f.name}`));
    if (e2) return { greska: await greska('slikeBrisanje') };
    if (datoteke.length < 100) break;
  }

  // Google pristup se opoziva, da token ne ostane valjan nakon brisanja. Ne smije zaustaviti brisanje.
  await opozoviGoogle(sb);

  const { error } = await sb.rpc('obrisi_racun');
  if (error) {
    // Prije migracije 0015 funkcije nema; tada brise admin API ako je kljuc postavljen.
    const admin = supabaseAdmin();
    if (!admin) return { greska: await greska('brisanjeServer') };
    const r = await admin.auth.admin.deleteUser(uid);
    if (r.error) return { greska: await greska('brisanjeRacuna') };
  }

  await sb.auth.signOut().catch(() => undefined);
  return { ok: true };
}
