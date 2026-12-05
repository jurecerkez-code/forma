'use client';

import { useEffect, useMemo, useState } from 'react';
import { Nav } from '@/lib/Nav';
import { citaj, danas, pisi, zbrojiHranu, type Hrana, type Obrok } from '@/lib/store';
import { targetsForDay } from '@/src/domain/regimes';

const demo = { sex: 'male', age: 28, heightCm: 180, weightKg: 80, activity: 'moderate' } as const;
const cilj = targetsForDay(demo as never, 'cut', 4, 'training');

const PRAZNO: Obrok = { ime: '', kcal: 0, p: 0, u: 0, m: 0 };

export default function HranaStranica() {
  const [datum, setDatum] = useState(danas());
  const [sve, setSve] = useState<Hrana>({});
  const [novi, setNovi] = useState<Obrok>(PRAZNO);

  useEffect(() => {
    setSve(citaj<Hrana>('hrana'));
  }, []);

  const obroci = sve[datum] ?? [];
  const zbroj = useMemo(() => zbrojiHranu(obroci), [obroci]);

  function dodaj() {
    if (!novi.ime.trim()) return;
    const sljedece = { ...sve, [datum]: [...obroci, novi] };
    setSve(sljedece);
    pisi('hrana', sljedece);
    setNovi(PRAZNO);
  }

  function obrisi(i: number) {
    const sljedece = { ...sve, [datum]: obroci.filter((_, j) => j !== i) };
    setSve(sljedece);
    pisi('hrana', sljedece);
  }

  const red = (label: string, gotovo: number, ciljano: number, jedinica = 'g') => {
    const postotak = ciljano ? Math.min(100, Math.round((gotovo / ciljano) * 100)) : 0;
    return (
      <div key={label}>
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-muted">{label}</span>
          <span>
            {Math.round(gotovo)}
            <span className="text-muted">
              {' '}
              / {ciljano} {jedinica}
            </span>
          </span>
        </div>
        <div className="mt-1 h-1 w-full rounded-full bg-line">
          <div className="h-1 rounded-full bg-ink" style={{ width: `${postotak}%` }} />
        </div>
      </div>
    );
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <Nav />

      <div className="mt-8 flex items-baseline justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Hrana</h1>
        <input
          type="date"
          value={datum}
          onChange={(e) => setDatum(e.target.value)}
          className="border-b border-line bg-transparent py-1 text-sm outline-none"
        />
      </div>

      <div className="mt-6 space-y-3">
        {red('Kalorije', zbroj.kcal, cilj.kcal, 'kcal')}
        {red('Proteini', zbroj.p, cilj.proteinG)}
        {red('Ugljikohidrati', zbroj.u, cilj.carbsG)}
        {red('Masti', zbroj.m, cilj.fatG)}
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-6">
        <input
          value={novi.ime}
          onChange={(e) => setNovi({ ...novi, ime: e.target.value })}
          placeholder="što si jeo"
          className="col-span-2 border-b border-line bg-transparent py-2 outline-none sm:col-span-1"
        />
        {(
          [
            ['kcal', 'kcal'],
            ['p', 'P'],
            ['u', 'U'],
            ['m', 'M'],
          ] as const
        ).map(([k, label]) => (
          <input
            key={k}
            inputMode="decimal"
            value={novi[k] || ''}
            onChange={(e) => setNovi({ ...novi, [k]: Number(e.target.value) || 0 })}
            placeholder={label}
            className="border-b border-line bg-transparent py-2 outline-none"
          />
        ))}
        <button onClick={dodaj} className="rounded-sm bg-ink px-4 py-2 text-sm text-paper">
          Dodaj
        </button>
      </div>

      <ul className="mt-6 border-t border-line">
        {obroci.map((o, i) => (
          <li key={i} className="flex items-baseline justify-between border-b border-line py-2 text-sm">
            <span>{o.ime}</span>
            <span className="flex items-baseline gap-3 text-muted">
              <span>
                {o.kcal} kcal · P{o.p} U{o.u} M{o.m}
              </span>
              <button onClick={() => obrisi(i)} aria-label="Obriši" className="text-xs underline">
                obriši
              </button>
            </span>
          </li>
        ))}
      </ul>
      {obroci.length === 0 ? <p className="mt-4 text-sm text-muted">Nema zapisa za ovaj dan.</p> : null}
    </main>
  );
}
