import type { Metadata } from 'next';
import { currentUser, supabaseServer } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Nalog · Forma' };
export const dynamic = 'force-dynamic';

export default async function Nalog() {
  const user = await currentUser();
  if (!user) return null;

  const supabase = await supabaseServer();
  const { data: profil } = await supabase
    .from('profiles')
    .select('name, sex, height_cm, weight_kg, regime, training_days')
    .eq('id', user.id)
    .maybeSingle();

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

      <form action="/auth/signout" method="post" className="mt-auto pt-10">
        <a href="/kljuc" className="text-sm underline">
          AI pristup
        </a>
        <button type="submit" className="ml-4 text-sm text-muted underline">
          Odjava
        </button>
      </form>
    </main>
  );
}
