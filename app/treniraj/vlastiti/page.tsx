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
    <main className="stranica">
      <Nav />

      <h1 className="naslov mt-8">Vlastiti program</h1>
      <p className="mt-2 text-sm text-muted">Dani i vježbe kako ih ti radiš. Sve ostalo u aplikaciji radi isto.</p>

      <div className="mt-8 space-y-8">
        {v.days.map((d, i) => (
          <fieldset key={d.key} className="border-t border-line pt-4">
            <legend className="sr-only">Dan {i + 1}</legend>
            <div className="flex items-end gap-3">
              <div className="min-w-0 flex-1">
                <label htmlFor={`dan-${i}`} className="oznaka">
                  Dan {i + 1}
                </label>
                <input
                  id={`dan-${i}`}
                  value={d.name}
                  onChange={(e) => promijeniDan(i, 'name', e.target.value)}
                  className="polje mt-1 text-lg font-semibold"
                />
              </div>
              <button type="button" onClick={() => obrisiDan(i)} className="veza text-sm text-muted">
                Obriši dan<span className="sr-only"> {d.name || i + 1}</span>
              </button>
            </div>
            <label htmlFor={`fokus-${i}`} className="oznaka mt-3 block">
              Mišići, odvojeni zarezom
            </label>
            <input
              id={`fokus-${i}`}
              value={d.focus}
              onChange={(e) => promijeniDan(i, 'focus', e.target.value)}
              className="polje mt-1 text-sm"
            />

            <ol className="mt-4 space-y-4">
              {d.exercises.map((e, j) => (
                <li key={j} className="grid grid-cols-12 items-end gap-x-3 gap-y-2">
                  <div className="col-span-12 sm:col-span-5">
                    <label htmlFor={`vj-${i}-${j}`} className="oznaka">
                      Vježba {j + 1}
                    </label>
                    <input
                      id={`vj-${i}-${j}`}
                      value={e.name}
                      onChange={(ev) => promijeniVjezbu(i, j, 'name', ev.target.value)}
                      className="polje mt-1 text-sm"
                    />
                  </div>
                  {(
                    [
                      ['sets', 'Serije'],
                      ['repsMin', 'Pon. od'],
                      ['repsMax', 'Pon. do'],
                    ] as const
                  ).map(([polje, naziv]) => (
                    <div key={polje} className="col-span-3 sm:col-span-2">
                      <label htmlFor={`${polje}-${i}-${j}`} className="oznaka">
                        {naziv}
                      </label>
                      <input
                        id={`${polje}-${i}-${j}`}
                        value={e[polje]}
                        onChange={(ev) => promijeniVjezbu(i, j, polje, Number(ev.target.value) || 0)}
                        inputMode="numeric"
                        className="polje mt-1 text-sm"
                      />
                    </div>
                  ))}
                  <button type="button" onClick={() => obrisiVjezbu(i, j)} className="veza col-span-3 text-sm text-muted sm:col-span-1">
                    Obriši<span className="sr-only"> vježbu {e.name || j + 1}</span>
                  </button>
                </li>
              ))}
            </ol>

            <button type="button" onClick={() => dodajVjezbu(i)} className="gumb-sporedni mt-4 text-sm">
              Dodaj vježbu
            </button>
          </fieldset>
        ))}
      </div>

      <button type="button" onClick={dodajDan} className="gumb-sporedni mt-6 self-start text-sm">
        Dodaj dan
      </button>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button type="button" onClick={spremi} className="gumb-glavni">
          Spremi program
        </button>
        <a href="/treniraj" className="veza text-sm text-muted">
          Natrag na trening
        </a>
      </div>

      <p role="status" className="mt-3 text-sm text-muted">
        {spremljeno ? 'Spremljeno. Program Vlastiti je u popisu na Treningu.' : ''}
      </p>
    </main>
  );
}
