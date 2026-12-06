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
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <Nav />

      <div className="mt-6 flex items-baseline justify-between">
        <span className="text-sm text-muted">{program.daysPerWeek} dana tjedno</span>
        <span className="text-sm text-muted">{datum}</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {programi.map((p, i) => (
          <button
            key={p.id}
            onClick={() => {
              setProgramId(p.id);
              setDanKey(p.days[0].key);
              setOtvorena(null);
              localStorage.setItem('forma:program', p.id);
            }}
            className={
              (p.id === programId
                ? 'w-full rounded-sm bg-ink px-3 py-2 text-sm text-paper'
                : 'w-full rounded-sm border border-line px-3 py-2 text-sm text-muted') +
              (i === programi.length - 1 && programi.length % 2 === 1 ? ' col-span-2' : '')
            }
          >
            {p.name}
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted">{program.summary}</p>
        <a href="/treniraj/vlastiti" className="whitespace-nowrap text-sm text-muted underline">
          Uredi vlastiti
        </a>
      </div>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {program.days.map((d) => (
          <button
            key={d.key}
            onClick={() => {
              setDanKey(d.key);
              setOtvorena(null);
              localStorage.setItem('forma:dan', d.key);
            }}
            className={
              d.key === dan.key
                ? 'whitespace-nowrap border-b-2 border-ink px-2 pb-1 text-sm font-medium'
                : 'whitespace-nowrap px-2 pb-1 text-sm text-muted'
            }
          >
            {d.name}
          </button>
        ))}
      </div>

      <section className="mt-8">
        <div className="flex items-baseline justify-between">
          <h1 className="text-3xl font-semibold tracking-tight">{dan.name}</h1>
          <span className="text-sm text-muted">
            {gotovo}/{ukupno} serija
          </span>
        </div>
        <p className="mt-1 text-sm text-muted">{dan.focus.join(', ')}</p>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          {vrijeme ? (
            <>
              <span className="tabular-nums">
                {vrijeme.do ? `Trajanje ${trajanje(vrijeme.od, vrijeme.do)}` : `Traje ${trajanje(vrijeme.od, null)}`}
              </span>
              {vrijeme.do ? (
                <button onClick={nastaviTrening} className="text-muted underline underline-offset-4">
                  nastavi
                </button>
              ) : (
                <button onClick={zavrsiTrening} className="rounded-sm border border-ink px-3 py-1">
                  Završi trening
                </button>
              )}
            </>
          ) : (
            <button
              onClick={() => postaviVrijeme({ od: new Date().toISOString(), do: null })}
              className="rounded-sm border border-line px-3 py-1 text-muted"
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
              <button onClick={() => otvoriVjezbu(v)} className="flex w-full items-center gap-4 py-4 text-left">
                {v.media ? (
                  <img
                    src={v.media.images[0]}
                    alt={v.name}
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
                    {v.sets} serije · {v.repsMin}-{v.repsMax} ponavljanja · {v.muscle}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {prije ? `zadnji put ${prije.datum}: ${sazetak(prije)}` : 'prvi put'}
                    {pr ? ` · rekord ${pr.kg} kg x ${pr.reps}` : ''}
                  </span>
                </span>
                <span className="text-right text-sm text-muted">
                  <span className="block">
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
                <div className="pb-6">
                  {v.media ? (
                    <div className="relative aspect-4/3 w-full overflow-hidden rounded-sm border border-line bg-card">
                      <img src={v.media.images[0]} alt={`${v.name}, pocetak`} className="anim-a absolute inset-0 h-full w-full object-contain" />
                      <img src={v.media.images[1]} alt={`${v.name}, kraj`} className="anim-b absolute inset-0 h-full w-full object-contain" />
                    </div>
                  ) : null}

                  {v.media ? (
                    <ul className="mt-3 space-y-1 text-sm text-muted">
                      {v.media.cues.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  ) : null}

                  <table className="mt-4 w-full text-sm">
                    <thead>
                      <tr className="text-muted">
                        <th className="w-10 py-1 text-left font-normal">set</th>
                        <th className="py-1 text-left font-normal">kg</th>
                        <th className="py-1 text-left font-normal">ponavljanja</th>
                        <th className="w-14 py-1 text-right font-normal">gotovo</th>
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
                              className="w-20 border-b border-line bg-transparent py-1 text-base outline-none"
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <input
                              inputMode="numeric"
                              value={s.reps}
                              onChange={(e) => promijeni(v, i, 'reps', e.target.value)}
                              placeholder={prije?.setovi[i]?.reps || `${v.repsMin}-${v.repsMax}`}
                              className="w-24 border-b border-line bg-transparent py-1 text-base outline-none"
                            />
                          </td>
                          <td className="py-2 text-right">
                            <input
                              type="checkbox"
                              checked={s.gotov}
                              onChange={(e) => promijeni(v, i, 'gotov', e.target.checked)}
                              className="h-5 w-5 accent-black"
                              aria-label={`Set ${i + 1} gotov`}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <p className="mt-3 text-sm text-muted">
                    RIR {v.rirTarget} · +{v.incrementKg} kg kad svi setovi dođu do {v.repsMax}
                  </p>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      <footer className="mt-auto pt-10 text-xs text-muted">
        Danas: <span className="text-ink">{vol.kg} kg</span> obujma, {vol.serija} serija.
      </footer>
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
