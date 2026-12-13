import { IzborJezika } from '@/lib/IzborJezika';
import { prijevod } from '@/lib/i18n/server';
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
import { CircleAlert, CircleCheck, Download, KeyRound, Languages, PersonStanding, RefreshCw, ShieldCheck, Watch } from 'lucide-react';
import { Gumb, GumbVeza, Kartica, Podaci, Podatak, Zaglavlje } from '@/lib/ui';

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

  const tj = (await prijevod()).t.jezik;
  const inicijal = (profil?.name ?? user.email ?? '?').trim().charAt(0).toUpperCase();

  return (
    <main className="stranica">
      <Nav />
      <GreskaPodataka greske={[g1, g2, g3]} />

      <Zaglavlje naslov="Profil" />

      <div className="kartica flex items-center gap-4">
        <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-acc-fill text-[1.5rem] font-semibold text-na-acc">
          {inicijal}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[1.1875rem] font-semibold">{ime}</p>
          <p className="truncate text-[0.9375rem] text-muted">{user.email}</p>
          <p className="mt-0.5 text-[0.8125rem] text-muted">Tvoji podaci su vidljivi samo tebi.</p>
        </div>
      </div>

      {porukaVeze ? (
        <p role="status" className="kartica flex items-start gap-3 text-[0.9375rem]">
          <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-acc" strokeWidth={2.2} />
          {porukaVeze}
        </p>
      ) : null}

      <Kartica id="jezik" naslov={tj.naslov} ikona={Languages}>
        <IzborJezika />
        <p className="mt-2 text-[0.8125rem] text-muted">{tj.opis}</p>
      </Kartica>

      <Kartica id="tijelo" naslov="Tijelo i cilj" kategorija="tijelo" ikona={PersonStanding}>
        <p className="text-[0.9375rem] text-muted">Iz ovih brojeva motor računa kalorije i makronutrijente.</p>
        <ProfilForma pocetno={pocetno} />
      </Kartica>

      <Kartica
        id="fitbit"
        naslov="Fitbit"
        kategorija="srce"
        ikona={Watch}
        desno={veza ? (istekla ? 'veza istekla' : 'povezano') : 'nije povezano'}
      >
        {veza ? (
          <>
            <p className="text-[0.9375rem] text-muted">
              Povezano. San, HRV, puls u miru, koraci, kalorije, kardio zone i treninzi dolaze sami, jednom dnevno.
            </p>
            <Podaci className="mt-4 border-t border-line pt-3">
              <Podatak naziv="Zadnje povlačenje" vrijednost={<span className="text-[1rem]">{datum(veza.zadnji_sync) ?? 'još nije bilo'}</span>} />
              {veza.osvjezi_istjece ? (
                <Podatak naziv="Veza vrijedi do" vrijednost={<span className="text-[1rem]">{datumDana(veza.osvjezi_istjece)}</span>} />
              ) : null}
            </Podaci>
            {istekla ? (
              <div className="panel mt-4">
                <p role="alert" className="flex items-start gap-2 text-[0.9375rem]">
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-opasno" strokeWidth={2.2} />
                  Veza s Googleom je istekla ili je opozvana. Podaci s Fitbita ne dolaze dok je ne obnoviš; sve povučeno
                  ostaje.
                </p>
                <GumbVeza href="/api/zdravlje/povezi" sirina="puna" className="mt-3">
                  Poveži ponovno
                </GumbVeza>
              </div>
            ) : osvjeziUskoro ? (
              <p className="panel mt-4 text-[0.9375rem]">
                Veza istječe za {Math.max(1, Math.ceil((doIsteka ?? 0) / 86_400_000))} dana.{' '}
                <a href="/api/zdravlje/povezi" className="font-medium text-acc">
                  Obnovi je sad
                </a>
                , traje minutu.
              </p>
            ) : veza.zadnja_greska ? (
              <p role="alert" className="panel mt-4 text-[0.9375rem]">
                Zadnje povlačenje nije uspjelo: {veza.zadnja_greska}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <form action={sinhronizuj}>
                <Gumb type="submit" varijanta="sporedni" ikona={RefreshCw}>
                  Povuci sad
                </Gumb>
              </form>
              <form action={odvezi}>
                <Gumb type="submit" varijanta="tekst" className="text-opasno">
                  Odveži Fitbit
                </Gumb>
              </form>
            </div>
          </>
        ) : (
          <>
            <p className="text-[0.9375rem] text-muted">
              Poveži Google račun i Forma sama povlači san, puls, korake i treninge s Fitbita. Bez veze nema ocjene
              spremnosti ni kardio zona.
            </p>
            <GumbVeza href="/api/zdravlje/povezi" sirina="puna" className="mt-4">
              Poveži Fitbit
            </GumbVeza>
          </>
        )}
      </Kartica>

      <Kartica id="ai" naslov="AI pristup" ikona={KeyRound}>
        <p className="text-[0.9375rem] text-muted">
          Ključ pušta tvoj AI da čita tvoje podatke iz Forme. Samo čita, ništa ne mijenja.
        </p>
        <p className="panel mt-3 break-all text-[0.9375rem]">
          <span className="text-muted">MCP adresa: </span>
          <code>https://forma-five-beryl.vercel.app/api/mcp</code>
        </p>
        <Kljuc kljucevi={lista} />
      </Kartica>

      <Kartica id="podaci" naslov="Tvoji podaci" ikona={ShieldCheck}>
        <p className="text-[0.9375rem] text-muted">
          Sve što Forma čuva o tebi, u jednoj JSON datoteci: profil, treninzi, obroci, check-ini, podaci s Fitbita i
          linkovi na slike.
        </p>
        <GumbVeza href="/api/izvoz" download varijanta="sporedni" ikona={Download} className="mt-3">
          Preuzmi sve podatke
        </GumbVeza>
        <ObrisiRacun />
      </Kartica>

      <section aria-labelledby="odjava" className="kartica">
        <h2 id="odjava" className="sr-only">
          Odjava
        </h2>
        <p className="text-[0.9375rem] text-muted">Odjava briše zapise i spremljene stranice s ovog uređaja. Na računu sve ostaje.</p>
        <Odjava className="gumb-opasni mt-3 w-full" />
      </section>
    </main>
  );
}
