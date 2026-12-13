'use client';

import { useCallback, useEffect, useState } from 'react';
import { Nav } from '@/lib/Nav';
import { Zaglavlje } from '@/lib/ui';
import { citajVlastiti, type Vlastiti, type VlastitiDan } from '@/lib/vlastiti';
import { posaljiVlastiti, useSinkronizacija } from '@/lib/sync';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke, type Poruke } from '@/lib/i18n/poruke';

const PRAZAN_DAN = (i: number, t: Poruke['vlastiti']): VlastitiDan => ({
  key: `dan-${i + 1}`,
  name: t.dan(i + 1),
  focus: '',
  exercises: [],
});

export default function VlastitiPage() {
  const j = useJezik();
  const t = poruke(j).vlastiti;
  const [v, setV] = useState<Vlastiti>({ days: [] });
  const [poruka, setPoruka] = useState<string | null>(null);
  const [radi, setRadi] = useState(false);
  const [izmijenjeno, setIzmijenjeno] = useState(false);

  const ucitaj = useCallback(() => {
    const stari = citajVlastiti();
    setV(stari.days.length ? stari : { days: [PRAZAN_DAN(0, t)] });
  }, [t]);

  useEffect(() => ucitaj(), [ucitaj]);

  function uredi(novi: Vlastiti) {
    setV(novi);
    setIzmijenjeno(true);
    setPoruka(null);
  }
  // Program s racuna stize i na novi uredjaj, ali ne pregazi ono sto se upravo uredjuje.
  useSinkronizacija(() => {
    if (!izmijenjeno) ucitaj();
  });

  function promijeniDan(i: number, polje: keyof VlastitiDan, vrijednost: string) {
    const dani = [...v.days];
    dani[i] = { ...dani[i], [polje]: vrijednost };
    uredi({ days: dani });
  }

  function dodajDan() {
    uredi({ days: [...v.days, PRAZAN_DAN(v.days.length, t)] });
  }

  function obrisiDan(i: number) {
    uredi({ days: v.days.filter((_, k) => k !== i) });
  }

  function dodajVjezbu(i: number) {
    const dani = [...v.days];
    dani[i] = {
      ...dani[i],
      exercises: [...dani[i].exercises, { name: '', muscle: '', sets: 3, repsMin: 8, repsMax: 12 }],
    };
    uredi({ days: dani });
  }

  function promijeniVjezbu(d: number, e: number, polje: string, vrijednost: string | number) {
    const dani = [...v.days];
    const vjezbe = [...dani[d].exercises];
    vjezbe[e] = { ...vjezbe[e], [polje]: vrijednost };
    dani[d] = { ...dani[d], exercises: vjezbe };
    uredi({ days: dani });
  }

  function obrisiVjezbu(d: number, e: number) {
    const dani = [...v.days];
    dani[d] = { ...dani[d], exercises: dani[d].exercises.filter((_, k) => k !== e) };
    uredi({ days: dani });
  }

  async function spremi() {
    setRadi(true);
    const r = await posaljiVlastiti(v, j);
    setRadi(false);
    setIzmijenjeno(false);
    setPoruka(r.ok ? t.spremljeno : (r.poruka ?? t.naUredaju));
  }

  return (
    <main className="stranica">
      <Nav />

      <Zaglavlje naslov={t.naslov} opis={t.opis} />

      <div>
        {v.days.map((d, i) => (
          <fieldset key={d.key} className="kartica">
            <legend className="sr-only">{t.dan(i + 1)}</legend>
            <div className="flex items-end gap-3">
              <div className="min-w-0 flex-1">
                <label htmlFor={`dan-${i}`} className="oznaka">
                  {t.dan(i + 1)}
                </label>
                <input
                  id={`dan-${i}`}
                  value={d.name}
                  onChange={(e) => promijeniDan(i, 'name', e.target.value)}
                  className="polje mt-1 font-semibold"
                />
              </div>
              <button type="button" onClick={() => obrisiDan(i)} className="veza text-[0.9375rem] text-opasno">
                {t.obrisiDan}<span className="sr-only"> {d.name || i + 1}</span>
              </button>
            </div>
            <label htmlFor={`fokus-${i}`} className="oznaka mt-3 block">
              {t.misici}
            </label>
            <input
              id={`fokus-${i}`}
              value={d.focus}
              onChange={(e) => promijeniDan(i, 'focus', e.target.value)}
              className="polje mt-1"
            />

            <ol className="popis mt-4 border-t border-line">
              {d.exercises.map((e, n) => (
                <li key={n} className="grid grid-cols-12 items-end gap-x-2 gap-y-2 py-3">
                  <div className="col-span-12 sm:col-span-5">
                    <label htmlFor={`vj-${i}-${n}`} className="oznaka">
                      {t.vjezba(n + 1)}
                    </label>
                    <input
                      id={`vj-${i}-${n}`}
                      value={e.name}
                      onChange={(ev) => promijeniVjezbu(i, n, 'name', ev.target.value)}
                      className="polje mt-1"
                    />
                  </div>
                  {(
                    [
                      ['sets', t.serije],
                      ['repsMin', t.ponOd],
                      ['repsMax', t.ponDo],
                    ] as const
                  ).map(([polje, naziv]) => (
                    <div key={polje} className="col-span-3 sm:col-span-2">
                      <label htmlFor={`${polje}-${i}-${n}`} className="oznaka">
                        {naziv}
                      </label>
                      <input
                        id={`${polje}-${i}-${n}`}
                        value={e[polje]}
                        onChange={(ev) => promijeniVjezbu(i, n, polje, Number(ev.target.value) || 0)}
                        inputMode="numeric"
                        className="polje mt-1"
                      />
                    </div>
                  ))}
                  <button type="button" onClick={() => obrisiVjezbu(i, n)} className="veza col-span-3 justify-center text-[0.9375rem] text-opasno sm:col-span-1">
                    {t.obrisi}<span className="sr-only">{t.vjezbuSr(e.name || String(n + 1))}</span>
                  </button>
                </li>
              ))}
            </ol>

            <button type="button" onClick={() => dodajVjezbu(i)} className="gumb-sporedni mt-2 w-full">
              {t.dodajVjezbu}
            </button>
          </fieldset>
        ))}
      </div>

      <button type="button" onClick={dodajDan} className="gumb-sporedni mt-4 w-full">
        {t.dodajDan}
      </button>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => void spremi()} disabled={radi} className="gumb-glavni flex-1">
          {radi ? t.spremam : t.spremi}
        </button>
        <a href="/treniraj" className="veza">
          {t.natrag}
        </a>
      </div>

      <p role="status" className="mt-2 px-1 text-[0.9375rem] text-muted">
        {poruka ?? ''}
      </p>
    </main>
  );
}
