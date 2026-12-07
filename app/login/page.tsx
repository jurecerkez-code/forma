import type { Metadata } from 'next';
import { GoogleDugme } from './GoogleDugme';
import { GreskaIzHasha, GreskaPrijave } from './GreskaPrijave';

export const metadata: Metadata = { title: 'Prijava · Forma' };

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ dalje?: string; greska?: string; obrisano?: string }>;
}) {
  const { dalje, greska, obrisano } = await searchParams;

  return (
    <main className="stranica max-w-md justify-center">
      <h1 className="naslov">Forma</h1>
      <p className="mt-3 text-base text-muted">
        Hrana, trening i napredak na jednom mjestu. Radi i bez mreže, a tvoje podatke vidiš samo ti.
      </p>

      {obrisano ? (
        <p role="status" className="mt-6 rounded-sm border border-edge px-4 py-3 text-sm">
          Račun i svi podaci su obrisani.
        </p>
      ) : null}
      {greska ? <GreskaPrijave poruka={greska} /> : null}
      <GreskaIzHasha />

      <div className="mt-8">
        <GoogleDugme dalje={dalje ?? '/'} />
      </div>

      <p className="mt-6 text-sm text-muted">
        Od Googlea uzimamo samo ime i e-mail. Ništa se ne objavljuje i nitko drugi ne vidi tvoje podatke.
      </p>
    </main>
  );
}
