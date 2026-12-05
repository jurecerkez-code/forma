import type { Metadata } from 'next';
import { GoogleDugme } from './GoogleDugme';

export const metadata: Metadata = { title: 'Prijava · Forma' };

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ dalje?: string; greska?: string }>;
}) {
  const { dalje, greska } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Forma</h1>
      <p className="mt-3 text-base text-muted">
        Kalorije, makro i treninzi na jednom mjestu. Prijavi se da vidiš svoj profil.
      </p>

      {greska ? (
        <div className="mt-6 rounded-sm border border-ink px-4 py-3">
          <p className="text-base font-medium">Prijava nije prošla.</p>
          <p className="mt-1 text-sm text-muted">Pokušaj ponovno. Ako se opet vrati ovdje, pošalji Alfred ovo:</p>
          <p className="mt-2 break-words font-mono text-xs">{greska}</p>
        </div>
      ) : null}

      <div className="mt-8">
        <GoogleDugme dalje={dalje ?? '/nalog'} />
      </div>

      <p className="mt-6 text-sm text-muted">
        Koristimo samo tvoje ime i email. Ništa se ne objavljuje.
      </p>

      <a href="/" className="mt-10 text-sm text-muted underline">
        Natrag na primjer
      </a>
    </main>
  );
}
