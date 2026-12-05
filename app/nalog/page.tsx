import type { Metadata } from 'next';
import { Nav } from '@/lib/Nav';
import { ProfilForma } from '@/lib/ProfilForma';
import { Kljuc } from '@/app/kljuc/Kljuc';
import { sinhronizuj, odvezi } from '@/lib/zdravlje-akcije';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import type { Profil } from '@/lib/profil';

export const metadata: Metadata = { title: 'Nalog - Forma' };
export const dynamic = 'force-dynamic';

const datum = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString('hr-HR', { dateStyle: 'short', timeStyle: 'short' }) : null;

const datumDana = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' }) : null;

export default async function Nalog() {
  const user = await currentUser();
  if (!user) return null;

  const supabase = await supabaseServer();
  const [{ data: profil }, { data: stanje }, { data: kljucevi }] = await Promise.all([
    supabase
      .from('profiles')
      .select('name, sex, birth_year, height_cm, weight_kg, activity, regime, training_days')
      .eq('id', user.id)
      .maybeSingle(),
    supabase.rpc('veza_stanje'),
    supabase.rpc('api_kljucevi_lista'),
  ]);

  const veza = (stanje ?? null) as {
    zadnji_sync: string | null;
    zadnja_greska: string | null;
    osvjezi_istjece: string | null;
  } | null;
  const lista = (kljucevi ?? []) as {
    id: string;
    naziv: string;
    prefiks: string;
    created_at: string;
    zadnji_put: string | null;
    opozvan: boolean;
  }[];

  const ime = profil?.name ?? user.email?.split('@')[0] ?? 'ti';
  const osvjeziUskoro = veza?.osvjezi_istjece
    ? Date.parse(veza.osvjezi_istjece) - Date.now() < 3 * 86_400_000
    : false;

  const pocetno: Profil = {
    ime: profil?.name ?? '',
    sex: (profil?.sex as 'male' | 'female') ?? 'male',
    godina: profil?.birth_year ? new Date().getUTCFullYear() - profil.birth_year : 0,
    visinaCm: Number(profil?.height_cm ?? 0),
    tezinaKg: Number(profil?.weight_kg ?? 0),
    aktivnost: (profil?.activity ?? 'moderate') as Profil['aktivnost'],
    rezim: (profil?.regime ?? 'maintain') as Profil['rezim'],
    danaTjedno: profil?.training_days ?? 4,
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-6 py-10 sm:px-8 sm:py-14">
      <Nav />

      <header className="mt-10">
        <h1 className="text-3xl font-semibold tracking-tight">Nalog</h1>
        <p className="mt-2 text-sm text-muted">
          {ime}, {user.email}
        </p>
      </header>

      <section className="mt-10">
        <h2 className="border-t border-line pt-5 text-sm font-medium">Tijelo i ciljevi</h2>
        <p className="mt-2 text-sm text-muted">Iz ovih brojeva računam kalorije i makronutrijente.</p>
        <ProfilForma pocetno={pocetno} />
      </section>

      <section className="mt-10">
        <h2 className="border-t border-line pt-5 text-sm font-medium">Fitbit</h2>
        {veza ? (
          <>
            <p className="mt-2 text-sm text-muted">
              Povezano. San, HRV, puls u miru, koraci, kalorije, kardio zone i treninzi dolaze sami.
            </p>
            <p className="mt-1 text-sm text-muted">Zadnje povlačenje: {datum(veza.zadnji_sync) ?? 'još nije bilo'}</p>
            {veza.osvjezi_istjece ? (
              <p className="mt-1 text-sm text-muted">Veza vrijedi do {datumDana(veza.osvjezi_istjece)}</p>
            ) : null}
            {osvjeziUskoro ? (
              <p className="mt-1 text-sm">Obnovi vezu prije isteka, Google u testnom načinu daje 7 dana.</p>
            ) : null}
            {veza.zadnja_greska ? <p className="mt-1 text-sm">Greška: {veza.zadnja_greska}</p> : null}
            <div className="mt-4 flex gap-4 text-sm">
              <form action={sinhronizuj}>
                <button type="submit" className="underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc">
                  Povuci sad
                </button>
              </form>
              <form action={odvezi}>
                <button type="submit" className="text-muted underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc">
                  Odvezi
                </button>
              </form>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              Poveži Google račun i Forma sama povlači sve što Fitbit Air izmjeri. Bez veze nema spremnosti ni zona.
            </p>
            <a
              href="/api/zdravlje/povezi"
              className="mt-4 inline-block rounded-sm bg-ink px-4 py-2 text-sm text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc"
            >
              Poveži Google Health
            </a>
          </>
        )}
      </section>

      <section className="mt-10">
        <h2 className="border-t border-line pt-5 text-sm font-medium">AI pristup</h2>
        <p className="mt-2 text-sm text-muted">
          Ključ pušta tvoj AI da čita podatke iz Forme. Samo čita, ništa ne mijenja. MCP adresa je
          https://forma-five-beryl.vercel.app/api/mcp, zaglavlje Authorization: Bearer ključ.
        </p>
        <Kljuc kljucevi={lista} />
      </section>

      <section className="mt-10">
        <h2 className="border-t border-line pt-5 text-sm font-medium">Dijeljenje</h2>
        <p className="mt-2 text-sm text-muted">
          Osoba s kodom ti pošalje zahtjev, ti odobriš, i od tada vidite jedno drugo. Tvoji podaci ostaju tvoji.
        </p>
        <a href="/ljudi" className="mt-3 inline-block text-sm underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc">
          Ljudi i zahtjevi
        </a>
      </section>

      <form action="/auth/signout" method="post" className="mt-auto pt-10">
        <button type="submit" className="text-sm text-muted underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc">
          Odjava
        </button>
      </form>
    </main>
  );
}
