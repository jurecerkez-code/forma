'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ExerciseMedia } from '@/lib/exercises';
import { Nav } from '@/lib/Nav';
import { obujam, type Log as StoreLog } from '@/lib/store';
import { posalji, useSinkronizacija } from '@/lib/sync';
import { rekord, sazetak, zadnji } from '@/lib/povijest';
import { vlastitiProgram } from '@/lib/vlastiti';
import { zapisiTreningNaVremensku } from '@/lib/actions';
import { minuteIzmedju, minuteVjezbi, noviRekordi, obujamKljuca, type VrijemeTreninga } from '@/src/domain/sesija';
import { prikaziDatum } from '@/src/domain/dates';
import { nazivMisica } from '@/src/domain/programs';
import { oblikSerija } from '@/src/domain/izvjestaj';

export type Vjezba = {
  name: string;
  muscle: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  rirTarget: number;
  incrementKg: number;
  media: ExerciseMedia | null;
};

export type Dan = { key: string; name: string; focus: string[]; exercises: Vjezba[] };
export type Program = { id: string; name: string; summary: string; daysPerWeek: number; days: Dan[] };

type SetLog = { kg: string; reps: string; gotov: boolean };
type Log = Record<string, Record<string, Record<string, SetLog[]>>>;

const KLJUC = 'forma:log';
const VRIJEME = 'forma:vrijeme';

type Vrijeme = VrijemeTreninga;
type SvaVremena = Record<string, Record<string, Vrijeme>>;

function citajVremena(): SvaVremena {
  try {
    return JSON.parse(localStorage.getItem(VRIJEME) ?? '{}') as SvaVremena;
  } catch {
    return {};
  }
}

// Trening zavrsi pa salje na vremensku. Ako mreze nema, salje se pri prvom
// sljedecem otvaranju, jer se u localStorage pamti sto je vec poslano.
const VREMENSKA = 'forma:vremenska';

function posaljiNaVremensku(datum: string, kljuc: string, v: Vrijeme) {
  if (!v.do) return;
  const oznaka = `${datum}:${kljuc}:${v.do}`;
  if (localStorage.getItem(VREMENSKA) === oznaka) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const vjezbe = Object.entries(v.vjezbe ?? {})
    .filter(([, t]) => t.od && t.do)
    .map(([ime, t]) => ({ ime, od: t.od, do: t.do as string }));

  zapisiTreningNaVremensku({ datum, kljuc, od: v.od, do: v.do, vjezbe })
    .then((r) => {
      if ('ok' in r && r.ok) localStorage.setItem(VREMENSKA, oznaka);
    })
    .catch(() => {
      // Bez mreze, probaj opet sljedeci put.
    });
}

function pisiVremena(v: SvaVremena) {
  localStorage.setItem(VRIJEME, JSON.stringify(v));
}

