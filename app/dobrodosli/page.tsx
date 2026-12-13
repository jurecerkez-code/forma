import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import { imaPodatkeZaCiljeve, profilIzReda } from '@/src/domain/profile';
import { Dobrodosli } from './Dobrodosli';
import { prijevod } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await prijevod()).t.dobrodosli.naslovStranice };
}
export const dynamic = 'force-dynamic';

export default async function Stranica() {
  const user = await currentUser();
  if (!user) redirect('/login');

  const sb = await supabaseServer();
  const { data: red } = await sb
    .from('profiles')
    .select('name, sex, birth_year, height_cm, weight_kg, activity, regime, training_days')
    .eq('id', user.id)
    .maybeSingle();

  const profil = profilIzReda(red, new Date().getFullYear());
  // Gotov profil ne vraca na pocetak: spremanje u drugom koraku osvjezi ovu
  // stranicu, a korisnik treba vidjeti treci korak, ne biti prebacen na Danas.
  const gotov = imaPodatkeZaCiljeve(profil);

  const ime = profil.ime || String(user.user_metadata?.given_name ?? user.user_metadata?.full_name ?? '').split(' ')[0];
  return <Dobrodosli pocetno={{ ...profil, ime, danaTjedno: profil.danaTjedno || 3 }} pocetniKorak={gotov ? 2 : 0} spolPoznat={!!red?.sex} />;
}
