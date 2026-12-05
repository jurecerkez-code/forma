'use client';

import { useEffect, useMemo, useState } from 'react';
import { Nav } from '@/lib/Nav';
import { citaj, danas, obujam, zbrojiHranu, type Checkini, type Hrana, type Log } from '@/lib/store';

const MJESECI = ['siječanj', 'veljača', 'ožujak', 'travanj', 'svibanj', 'lipanj', 'srpanj', 'kolovoz', 'rujan', 'listopad', 'studeni', 'prosinac'];
const DANI = ['pon', 'uto', 'sri', 'čet', 'pet', 'sub', 'ned'];

export default function Kalendar() {
  const [pomak, setPomak] = useState(0);
  const [log, setLog] = useState<Log>({});
  const [checkini, setCheckini] = useState<Checkini>({});
  const [hrana, setHrana] = useState<Hrana>({});
  const [odabran, setOdabran] = useState(danas());

  useEffect(() => {
    setLog(citaj<Log>('log'));
    setCheckini(citaj<Checkini>('checkin'));
    setHrana(citaj<Hrana>('hrana'));
  }, []);

  const osnova = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() + pomak, 1);
  }, [pomak]);

  const celije = useMemo(() => {
    const prvi = new Date(osnova);
    const pomakDana = (prvi.getDay() + 6) % 7;
    const brojDana = new Date(osnova.getFullYear(), osnova.getMonth() + 1, 0).getDate();
    const lista: { kljuc: string; dan: number }[] = [];
    for (let i = 0; i < pomakDana; i += 1) lista.push({ kljuc: `p${i}`, dan: 0 });
    for (let d = 1; d <= brojDana; d += 1) {
      const kljuc = `${osnova.getFullYear()}-${String(osnova.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      lista.push({ kljuc, dan: d });
    }
    return lista;
  }, [osnova]);

  const podaci = (kljuc: string) => ({
    obujam: obujam(log, kljuc),
    checkin: checkini[kljuc],
    hranaKcal: zbrojiHranu(hrana[kljuc]).kcal,
  });

  const d = podaci(odabran);
  const obroci = hrana[odabran] ?? [];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <Nav />

      <div className="mt-8 flex items-baseline justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">
          {MJESECI[osnova.getMonth()]} {osnova.getFullYear()}
        </h1>
        <div className="flex gap-2">
          <button onClick={() => setPomak(pomak - 1)} className="rounded-sm border border-line px-3 py-1 text-sm" aria-label="Prethodni mjesec">
            ‹
          </button>
          <button onClick={() => setPomak(0)} className="rounded-sm border border-line px-3 py-1 text-sm">
            danas
          </button>
          <button onClick={() => setPomak(pomak + 1)} className="rounded-sm border border-line px-3 py-1 text-sm" aria-label="Sljedeći mjesec">
            ›
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-7 gap-px text-center text-xs text-muted">
        {DANI.map((n) => (
          <div key={n} className="pb-2">
            {n}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {celije.map((c) => {
          const p = c.dan ? podaci(c.kljuc) : null;
          const aktivan = c.kljuc === odabran;
          return (
            <button
              key={c.kljuc}
              disabled={!c.dan}
              onClick={() => setOdabran(c.kljuc)}
              className={
                !c.dan
                  ? 'aspect-square rounded-sm'
                  : aktivan
                    ? 'aspect-square rounded-sm border border-ink bg-card p-1 text-left'
                    : 'aspect-square rounded-sm border border-line bg-card/60 p-1 text-left hover:border-ink'
              }
            >
              {c.dan ? (
                <span className="flex h-full flex-col justify-between">
                  <span className="text-sm">{c.dan}</span>
                  <span className="flex flex-col items-start gap-0.5">
                    {p && p.obujam.serija > 0 ? <span className="h-1 w-4 rounded-full bg-ink" title={`${p.obujam.kg} kg`} /> : null}
                    {p && p.checkin ? <span className="h-1 w-4 rounded-full border border-ink" title={p.checkin.kg ? `${p.checkin.kg} kg` : 'check-in'} /> : null}
                    {p && p.hranaKcal > 0 ? <span className="text-[10px] leading-none text-muted">{Math.round(p.hranaKcal)}</span> : null}
                  </span>
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="text-sm text-muted">{odabran}</h2>

        <div className="mt-3 grid grid-cols-3 gap-px">
          <div>
            <p className="text-xs text-muted">Trening</p>
            <p className="mt-1 text-2xl font-semibold">{d.obujam.kg}</p>
            <p className="text-xs text-muted">kg obujam · {d.obujam.serija} serija</p>
          </div>
          <div>
            <p className="text-xs text-muted">Težina</p>
            <p className="mt-1 text-2xl font-semibold">{d.checkin?.kg ?? '–'}</p>
            <p className="text-xs text-muted">kg jutro</p>
          </div>
          <div>
            <p className="text-xs text-muted">Hrana</p>
            <p className="mt-1 text-2xl font-semibold">{Math.round(d.hranaKcal) || 0}</p>
            <p className="text-xs text-muted">kcal</p>
          </div>
        </div>

        {d.checkin ? (
          <div className="mt-6 flex flex-wrap gap-4 text-sm">
            {[
              ['Struk', d.checkin.struk],
              ['Ruka', d.checkin.ruka],
              ['Noga', d.checkin.noga],
            ].map(([k, v]) => (
              <span key={String(k)} className="text-muted">
                {k} <span className="text-ink">{v ? `${v} cm` : '–'}</span>
              </span>
            ))}
          </div>
        ) : null}

        {d.checkin?.foto?.length ? (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {d.checkin.foto.map((f, i) => (
              <img key={i} src={f} alt={`Slika ${i + 1}`} className="aspect-3/4 w-full rounded-sm border border-line object-cover" />
            ))}
          </div>
        ) : null}

        {obroci.length ? (
          <ul className="mt-6 space-y-1 text-sm">
            {obroci.map((o, i) => (
              <li key={i} className="flex justify-between border-b border-line py-1">
                <span>{o.ime}</span>
                <span className="text-muted">{o.kcal} kcal</span>
              </li>
            ))}
          </ul>
        ) : null}

        <p className="mt-6 flex gap-4 text-xs text-muted">
          <span className="flex items-center gap-1">
            <span className="h-1 w-4 rounded-full bg-ink" /> trening
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1 w-4 rounded-full border border-ink" /> check-in
          </span>
          <span>broj = kcal</span>
        </p>
      </section>
    </main>
  );
}
