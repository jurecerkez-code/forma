import type { Metadata } from 'next';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import { Ključ } from './Ključ';

export const metadata: Metadata = { title: 'AI pristup - Forma' };
export const dynamic = 'force-dynamic';

export default async function KljučStranica() {
  const user = await currentUser();
  if (!user) return null;

  const supabase = await supabaseServer();
  const { data } = await supabase.rpc('api_ključevi_lista');
  const ključevi = (data ?? []) as {
    id: string;
    naziv: string;
    prefiks: string;
    created_at: string;
    zadnji_put: string | null;
    opozvan: boolean;
  }[];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <header className="flex items-baseline justify-between">
        <a href="/nalog" className="text-xl font-semibold tracking-tight">
          Forma
        </a>
        <a href="/" className="text-sm underline">
          Početna
        </a>
      </header>

      <h1 className="mt-10 text-3xl font-semibold tracking-tight">AI pristup</h1>
      <p className="mt-2 text-sm text-muted">
        Ključ pusta tvoj AI da cita tvoje podatke iz Forme. Samo cita, ništa ne mijenja.
      </p>

      <dl className="mt-6 grid gap-2 text-sm">
        <div>
          <dt className="text-muted">MCP adresa</dt>
          <dd className="mt-0.5 break-all">https://forma-five-beryl.vercel.app/api/mcp</dd>
        </div>
        <div>
          <dt className="text-muted">Zaglavlje</dt>
          <dd className="mt-0.5">Authorization: Bearer &lt;ključ&gt;</dd>
        </div>
      </dl>

      <Ključ ključevi={ključevi} />

      <section className="mt-10 border-t border-line pt-5 text-sm text-muted">
        <p className="font-medium text-ink">Kako spojiti</p>
        <p className="mt-2">Claude: Settings, Connectors, Add custom connector, zalijepi MCP adresu i zaglavlje.</p>
        <p className="mt-1">ChatGPT ili bilo koji drugi alat: koristi obični REST, npr. /api/v1/sazetak?dana=30.</p>
      </section>
    </main>
  );
}
