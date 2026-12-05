import type { Metadata } from 'next';
import { sinhronizuj, odvezi } from '@/lib/zdravlje-akcije';
import { currentUser, supabaseServer } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Nalog - Forma' };
export const dynamic = 'force-dynamic';

const datum = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString('hr-HR', { dateStyle: 'short', timeStyle: 'short' }) : null;

export default async function Nalog() {
  const user = await currentUser();
  if (!user) return null;

  const supabase = await supabaseServer();
  const { data: profil } = await supabase
    .from('profiles')
    .select('name, sex, height_cm, weight_kg, regime, training_days')
    .eq('id', user.id)
    .maybeSingle();

  const { data: stanje } = await supabase.rpc('veza_stanje');
  const veza = (stanje ?? null) as { zadnji_sync: string | null; zadnja_greska: string | null } | null;

  const ime = profil?.name ?? user.email?.split('@')[0] ?? 'ti';

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <header className="flex items-baseline justify-between">
        <a href="/" className="text-xl font-semibold tracking-tight">
          Forma
        </a>
        <a href="/treniraj" className="text-sm underline">
          Treniraj danas
        </a>
      </header>

      <h1 className="mt-10 text-3xl font-semibold tracking-tight">Bok, {ime}</h1>
      <p className="mt-2 text-sm text-muted">{user.email}</p>

      <dl className="mt-8 grid grid-cols-2 gap-px border-t border-line pt-5 text-sm">
        {[
          ['Visina', profil?.height_cm ? `${profil.height_cm} cm` : 'nije upisano'],
          ['Težina', profil?.weight_kg ? `${profil.weight_kg} kg` : 'nije upisano'],
          ['Režim', profil?.regime ?? 'nije odabran'],
          ['Treninga tjedno', profil?.training_days ?? 'nije odabrano'],
        ].map(([k, v]) => (
          <div key={String(k)} className="py-2">
            <dt className="text-muted">{k}</dt>
            <dd className="mt-0.5">{v}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-10 border-t border-line pt-5">
        <h2 className="text-sm font-medium">Google Health (Fitbit)</h2>
        {veza ? (
          <>
            <p className="mt-2 text-sm text-muted">
              Povezano. Koraci, aktivne kalorije i težina se povlače automatski.
            </p>
            <p className="mt-1 text-sm text-muted">Zadnje povlačenje: {datum(veza.zadnji_sync) ?? 'još nije bilo'}</p>
            {veza.zadnja_greska ? <p className="mt-1 text-sm">Greška: {veza.zadnja_greska}</p> : null}
            <div className="mt-4 flex gap-4 text-sm">
              <form action={sinhronizuj}>
                <button type="submit" className="underline">
                  Povuci sad
                </button>
              </form>
              <form action={odvezi}>
                <button type="submit" className="text-muted underline">
                  Odvezi
                </button>
              </form>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              Poveži Google račun i Forma sama povlači korake, aktivne kalorije i tezinu.
            </p>
            <a href="/api/zdravlje/povezi" className="mt-4 inline-block rounded-sm bg-ink px-4 py-2 text-sm text-paper">
              Poveži Google Health
            </a>
          </>
        )}
      </section>

      <form action="/auth/signout" method="post" className="mt-auto pt-10">
        <a href="/ključ" className="text-sm underline">
          AI pristup
        </a>
        <button type="submit" className="ml-4 text-sm text-muted underline">
          Odjava
        </button>
      </form>
    </main>
  );
}
