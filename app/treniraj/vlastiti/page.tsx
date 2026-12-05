'use client';

import { useEffect, useState } from 'react';
import { Nav } from '@/lib/Nav';
import { citajVlastiti, pisiVlastiti, type Vlastiti, type VlastitiDan } from '@/lib/vlastiti';

const PRAZAN_DAN = (i: number): VlastitiDan => ({
  key: `dan-${i + 1}`,
  name: `Dan ${i + 1}`,
  focus: '',
  exercises: [],
});

export default function VlastitiPage() {
  const [v, setV] = useState<Vlastiti>({ days: [] });
  const [spremljeno, setSpremljeno] = useState(false);

  useEffect(() => {
    const stari = citajVlastiti();
    setV(stari.days.length ? stari : { days: [PRAZAN_DAN(0)] });
  }, []);

  function promijeniDan(i: number, polje: keyof VlastitiDan, vrijednost: string) {
    const dani = [...v.days];
    dani[i] = { ...dani[i], [polje]: vrijednost };
    setV({ days: dani });
    setSpremljeno(false);
  }

  function dodajDan() {
    setV({ days: [...v.days, PRAZAN_DAN(v.days.length)] });
    setSpremljeno(false);
  }

  function obrisiDan(i: number) {
    setV({ days: v.days.filter((_, j) => j !== i) });
    setSpremljeno(false);
  }

  function dodajVjezbu(i: number) {
    const dani = [...v.days];
    dani[i] = {
      ...dani[i],
      exercises: [...dani[i].exercises, { name: '', muscle: '', sets: 3, repsMin: 8, repsMax: 12 }],
    };
    setV({ days: dani });
    setSpremljeno(false);
  }

  function promijeniVjezbu(d: number, e: number, polje: string, vrijednost: string | number) {
    const dani = [...v.days];
    const vjezbe = [...dani[d].exercises];
    vjezbe[e] = { ...vjezbe[e], [polje]: vrijednost };
    dani[d] = { ...dani[d], exercises: vjezbe };
    setV({ days: dani });
    setSpremljeno(false);
  }

  function obrisiVjezbu(d: number, e: number) {
    const dani = [...v.days];
    dani[d] = { ...dani[d], exercises: dani[d].exercises.filter((_, j) => j !== e) };
    setV({ days: dani });
    setSpremljeno(false);
  }

  function spremi() {
    pisiVlastiti(v);
    setSpremljeno(true);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <Nav />

      <h1 className="mt-8 text-3xl font-semibold tracking-tight">Vlastiti program</h1>
      <p className="mt-2 text-sm text-muted">Dani i vježbe kako ih ti radiš. Sve ostalo u aplikaciji radi isto.</p>

      <div className="mt-8 space-y-8">
        {v.days.map((d, i) => (
          <section key={d.key} className="border-t border-line pt-4">
            <div className="flex items-baseline gap-2">
              <input
                value={d.name}
                onChange={(e) => promijeniDan(i, 'name', e.target.value)}
                className="min-w-0 flex-1 border-b border-line bg-transparent py-1 text-lg font-medium outline-none"
                placeholder="ime dana"
              />
              <button onClick={() => obrisiDan(i)} className="text-xs text-muted underline">
                obriši dan
              </button>
            </div>
            <input
              value={d.focus}
              onChange={(e) => promijeniDan(i, 'focus', e.target.value)}
              className="mt-2 w-full border-b border-line bg-transparent py-1 text-sm outline-none"
              placeholder="mišići, odvojeno zarezom"
            />

            <div className="mt-3 space-y-2">
              {d.exercises.map((e, j) => (
                <div key={j} className="grid grid-cols-12 items-end gap-2">
                  <input
                    value={e.name}
                    onChange={(ev) => promijeniVjezbu(i, j, 'name', ev.target.value)}
                    placeholder="vježba"
                    className="col-span-12 border-b border-line bg-transparent py-1 text-sm outline-none sm:col-span-5"
                  />
                  <input
                    value={e.sets}
                    onChange={(ev) => promijeniVjezbu(i, j, 'sets', Number(ev.target.value) || 0)}
                    inputMode="numeric"
                    className="col-span-3 border-b border-line bg-transparent py-1 text-sm outline-none sm:col-span-1"
                    aria-label="serije"
                  />
                  <input
                    value={e.repsMin}
                    onChange={(ev) => promijeniVjezbu(i, j, 'repsMin', Number(ev.target.value) || 0)}
                    inputMode="numeric"
                    className="col-span-3 border-b border-line bg-transparent py-1 text-sm outline-none sm:col-span-1"
                    aria-label="min ponavljanja"
                  />
                  <input
                    value={e.repsMax}
                    onChange={(ev) => promijeniVjezbu(i, j, 'repsMax', Number(ev.target.value) || 0)}
                    inputMode="numeric"
                    className="col-span-3 border-b border-line bg-transparent py-1 text-sm outline-none sm:col-span-1"
                    aria-label="max ponavljanja"
                  />
                  <button
                    onClick={() => obrisiVjezbu(i, j)}
                    className="col-span-3 text-xs text-muted underline sm:col-span-1"
                  >
                    obriši
                  </button>
                </div>
              ))}
            </div>

            <button onClick={() => dodajVjezbu(i)} className="mt-3 text-sm text-muted underline">
              Dodaj vježbu
            </button>
          </section>
        ))}
      </div>

      <button onClick={dodajDan} className="mt-6 self-start text-sm text-muted underline">
        Dodaj dan
      </button>

      <div className="mt-8 flex items-baseline gap-4">
        <button onClick={spremi} className="rounded-sm bg-ink px-5 py-3 text-base font-medium text-paper">
          Spremi program
        </button>
        <a href="/treniraj" className="text-sm text-muted underline">
          Natrag na trening
        </a>
      </div>

      {spremljeno ? <p className="mt-3 text-sm text-muted">Spremljeno. Program Vlastiti je u popisu.</p> : null}
    </main>
  );
}
