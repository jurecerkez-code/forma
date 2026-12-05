import type { Metadata } from 'next';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import { Prenesi } from '@/lib/Prenesi';
import { zatraziIzForme, odobriIzForme, ukloniIzForme } from '@/lib/actions';

export const metadata: Metadata = { title: 'Ljudi · Forma' };
export const dynamic = 'force-dynamic';

type Veza = { id: string; owner_id: string; viewer_id: string; status: string };

export default async function Ljudi({ searchParams }: { searchParams: Promise<{ poruka?: string }> }) {
  const { poruka } = await searchParams;
  const user = await currentUser();
  if (!user) return null;

  const sb = await supabaseServer();
  const [{ data: ja }, { data: veze }] = await Promise.all([
    sb.from('profiles').select('code, name').eq('id', user.id).maybeSingle(),
    sb.from('connections').select('id, owner_id, viewer_id, status'),
  ]);

  const lista = (veze ?? []) as Veza[];
  const tudji = [...new Set(lista.flatMap((v) => [v.owner_id, v.viewer_id]))].filter((id) => id !== user.id);
  const { data: profili } = tudji.length
    ? await sb.from('profiles').select('id, name').in('id', tudji)
    : { data: [] as { id: string; name: string | null }[] };

  const ime = new Map((profili ?? []).map((p) => [p.id, p.name ?? 'Bez imena']));
  const cekajuMene = lista.filter((v) => v.status === 'pending' && v.owner_id === user.id);
  const cekamJa = lista.filter((v) => v.status === 'pending' && v.viewer_id === user.id);
  const aktivne = lista.filter((v) => v.status === 'active');

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <header className="flex items-baseline justify-between">
        <a href="/" className="text-xl font-semibold tracking-tight">
          Forma
        </a>
        <a href="/nalog" className="text-sm text-muted underline">
          Nalog
        </a>
      </header>

      <h1 className="mt-10 text-3xl font-semibold tracking-tight">Ljudi</h1>
      <p className="mt-2 text-sm text-muted">
        Rezultati su privatni. Vidiš tuđe samo ako ta osoba odobri, i tada ona vidi tvoje.
      </p>

      {poruka ? <p className="mt-4 rounded-sm border border-line px-3 py-2 text-sm">{poruka}</p> : null}

      <div className="mt-8 border-t border-line pt-6">
        <p className="text-sm text-muted">Tvoj kod</p>
        <p className="mt-1 font-mono text-3xl tracking-widest">{ja?.code ?? '--------'}</p>
        <p className="mt-1 text-xs text-muted">Pošalji ga osobi koju želiš vidjeti. Kod nije lozinka.</p>
      </div>

      <form action={zatraziIzForme} className="mt-6 flex gap-2">
        <input
          name="kod"
          placeholder="tuđi kod"
          autoComplete="off"
          className="min-w-0 flex-1 border-b border-line bg-transparent py-2 font-mono uppercase outline-none"
        />
        <button type="submit" className="rounded-sm bg-ink px-4 py-2 text-sm text-paper">
          Zatraži
        </button>
      </form>

      {cekajuMene.length ? (
        <section className="mt-10">
          <h2 className="text-sm text-muted">Traže pristup</h2>
          <ul className="mt-2 border-t border-line">
            {cekajuMene.map((v) => (
              <li key={v.id} className="flex items-center justify-between border-b border-line py-3 text-sm">
                <span>{ime.get(v.viewer_id) ?? 'Nepoznato'}</span>
                <span className="flex gap-3">
                  <form action={odobriIzForme}>
                    <input type="hidden" name="veza" value={v.id} />
                    <button className="rounded-sm bg-ink px-3 py-1 text-paper">Odobri</button>
                  </form>
                  <form action={ukloniIzForme}>
                    <input type="hidden" name="veza" value={v.id} />
                    <button className="text-muted underline">Odbij</button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {cekamJa.length ? (
        <section className="mt-8">
          <h2 className="text-sm text-muted">Čeka odobrenje</h2>
          <ul className="mt-2 border-t border-line">
            {cekamJa.map((v) => (
              <li key={v.id} className="border-b border-line py-3 text-sm text-muted">
                {ime.get(v.owner_id) ?? 'Nepoznato'}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="text-sm text-muted">Vidite jedno drugo</h2>
        <ul className="mt-2 border-t border-line">
          {aktivne.map((v) => {
            const drugi = v.owner_id === user.id ? v.viewer_id : v.owner_id;
            return (
              <li key={v.id} className="flex items-center justify-between border-b border-line py-3 text-sm">
                <a href={`/u/${drugi}`} className="underline">
                  {ime.get(drugi) ?? 'Nepoznato'}
                </a>
                <form action={ukloniIzForme}>
                  <input type="hidden" name="veza" value={v.id} />
                  <button className="text-xs text-muted underline">ukloni</button>
                </form>
              </li>
            );
          })}
        </ul>
        {aktivne.length === 0 ? <p className="mt-3 text-sm text-muted">Još nitko. Pošalji svoj kod.</p> : null}
      </section>

      <Prenesi />
    </main>
  );
}
