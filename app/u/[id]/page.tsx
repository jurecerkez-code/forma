import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { currentUser, supabaseServer } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Rezultati · Forma' };
export const dynamic = 'force-dynamic';

export default async function Tudji({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return null;

  const sb = await supabaseServer();
  const [{ data: profil }, { data: checkini }, { data: sesije }] = await Promise.all([
    sb.from('profiles').select('id, name, regime, training_days').eq('id', id).maybeSingle(),
    sb.from('checkins').select('date, weight_kg, waist_cm, arm_cm, thigh_cm, photos').eq('user_id', id).order('date', { ascending: false }).limit(10),
    sb.from('sessions').select('date, day_key, volume_kg, sets').eq('user_id', id).order('date', { ascending: false }).limit(12),
  ]);

  if (!profil) notFound();

  const zadnji = checkini?.[0];
  const prije = checkini?.[1];
  const razlika =
    zadnji?.weight_kg && prije?.weight_kg ? (Number(zadnji.weight_kg) - Number(prije.weight_kg)).toFixed(1) : null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <header className="flex items-baseline justify-between">
        <a href="/" className="text-xl font-semibold tracking-tight">
          Forma
        </a>
        <a href="/ljudi" className="text-sm text-muted underline">
          Ljudi
        </a>
      </header>

      <h1 className="mt-10 text-3xl font-semibold tracking-tight">{profil.name ?? 'Rezultati'}</h1>
      <p className="mt-2 text-sm text-muted">
        {profil.regime ?? 'režim nije upisan'} · {profil.training_days ?? '?'} treninga tjedno
      </p>

      <div className="mt-8 grid grid-cols-2 gap-px border-t border-line pt-5">
        <div>
          <p className="text-sm text-muted">Težina</p>
          <p className="mt-1 text-3xl font-semibold">{zadnji?.weight_kg ? Number(zadnji.weight_kg) : '–'}</p>
          <p className="text-xs text-muted">{razlika ? `${Number(razlika) > 0 ? '+' : ''}${razlika} kg` : zadnji ? zadnji.date : 'nema check-ina'}</p>
        </div>
        <div>
          <p className="text-sm text-muted">Zadnji trening</p>
          <p className="mt-1 text-3xl font-semibold">{sesije?.[0]?.volume_kg ?? '–'}</p>
          <p className="text-xs text-muted">{sesije?.[0] ? `${sesije[0].day_key} · ${sesije[0].date}` : 'nema treninga'}</p>
        </div>
      </div>

      {zadnji?.photos?.length ? (
        <div className="mt-6 grid grid-cols-3 gap-2">
          {zadnji.photos.map((f: string, i: number) => (
            <img key={i} src={f} alt={`Slika ${i + 1}`} className="aspect-3/4 w-full rounded-sm border border-line object-cover" />
          ))}
        </div>
      ) : null}

      <section className="mt-10">
        <h2 className="text-sm text-muted">Check-ini</h2>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-muted">
              <th className="py-1 text-left font-normal">datum</th>
              <th className="py-1 text-right font-normal">kg</th>
              <th className="py-1 text-right font-normal">struk</th>
              <th className="py-1 text-right font-normal">ruka</th>
              <th className="py-1 text-right font-normal">noga</th>
            </tr>
          </thead>
          <tbody>
            {(checkini ?? []).map((c) => (
              <tr key={c.date} className="border-t border-line">
                <td className="py-2">{c.date}</td>
                <td className="py-2 text-right">{c.weight_kg ? Number(c.weight_kg) : '–'}</td>
                <td className="py-2 text-right">{c.waist_cm ? Number(c.waist_cm) : '–'}</td>
                <td className="py-2 text-right">{c.arm_cm ? Number(c.arm_cm) : '–'}</td>
                <td className="py-2 text-right">{c.thigh_cm ? Number(c.thigh_cm) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-10">
        <h2 className="text-sm text-muted">Treninzi</h2>
        <ul className="mt-2 border-t border-line">
          {(sesije ?? []).map((s, i) => (
            <li key={i} className="flex justify-between border-b border-line py-2 text-sm">
              <span>{s.date}</span>
              <span className="text-muted">
                {s.day_key} · {s.volume_kg} kg · {s.sets} serija
              </span>
            </li>
          ))}
        </ul>
        {!sesije?.length ? <p className="mt-3 text-sm text-muted">Još nema treninga na računu.</p> : null}
      </section>
    </main>
  );
}
