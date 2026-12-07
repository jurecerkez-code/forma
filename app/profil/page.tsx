import type { Metadata } from 'next';
import { Nav } from '@/lib/Nav';
import { ProfilForma } from '@/lib/ProfilForma';
import { Kljuc } from '@/app/kljuc/Kljuc';
import { sinhronizuj, odvezi } from '@/lib/zdravlje-akcije';
import { Odjava } from '@/lib/Odjava';
import { ObrisiRacun } from '@/lib/ObrisiRacun';
import { GreskaPodataka } from '@/lib/GreskaPodataka';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import { profilIzReda } from '@/src/domain/profile';
import { VEZA_ISTEKLA } from '@/lib/health';

export const metadata: Metadata = { title: 'Profil · Forma' };

// Poruke nakon povratka s Googlea ili akcije na Fitbit vezi.
const PORUKE_VEZE: Record<string, string> = {
  ok: 'Fitbit je povezan i prvih 30 dana je povučeno.',
  povuceno: 'Podaci su povučeni.',
  odvezano: 'Fitbit je odvezan. Povučeni podaci ostaju.',
  odbijeno: 'Google pristup nije odobren, ništa nije promijenjeno.',
  state: 'Povezivanje je isteklo ili nije s ovog uređaja. Pokušaj ponovno.',
  sesija: 'Povezivanje je počelo s drugim računom. Prijavi se istim računom i pokušaj ponovno.',
  greska: 'Povezivanje nije uspjelo. Pokušaj ponovno za minutu.',
  nema_kljuca: 'Fitbit veza nije postavljena na serveru, nedostaje ključ za Google.',
};
export const dynamic = 'force-dynamic';

const datum = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString('hr-HR', { dateStyle: 'short', timeStyle: 'short' }) : null;

const datumDana = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' }) : null;

export default async function Profil({ searchParams }: { searchParams: Promise<{ veza?: string }> }) {
  const { veza: povratak } = await searchParams;
  const porukaVeze = povratak ? PORUKE_VEZE[povratak] : null;
  const user = await currentUser();
  if (!user) return null;

  const supabase = await supabaseServer();
  const [{ data: profil, error: g1 }, { data: stanje, error: g2 }, { data: kljucevi, error: g3 }] = await Promise.all([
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
  const doIsteka = veza?.osvjezi_istjece ? Date.parse(veza.osvjezi_istjece) - Date.now() : null;
  // Istekla veza se vidi po gresci osvjezavanja ili po datumu koji je Google poslao.
  const istekla = veza ? veza.zadnja_greska === VEZA_ISTEKLA || (doIsteka !== null && doIsteka <= 0) : false;
  const osvjeziUskoro = !istekla && doIsteka !== null && doIsteka < 3 * 86_400_000;

  const pocetno = profilIzReda(profil, new Date().getFullYear());

  return (
    <main className="stranica">
      <Nav />
      <GreskaPodataka greske={[g1, g2, g3]} />

      <header className="mt-8">
        <h1 className="naslov">Profil</h1>
        <p className="mt-2 text-sm text-muted">
          {ime}, {user.email}. Tvoji podaci su vidljivi samo tebi.
        </p>
      </header>

      {porukaVeze ? (
        <p role="status" className="mt-6 rounded-sm border border-edge px-4 py-3 text-sm">
          {porukaVeze}
        </p>
      ) : null}

      <section aria-labelledby="tijelo" className="sekcija">
        <h2 id="tijelo" className="text-base font-semibold">
          Tijelo i cilj
        </h2>
        <p className="mt-1 text-sm text-muted">Iz ovih brojeva motor računa kalorije i makronutrijente.</p>
        <ProfilForma pocetno={pocetno} />
      </section>

      <section aria-labelledby="fitbit" className="sekcija">
        <h2 id="fitbit" className="text-base font-semibold">
          Fitbit
        </h2>
        {veza ? (
          <>
            <p className="mt-1 text-sm text-muted">
              Povezano. San, HRV, puls u miru, koraci, kalorije, kardio zone i treninzi dolaze sami, jednom dnevno.
            </p>
            <dl className="mt-3 space-y-1 text-sm">
              <div className="flex gap-2">
                <dt className="text-muted">Zadnje povlačenje:</dt>
                <dd>{datum(veza.zadnji_sync) ?? 'još nije bilo'}</dd>
              </div>
              {veza.osvjezi_istjece ? (
                <div className="flex gap-2">
                  <dt className="text-muted">Veza vrijedi do:</dt>
                  <dd>{datumDana(veza.osvjezi_istjece)}</dd>
                </div>
              ) : null}
            </dl>
            {istekla ? (
              <>
                <p role="alert" className="mt-3 text-sm">
                  Veza s Googleom je istekla ili je opozvana. Podaci s Fitbita ne dolaze dok je ne obnoviš; sve povučeno
                  ostaje.
                </p>
                <a href="/api/zdravlje/povezi" className="gumb-glavni mt-3">
                  Poveži ponovno
                </a>
              </>
            ) : osvjeziUskoro ? (
              <p className="mt-2 text-sm">
                Veza istječe za {Math.max(1, Math.ceil((doIsteka ?? 0) / 86_400_000))} dana.{' '}
                <a href="/api/zdravlje/povezi" className="underline">
                  Obnovi je sad
                </a>
                , traje minutu.
              </p>
            ) : veza.zadnja_greska ? (
              <p role="alert" className="mt-2 text-sm">
                Zadnje povlačenje nije uspjelo: {veza.zadnja_greska}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-3">
              <form action={sinhronizuj}>
                <button type="submit" className="gumb-sporedni">
                  Povuci sad
                </button>
              </form>
              <form action={odvezi}>
                <button type="submit" className="gumb-sporedni text-muted">
                  Odveži Fitbit
                </button>
              </form>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">
              Poveži Google račun i Forma sama povlači san, puls, korake i treninge s Fitbita. Bez veze nema ocjene
              spremnosti ni kardio zona.
            </p>
            <a href="/api/zdravlje/povezi" className="gumb-glavni mt-4">
              Poveži Fitbit
            </a>
          </>
        )}
      </section>

      <section aria-labelledby="ai" className="sekcija">
        <h2 id="ai" className="text-base font-semibold">
          AI pristup
        </h2>
        <p className="mt-1 text-sm text-muted">
          Ključ pušta tvoj AI da čita tvoje podatke iz Forme. Samo čita, ništa ne mijenja.
        </p>
        <p className="mt-2 break-all text-sm">
          <span className="text-muted">MCP adresa: </span>
          <code>https://forma-five-beryl.vercel.app/api/mcp</code>
        </p>
        <Kljuc kljucevi={lista} />
      </section>

      <section aria-labelledby="podaci" className="sekcija">
        <h2 id="podaci" className="text-base font-semibold">
          Tvoji podaci
        </h2>
        <p className="mt-1 text-sm text-muted">
          Sve što Forma čuva o tebi, u jednoj JSON datoteci: profil, treninzi, obroci, check-ini, podaci s Fitbita i
          linkovi na slike.
        </p>
        <a href="/api/izvoz" download className="gumb-sporedni mt-3">
          Preuzmi sve podatke
        </a>
        <ObrisiRacun />
      </section>

      <section aria-labelledby="odjava" className="sekcija">
        <h2 id="odjava" className="sr-only">
          Odjava
        </h2>
        <p className="text-sm text-muted">Odjava briše zapise i spremljene stranice s ovog uređaja. Na računu sve ostaje.</p>
        <Odjava className="gumb-sporedni mt-3" />
      </section>
    </main>
  );
}
