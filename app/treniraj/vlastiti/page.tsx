'use client';

import { useCallback, useEffect, useState } from 'react';
import { Dumbbell, Plus } from 'lucide-react';
import { BiracVjezbi } from '@/lib/BiracVjezbi';
import { Nav } from '@/lib/Nav';
import { Gumb, Kartica, Zaglavlje } from '@/lib/ui';
import { useBazaVjezbi } from '@/lib/useBazaVjezbi';
import { citajVlastiti, izBaze, izPrograma, noviKljuc, spremiSlike, type VlastitaVjezba, type Vlastiti, type VlastitiDan } from '@/lib/vlastiti';
import { posaljiVlastiti, useSinkronizacija } from '@/lib/sync';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';
import { PROGRAMI_EN, PROGRAMS, nazivMisica, type SplitId } from '@/src/domain/programs';
import { slikeVjezbe } from '@/src/domain/vjezbe';

/** Toliko dana prima i racun (lib/actions.ts). */
const NAJVISE_DANA = 7;

export default function VlastitiPage() {
  const j = useJezik();
  const t = poruke(j).vlastiti;
  const { baza, greska } = useBazaVjezbi();
  const [v, setV] = useState<Vlastiti>({ days: [] });
  const [birac, setBirac] = useState<number | null>(null);
  const [poruka, setPoruka] = useState<string | null>(null);
  const [radi, setRadi] = useState(false);
  const [izmijenjeno, setIzmijenjeno] = useState(false);

  const ucitaj = useCallback(() => {
    const stari = citajVlastiti();
    setV(stari.days.length ? stari : { days: [{ key: 'dan-1', name: t.dan(1), focus: '', exercises: [] }] });
  }, [t]);

  useEffect(() => ucitaj(), [ucitaj]);

  // Program s racuna stize i na novi uredjaj, ali ne pregazi ono sto se upravo uredjuje.
  useSinkronizacija(() => {
    if (!izmijenjeno) ucitaj();
  });

  function uredi(promjena: (dani: VlastitiDan[]) => VlastitiDan[]) {
    setV((prije) => ({ days: promjena(prije.days) }));
    setIzmijenjeno(true);
    setPoruka(null);
  }

  const promijeniDan = (i: number, novo: Partial<VlastitiDan>) => uredi((dani) => dani.map((d, k) => (k === i ? { ...d, ...novo } : d)));
  const promijeniVjezbe = (i: number, f: (v: VlastitaVjezba[]) => VlastitaVjezba[]) =>
    uredi((dani) => dani.map((d, k) => (k === i ? { ...d, exercises: f(d.exercises) } : d)));

  async function spremi() {
    setRadi(true);
    const r = await posaljiVlastiti(v, j);
    void spremiSlike(v);
    setRadi(false);
    setIzmijenjeno(false);
    setPoruka(r.ok ? t.spremljeno : (r.poruka ?? t.naUredaju));
  }

  const prazan = v.days.every((d) => d.exercises.length === 0);

  return (
    <main className="stranica">
      <Nav />

      <Zaglavlje naslov={t.naslov} opis={t.opis} />

      {prazan ? (
        <Kartica id="pocetak-naslov" naslov={t.kreniOd} kategorija="trening" ikona={Dumbbell}>
          <label htmlFor="kreni-od" className="text-[0.9375rem] text-muted">
            {t.kreniOdOpis}
          </label>
          <select
            id="kreni-od"
            value=""
            disabled={!baza}
            onChange={(e) => {
              const p = PROGRAMS[e.target.value as SplitId];
              if (p && baza) uredi(() => izPrograma(p.days, baza));
            }}
            className="polje mt-2"
          >
            <option value="">{t.izaberiProgram}</option>
            {Object.values(PROGRAMS)
              .filter((p) => p.id !== 'custom')
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {(j === 'en' ? PROGRAMI_EN[p.id].name : null) ?? p.name}
                </option>
              ))}
          </select>
        </Kartica>
      ) : null}

      {v.days.map((d, i) => (
        <fieldset key={d.key} className="kartica">
          <legend className="sr-only">{t.dan(i + 1)}</legend>
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <label htmlFor={`dan-${i}`} className="oznaka">
                {t.dan(i + 1)}
              </label>
              <input id={`dan-${i}`} value={d.name} onChange={(e) => promijeniDan(i, { name: e.target.value })} className="polje mt-1 font-semibold" />
            </div>
            {v.days.length > 1 ? (
              <button type="button" onClick={() => uredi((dani) => dani.filter((_, k) => k !== i))} className="veza text-[0.9375rem] text-opasno">
                {t.obrisiDan}
                <span className="sr-only"> {d.name || i + 1}</span>
              </button>
            ) : null}
          </div>

          {d.exercises.length ? (
            <ol aria-label={t.vjezbeDana(d.name || t.dan(i + 1))} className="popis mt-4 border-t border-line">
              {d.exercises.map((e, n) => (
                <li key={n} className="py-3">
                  <div className="flex items-center gap-3">
                    {e.id ? (
                      <img src={slikeVjezbe(e.id)[0]} alt="" className="size-14 shrink-0 rounded-sm bg-white object-cover" />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      {e.id ? (
                        <>
                          <p className="font-semibold">{e.name}</p>
                          <p className="text-[0.875rem] text-muted">{nazivMisica(e.muscle, j)}</p>
                        </>
                      ) : (
                        <>
                          <label htmlFor={`vj-${i}-${n}`} className="oznaka">
                            {t.vjezba(n + 1)}
                          </label>
                          <input
                            id={`vj-${i}-${n}`}
                            value={e.name}
                            onChange={(ev) => promijeniVjezbe(i, (vj) => vj.map((x, k) => (k === n ? { ...x, name: ev.target.value } : x)))}
                            className="polje mt-1"
                          />
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => promijeniVjezbe(i, (vj) => vj.filter((_, k) => k !== n))}
                      className="veza shrink-0 self-start text-[0.9375rem] text-opasno"
                    >
                      {t.obrisi}
                      <span className="sr-only">{t.vjezbuSr(e.name || String(n + 1))}</span>
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(
                      [
                        ['sets', t.serije],
                        ['repsMin', t.ponOd],
                        ['repsMax', t.ponDo],
                      ] as const
                    ).map(([polje, naziv]) => (
                      <label key={polje} className="oznaka">
                        {naziv}
                        <span className="sr-only">, {e.name || n + 1}</span>
                        <input
                          value={e[polje] || ''}
                          onChange={(ev) =>
                            promijeniVjezbe(i, (vj) => vj.map((x, k) => (k === n ? { ...x, [polje]: Number(ev.target.value.replace(/\D/g, '')) || 0 } : x)))
                          }
                          inputMode="numeric"
                          className="polje mt-1"
                        />
                      </label>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          ) : null}

          <Gumb varijanta="sporedni" sirina="puna" ikona={Plus} onClick={() => setBirac(i)} className="mt-3">
            {t.dodajVjezbe}
          </Gumb>
        </fieldset>
      ))}

      {v.days.length < NAJVISE_DANA ? (
        <Gumb
          varijanta="sporedni"
          sirina="puna"
          onClick={() => uredi((dani) => [...dani, { key: noviKljuc(dani), name: t.dan(dani.length + 1), focus: '', exercises: [] }])}
          className="mt-4"
        >
          {t.dodajDan}
        </Gumb>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Gumb onClick={() => void spremi()} disabled={radi} className="flex-1">
          {radi ? t.spremam : t.spremi}
        </Gumb>
        <a href="/treniraj" className="veza">
          {t.natrag}
        </a>
      </div>

      <p role="status" className="mt-2 px-1 text-[0.9375rem] text-muted">
        {poruka ?? ''}
      </p>

      {birac !== null && v.days[birac] ? (
        <BiracVjezbi
          dan={v.days[birac].name || t.dan(birac + 1)}
          baza={baza}
          greska={greska}
          dodane={v.days[birac].exercises.map((e) => e.name)}
          onDodaj={(x) =>
            promijeniVjezbe(birac, (vj) => [...vj, typeof x === 'string' ? { name: x, muscle: '', sets: 3, repsMin: 8, repsMax: 12 } : izBaze(x)])
          }
          onZatvori={() => setBirac(null)}
        />
      ) : null}
    </main>
  );
}