// Trajanje treninga za prikaz: m:ss do jednog sata, dalje h:mm:ss.
function trajanje(od: string, do_: string | null) {
  const sek = Math.max(0, Math.round(((do_ ? new Date(do_).getTime() : Date.now()) - new Date(od).getTime()) / 1000));
  const h = Math.floor(sek / 3600);
  const m = Math.floor((sek % 3600) / 60);
  const s = sek % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

function danas() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const velikoSlovo = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const brojTekst = (n: number) => String(n).replace('.', ',');

const minTekst = (m: number) => (m > 0 ? `${m} min` : 'manje od minute');

function citaj(): Log {
  try {
    return JSON.parse(localStorage.getItem(KLJUC) ?? '{}') as Log;
  } catch {
    return {};
  }
}

export function Sesija({ programi: ugradjeni }: { programi: Program[] }) {
  const [custom, setCustom] = useState<Program | null>(null);
  const programi = useMemo(
    () => [...ugradjeni.filter((p) => p.id !== 'custom'), custom].filter(Boolean) as Program[],
    [ugradjeni, custom],
  );

  const [programId, setProgramId] = useState(programi[0]?.id ?? 'ppl');
  const [danKey, setDanKey] = useState(programi[0]?.days[0]?.key ?? 'push');
  const [log, setLog] = useState<Log>({});
  const [vremena, setVremena] = useState<SvaVremena>({});
  const [otvorena, setOtvorena] = useState<string | null>(null);
  const datum = useMemo(danas, []);
  const kasnije = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vremenaRef = useRef<SvaVremena>({});

  const ucitaj = useCallback(() => {
    setLog(citaj());
    setVremena(citajVremena());
    setCustom(vlastitiProgram());
  }, []);

  useEffect(() => {
    ucitaj();
    const p = localStorage.getItem('forma:program');
    const d = localStorage.getItem('forma:dan');
    const izabran = programi.find((x) => x.id === p);
    if (izabran) {
      setProgramId(izabran.id);
      if (d && izabran.days.some((x) => x.key === d)) setDanKey(d);
      else setDanKey(izabran.days[0].key);
    }
  }, [programi, ucitaj]);

  useSinkronizacija(ucitaj);

  const program = programi.find((p) => p.id === programId) ?? programi[0];
  const dan = program.days.find((d) => d.key === danKey) ?? program.days[0];
  const kljuc = `${program.id}:${dan.key}`;

  vremenaRef.current = vremena;
  const vrijeme = vremena[datum]?.[kljuc] ?? null;

  function postaviVrijeme(novo: Vrijeme | null) {
    const sva = { ...citajVremena() };
    const zaDan = { ...(sva[datum] ?? {}) };
    if (novo) zaDan[kljuc] = novo;
    else delete zaDan[kljuc];
    sva[datum] = zaDan;
    pisiVremena(sva);
    setVremena(sva);
  }

  function nastaviTrening() {
    if (!vrijeme) return;
    postaviVrijeme({ ...vrijeme, do: null });
  }

  // Otvaranje vjezbe upravlja satom: nova vjezba zatvara prethodnu.
  function otvoriVjezbu(v: Vjezba) {
    const zatvori = otvorena === v.name;
    setOtvorena(zatvori ? null : v.name);
    const sva = citajVremena();
    const ses = sva[datum]?.[kljuc];
    const sada = new Date().toISOString();
    if (!ses) {
      // Prvi dodir s vjezbom pokrece i trening i sat te vjezbe.
      if (zatvori) return;
      postaviVrijeme({ od: sada, do: null, vjezbe: { [v.name]: { od: sada, do: null } } });
      return;
    }
    if (ses.do) return;
    const vj = { ...(ses.vjezbe ?? {}) };
    if (zatvori) {
      if (vj[v.name] && !vj[v.name].do) vj[v.name] = { ...vj[v.name], do: sada };
    } else {
      for (const [ime, t] of Object.entries(vj)) if (!t.do) vj[ime] = { ...t, do: sada };
      if (!vj[v.name]) vj[v.name] = { od: sada, do: null };
    }
    postaviVrijeme({ ...ses, vjezbe: vj });
  }

  function zavrsiTrening() {
    const sva = citajVremena();
    const ses = sva[datum]?.[kljuc];
    if (!ses || ses.do) return;
    const sada = new Date().toISOString();
    const vj = { ...(ses.vjezbe ?? {}) };
    for (const [ime, t] of Object.entries(vj)) if (!t.do) vj[ime] = { ...t, do: sada };
    const novo = { ...ses, do: sada, vjezbe: vj };
    postaviVrijeme(novo);
    setOtvorena(null);
    posaljiNaVremensku(datum, kljuc, novo);
  }

  // Zavrsen trening koji nije otisao na vremensku salje se kad se mreza vrati.
  useEffect(() => {
    const posalji = () => {
      const sva = citajVremena();
      const ses = sva[datum]?.[kljuc];
      if (ses?.do) posaljiNaVremensku(datum, kljuc, ses);
    };
    if (vrijeme?.do) posalji();
    window.addEventListener('online', posalji);
    return () => window.removeEventListener('online', posalji);
  }, [datum, kljuc, vrijeme]);

  // Sat kuca samo dok trening traje.
  useEffect(() => {
    if (!vrijeme || vrijeme.do) return;
    const t = setInterval(() => setVremena(citajVremena()), 1000);
    return () => clearInterval(t);
  }, [vrijeme]);

  function spremi(novi: Log) {
    setLog(novi);
    localStorage.setItem(KLJUC, JSON.stringify(novi));
    if (kasnije.current) clearTimeout(kasnije.current);
    kasnije.current = setTimeout(() => posalji('log', datum, novi[datum] ?? {}), 900);
  }

  function setovi(v: Vjezba): SetLog[] {
    return log[datum]?.[kljuc]?.[v.name] ?? Array.from({ length: v.sets }, () => ({ kg: '', reps: '', gotov: false }));
  }

  function promijeni(v: Vjezba, i: number, polje: keyof SetLog, vrijednost: string | boolean) {
    const novi: Log = structuredClone(log);
    const d = (novi[datum] ??= {});
    const s = (d[kljuc] ??= {});
    const lista = (s[v.name] ??= Array.from({ length: v.sets }, () => ({ kg: '', reps: '', gotov: false })));
    lista[i] = { ...lista[i], [polje]: vrijednost };
    spremi(novi);

    // Prva kvačica pokreće sat, da ne moraš misliti na gumb.
    if (polje === 'gotov' && vrijednost === true && !vremenaRef.current[datum]?.[kljuc]) {
      const sada = new Date().toISOString();
      postaviVrijeme({ od: sada, do: null, vjezbe: { [v.name]: { od: sada, do: null } } });
    }
  }

  const ukupno = dan.exercises.reduce((n, v) => n + v.sets, 0);
  const gotovo = dan.exercises.reduce((n, v) => n + setovi(v).filter((s) => s.gotov).length, 0);
  const vol = useMemo(() => obujam(log as StoreLog, datum), [log, datum]);

  return (
    <main className="stranica">
      <Nav />

      <div className="mt-6 flex flex-wrap items-end gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="program" className="oznaka">
            Program, {program.daysPerWeek} dana tjedno
          </label>
          <select
            id="program"
            value={programId}
            onChange={(e) => {
              const p = programi.find((x) => x.id === e.target.value);
              if (!p) return;
              setProgramId(p.id);
              setDanKey(p.days[0].key);
              setOtvorena(null);
              localStorage.setItem('forma:program', p.id);
            }}
            className="polje mt-1"
          >
            {programi.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <a href="/treniraj/vlastiti" className="veza text-sm text-muted">
          Složi vlastiti
        </a>
      </div>
      <p className="mt-2 text-sm text-muted">{program.summary}</p>

      <div role="group" aria-label="Dan programa" className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {program.days.map((d) => (
          <button
            key={d.key}
            type="button"
            aria-pressed={d.key === dan.key}
            onClick={() => {
              setDanKey(d.key);
              setOtvorena(null);
              localStorage.setItem('forma:dan', d.key);
            }}
            className={
              d.key === dan.key
                ? 'min-h-11 whitespace-nowrap rounded-sm bg-ink px-3 text-sm font-semibold text-paper'
                : 'min-h-11 whitespace-nowrap rounded-sm border border-edge px-3 text-sm'
            }
          >
            {d.name}
          </button>
        ))}
      </div>

      <section className="mt-8" aria-labelledby="dan-naslov">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 id="dan-naslov" className="naslov">
            {dan.name}
          </h1>
          <span className="text-sm text-muted">
            {prikaziDatum(datum)}, {gotovo} od {ukupno} {oblikSerija(ukupno)}
          </span>
        </div>
        <p className="mt-1 text-sm text-muted">{velikoSlovo(dan.focus.map(nazivMisica).join(', '))}</p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {vrijeme ? (
            <>
              <span className="text-lg tabular-nums" aria-live="off">
                {vrijeme.do ? `Trajanje ${trajanje(vrijeme.od, vrijeme.do)}` : `Traje ${trajanje(vrijeme.od, null)}`}
              </span>
              {vrijeme.do ? (
                <button type="button" onClick={nastaviTrening} className="gumb-sporedni">
                  Nastavi trening
                </button>
              ) : (
                <button type="button" onClick={zavrsiTrening} className="gumb-glavni">
                  Završi trening
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => postaviVrijeme({ od: new Date().toISOString(), do: null })}
              className="gumb-glavni"
            >
              Počni trening
            </button>
          )}
        </div>

        {vrijeme?.do ? <Sažetak log={log} datum={datum} kljuc={kljuc} vrijeme={vrijeme} /> : null}
      </section>

      <ol className="mt-8 border-t border-line">
        {dan.exercises.map((v) => {
          const otv = otvorena === v.name;
          const lista = setovi(v);
          const zavrseno = lista.filter((s) => s.gotov).length;
          const prije = zadnji(log as StoreLog, v.name, datum);
          const pr = rekord(log as StoreLog, v.name);
          const vVrijeme = vrijeme?.vjezbe?.[v.name] ?? null;

          return (
            <li key={v.name} className="border-b border-line">
              <button
                type="button"
                onClick={() => otvoriVjezbu(v)}
                aria-expanded={otv}
                aria-controls={`vjezba-${v.name.replace(/\W+/g, '-')}`}
                className="flex w-full items-center gap-4 py-4 text-left"
              >
                {v.media ? (
                  <img
                    src={v.media.images[0]}
                    alt=""
                    width={64}
                    height={64}
                    className="h-16 w-16 shrink-0 rounded-sm border border-line bg-card object-cover"
                  />
                ) : (
                  <span className="h-16 w-16 shrink-0 rounded-sm border border-line bg-card" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-medium">{v.name}</span>
                  <span className="mt-0.5 block text-sm text-muted">
                    {v.sets} {oblikSerija(v.sets)}, {v.repsMin} do {v.repsMax} ponavljanja, {nazivMisica(v.muscle)}
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-muted">
                    {prije ? `Zadnji put ${prikaziDatum(prije.datum)}: ${sazetak(prije)}` : 'Prvi put'}
                    {pr ? `. Rekord ${brojTekst(pr.kg)} kg x ${pr.reps}` : ''}
                  </span>
                </span>
                <span className="text-right text-sm text-muted">
                  <span className="block">
                    <span className="sr-only">Gotovo </span>
                    {zavrseno}/{v.sets}
                  </span>
                  {vVrijeme ? (
                    <span className="mt-0.5 block text-xs tabular-nums">
                      {vVrijeme.do ? minTekst(minuteIzmedju(vVrijeme.od, vVrijeme.do)) : trajanje(vVrijeme.od, null)}
                    </span>
                  ) : null}
                </span>
              </button>

              {otv ? (
                <div id={`vjezba-${v.name.replace(/\W+/g, '-')}`} className="pb-6">
                  {v.media ? (
                    <figure>
                      <div className="dvije-faze relative aspect-4/3 w-full overflow-hidden rounded-sm border border-line bg-card">
                        <img
                          src={v.media.images[0]}
                          alt={`${v.name}, početni položaj`}
                          className="anim-a absolute inset-0 h-full w-full object-contain"
                        />
                        <img
                          src={v.media.images[1]}
                          alt={`${v.name}, završni položaj`}
                          className="anim-b absolute inset-0 h-full w-full object-contain"
                        />
                      </div>
                      <figcaption className="mt-1 text-xs text-muted">Početni pa završni položaj, izmjenjuju se.</figcaption>
                    </figure>
                  ) : null}

                  {v.media ? (
                    <ul className="mt-3 space-y-1 text-sm text-muted">
                      {v.media.cues.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  ) : null}

                  <table className="mt-4 w-full text-sm">
                    <caption className="sr-only">Serije za {v.name}</caption>
                    <thead>
                      <tr className="text-muted">
                        <th scope="col" className="w-10 py-1 text-left font-normal">
                          Set
                        </th>
                        <th scope="col" className="py-1 text-left font-normal">
                          kg
                        </th>
                        <th scope="col" className="py-1 text-left font-normal">
                          Ponavljanja
                        </th>
                        <th scope="col" className="w-16 py-1 text-right font-normal">
                          Gotovo
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {lista.map((s, i) => (
                        <tr key={i} className="border-t border-line">
                          <td className="py-2 text-muted">{i + 1}</td>
                          <td className="py-2 pr-2">
                            <input
                              inputMode="decimal"
                              value={s.kg}
                              onChange={(e) => promijeni(v, i, 'kg', e.target.value)}
                              placeholder={prije?.setovi[i]?.kg || '0'}
                              aria-label={`Set ${i + 1}, kilogrami`}
                              className="polje w-20"
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <input
                              inputMode="numeric"
                              value={s.reps}
                              onChange={(e) => promijeni(v, i, 'reps', e.target.value)}
                              placeholder={prije?.setovi[i]?.reps || `${v.repsMin}-${v.repsMax}`}
                              aria-label={`Set ${i + 1}, ponavljanja`}
                              className="polje w-24"
                            />
                          </td>
                          <td className="py-1 text-right">
                            <label className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-end">
                              <input
                                type="checkbox"
                                checked={s.gotov}
                                onChange={(e) => promijeni(v, i, 'gotov', e.target.checked)}
                                className="h-6 w-6 accent-[var(--color-ink)]"
                              />
                              <span className="sr-only">Set {i + 1} gotov</span>
                            </label>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <p className="mt-3 text-sm text-muted">
                    Ostavi {v.rirTarget} ponavljanja u rezervi. Kad svi setovi dođu do {v.repsMax}, dodaj{' '}
                    {brojTekst(v.incrementKg)} kg.
                  </p>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      <p className="mt-auto pt-10 text-sm text-muted">
        Danas ukupno: <span className="text-ink">{new Intl.NumberFormat('hr-HR').format(vol.kg)} kg</span> obujma,{' '}
        {vol.serija} serija.
      </p>
    </main>
  );
}

// Sto je trening napravio: trajanje, obujam, rekordi i minute po vjezbi.
function Sažetak({ log, datum, kljuc, vrijeme }: { log: Log; datum: string; kljuc: string; vrijeme: Vrijeme }) {
  const ob = obujamKljuca(log, datum, kljuc);
  const reci = noviRekordi(log, datum, kljuc);
  const vjezbe = minuteVjezbi(vrijeme);
  const min = minuteIzmedju(vrijeme.od, vrijeme.do);
  const nf = new Intl.NumberFormat('hr-HR');

  return (
    <div className="mt-5 border border-line p-4">
      <p className="text-xs text-muted">Trening gotov</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{minTekst(min)}</p>
      <p className="mt-1 text-sm text-muted">
        {nf.format(ob.kg)} kg obujma, {ob.serija} serija, {ob.ponavljanja} ponavljanja
      </p>

      {reci.length ? (
        <>
          <p className="mt-4 text-xs text-muted">Rekordi</p>
          <ul className="mt-1 space-y-1 text-sm">
            {reci.map((r) => (
              <li key={r.vjezba}>
                {r.vjezba} {brojTekst(r.danas.kg)} kg x {r.danas.reps}
                <span className="text-muted">
                  {r.prije ? `, prije ${brojTekst(r.prije.kg)} kg x ${r.prije.reps}` : ', prvi put'}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {vjezbe.length ? (
        <>
          <p className="mt-4 text-xs text-muted">Po vježbama</p>
          <ul className="mt-1 space-y-1 text-sm">
            {vjezbe.map((x) => (
              <li key={x.ime} className="flex justify-between gap-4">
                <span className="truncate">{x.ime}</span>
                <span className="tabular-nums text-muted">{minTekst(x.minuta)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
