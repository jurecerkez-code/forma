import { IzborJezika } from '@/lib/IzborJezika';
import { lokalizacija } from '@/src/domain/jezik';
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

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await prijevod()).t.profil.naslovStranice };
}
export const dynamic = 'force-dynamic';

export default async function Profil({ searchParams }: { searchParams: Promise<{ veza?: string }> }) {
  const { j, t: sve } = await prijevod();
  const t = sve.profil;
  const l = lokalizacija(j);
  const datum = (v: string | null | undefined) =>
    v ? new Date(v).toLocaleString(l, { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Berlin' }) : null;
  const datumDana = (v: string | null | undefined) =>
    v ? new Date(v).toLocaleDateString(l, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' }) : null;
  const { veza: povratak } = await searchParams;
  // Poruke nakon povratka s Googlea ili akcije na Fitbit vezi.
  const porukaVeze = povratak && Object.hasOwn(t.veza, povratak) ? t.veza[povratak] : null;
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

  const ime = profil?.name ?? user.email?.split('@')[0] ?? t.ti;
  const doIsteka = veza?.osvjezi_istjece ? Date.parse(veza.osvjezi_istjece) - Date.now() : null;
  // Istekla veza se vidi po gresci osvjezavanja ili po datumu koji je Google poslao.
  const istekla = veza ? veza.zadnja_greska === VEZA_ISTEKLA || (doIsteka !== null && doIsteka <= 0) : false;
  const osvjeziUskoro = !istekla && doIsteka !== null && doIsteka < 3 * 86_400_000;

  const pocetno = profilIzReda(profil, new Date().getFullYear());

  const tj = sve.jezik;
  const inicijal = (profil?.name ?? user.email ?? '?').trim().charAt(0).toUpperCase();

  return (
    <main className="stranica">
      <Nav />
      <GreskaPodataka greske={[g1, g2, g3]} />

      <Zaglavlje naslov={t.naslov} />

      <div className="kartica flex items-center gap-4">
        <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-acc-fill text-[1.5rem] font-semibold text-na-acc">
          {inicijal}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[1.1875rem] font-semibold">{ime}</p>
          <p className="truncate text-[0.9375rem] text-muted">{user.email}</p>
          <p className="mt-0.5 text-[0.8125rem] text-muted">{t.samoTebi}</p>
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

      <Kartica id="tijelo" naslov={t.tijelo} kategorija="tijelo" ikona={PersonStanding}>
        <p className="text-[0.9375rem] text-muted">{t.tijeloOpis}</p>
        <ProfilForma pocetno={pocetno} />
      </Kartica>

      <Kartica
        id="fitbit"
        naslov="Fitbit"
        kategorija="srce"
        ikona={Watch}
        desno={veza ? (istekla ? t.istekla : t.povezano) : t.nijePovezano}
      >
        {veza ? (
          <>
            <p className="text-[0.9375rem] text-muted">{t.povezanoOpis}</p>
            <Podaci className="mt-4 border-t border-line pt-3">
              <Podatak naziv={t.zadnjePovlacenje} vrijednost={<span className="text-[1rem]">{datum(veza.zadnji_sync) ?? t.josNije}</span>} />
              {veza.osvjezi_istjece ? (
                <Podatak naziv={t.vrijediDo} vrijednost={<span className="text-[1rem]">{datumDana(veza.osvjezi_istjece)}</span>} />
              ) : null}
            </Podaci>
            {istekla ? (
              <div className="panel mt-4">
                <p role="alert" className="flex items-start gap-2 text-[0.9375rem]">
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-opasno" strokeWidth={2.2} />
                  {t.isteklaOpis}
                </p>
                <GumbVeza href="/api/zdravlje/povezi" sirina="puna" className="mt-3">
                  {t.poveziPonovno}
                </GumbVeza>
              </div>
            ) : osvjeziUskoro ? (
              <p className="panel mt-4 text-[0.9375rem]">
                {t.istjece(Math.max(1, Math.ceil((doIsteka ?? 0) / 86_400_000)))}{' '}
                <a href="/api/zdravlje/povezi" className="font-medium text-acc">
                  {t.obnovi}
                </a>
                {t.traje}
              </p>
            ) : veza.zadnja_greska ? (
              <p role="alert" className="panel mt-4 text-[0.9375rem]">
                {t.nijeUspjelo(veza.zadnja_greska)}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <form action={sinhronizuj}>
                <Gumb type="submit" varijanta="sporedni" ikona={RefreshCw}>
                  {t.povuciSad}
                </Gumb>
              </form>
              <form action={odvezi}>
                <Gumb type="submit" varijanta="tekst" className="text-opasno">
                  {t.odvezi}
                </Gumb>
              </form>
            </div>
          </>
        ) : (
          <>
            <p className="text-[0.9375rem] text-muted">{t.poveziOpis}</p>
            <GumbVeza href="/api/zdravlje/povezi" sirina="puna" className="mt-4">
              {t.povezi}
            </GumbVeza>
          </>
        )}
      </Kartica>

      <Kartica id="ai" naslov={t.ai} ikona={KeyRound}>
        <p className="text-[0.9375rem] text-muted">{t.aiOpis}</p>
        <p className="panel mt-3 break-all text-[0.9375rem]">
          <span className="text-muted">{t.mcp}</span>
          <code>https://forma-five-beryl.vercel.app/api/mcp</code>
        </p>
        <Kljuc kljucevi={lista} />
      </Kartica>

      <Kartica id="podaci" naslov={t.podaci} ikona={ShieldCheck}>
        <p className="text-[0.9375rem] text-muted">{t.podaciOpis}</p>
        <GumbVeza href="/api/izvoz" download varijanta="sporedni" ikona={Download} className="mt-3">
          {t.preuzmi}
        </GumbVeza>
        <ObrisiRacun />
      </Kartica>

      <section aria-labelledby="odjava" className="kartica">
        <h2 id="odjava" className="sr-only">
          {t.odjava}
        </h2>
        <p className="text-[0.9375rem] text-muted">{t.odjavaOpis}</p>
        <Odjava className="gumb-opasni mt-3 w-full" />
      </section>
    </main>
  );
}
