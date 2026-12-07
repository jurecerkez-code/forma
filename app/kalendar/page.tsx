'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Nav } from '@/lib/Nav';
import { ChevronLeft, ChevronRight, Dumbbell, PersonStanding, Utensils } from 'lucide-react';
import { cn } from '@/lib/ui';
import { citaj, danas, obujam, zbrojiHranu, type Checkini, type Hrana, type Log } from '@/lib/store';
import { useSinkronizacija } from '@/lib/sync';
import { useSlike } from '@/lib/slike';
import { prikaziDatum } from '@/src/domain/dates';

const DANI_PUNO = ['Ponedjeljak', 'Utorak', 'Srijeda', 'Četvrtak', 'Petak', 'Subota', 'Nedjelja'];

const MJESECI = ['siječanj', 'veljača', 'ožujak', 'travanj', 'svibanj', 'lipanj', 'srpanj', 'kolovoz', 'rujan', 'listopad', 'studeni', 'prosinac'];
const DANI = ['pon', 'uto', 'sri', 'čet', 'pet', 'sub', 'ned'];

export default function Kalendar() {
  const [pomak, setPomak] = useState(0);
  const [log, setLog] = useState<Log>({});
  const [checkini, setCheckini] = useState<Checkini>({});
  const [hrana, setHrana] = useState<Hrana>({});
  const [odabran, setOdabran] = useState(danas());

  const ucitaj = useCallback(() => {
    setLog(citaj<Log>('log'));
    setCheckini(citaj<Checkini>('checkin'));
    setHrana(citaj<Hrana>('hrana'));
  }, []);

  useEffect(() => ucitaj(), [ucitaj]);
  useSinkronizacija(ucitaj);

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
  const izvor = useSlike(d.checkin?.foto ?? []);

  const opisCelije = (kljuc: string, dan: number) => {
    const p = podaci(kljuc);
    const dijelovi = [`${dan}.`];
    if (p.obujam.serija > 0) dijelovi.push(`trening ${p.obujam.serija} serija`);
    if (p.checkin) dijelovi.push('check-in');
    if (p.hranaKcal > 0) dijelovi.push(`${Math.round(p.hranaKcal)} kcal`);
    return dijelovi.join(', ');
  };

  return (
    <main className="stranica">
      <Nav />

      <div className="mt-2 flex items-end justify-between gap-3">
        <h1 className="naslov" aria-live="polite">
          {MJESECI[osnova.getMonth()].charAt(0).toUpperCase() + MJESECI[osnova.getMonth()].slice(1)} {osnova.getFullYear()}
        </h1>
        <div className="flex items-center">
          <button type="button" onClick={() => setPomak(pomak - 1)} className="veza px-2" aria-label="Prethodni">
            <ChevronLeft aria-hidden="true" className="size-6" strokeWidth={2.4} />
          </button>
          <button
            type="button"
            onClick={() => {
              setPomak(0);
              setOdabran(danas());
            }}
            className="veza px-2 font-medium"
          >
            Danas
          </button>
          <button type="button" onClick={() => setPomak(pomak + 1)} className="veza px-2" aria-label="Sljedeći">
            <ChevronRight aria-hidden="true" className="size-6" strokeWidth={2.4} />
          </button>
        </div>
      </div>

      <div className="kartica px-2">
        <div aria-hidden="true" className="grid grid-cols-7 text-center text-[0.8125rem] font-medium text-muted">
          {DANI.map((n) => (
            <div key={n} className="pb-2">
              {n}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-1">
          {celije.map((c) => {
            const p = c.dan ? podaci(c.kljuc) : null;
            const aktivan = c.kljuc === odabran;
            const jeDanas = c.kljuc === danas();
            return (
              <button
                key={c.kljuc}
                type="button"
                disabled={!c.dan}
                aria-hidden={!c.dan || undefined}
                aria-label={c.dan ? opisCelije(c.kljuc, c.dan) : undefined}
                aria-pressed={c.dan ? aktivan : undefined}
                onClick={() => setOdabran(c.kljuc)}
                className="flex min-h-12 flex-col items-center justify-start gap-1 rounded-sm py-1 disabled:invisible"
              >
                {c.dan ? (
                  <>
                    <span
                      className={cn(
                        'grid size-8 place-items-center rounded-full text-[1rem] tabular-nums',
                        aktivan ? 'bg-acc-fill font-semibold text-na-acc' : jeDanas ? 'font-semibold text-acc' : '',
                      )}
                    >
                      {c.dan}
                    </span>
                    <span className="flex h-1.5 items-center gap-0.5">
                      {p && p.obujam.serija > 0 ? <span className="size-1.5 rounded-full bg-trening" title={`${p.obujam.kg} kg`} /> : null}
                      {p && p.checkin ? (
                        <span className="size-1.5 rounded-full bg-tijelo" title={p.checkin.kg ? `${p.checkin.kg} kg` : 'check-in'} />
                      ) : null}
                      {p && p.hranaKcal > 0 ? <span className="size-1.5 rounded-full bg-hrana" title={`${Math.round(p.hranaKcal)} kcal`} /> : null}
                    </span>
                  </>
                ) : null}
              </button>
            );
          })}
        </div>

        <p aria-hidden="true" className="mt-3 flex justify-center gap-4 text-[0.75rem] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-trening" /> trening
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-tijelo" /> check-in
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-hrana" /> hrana
          </span>
        </p>
      </div>

      <section aria-labelledby="dan-detalj" className="kartica">
        <h2 id="dan-detalj" className="text-[1.1875rem] font-semibold">
          {DANI_PUNO[(new Date(`${odabran}T12:00:00`).getDay() + 6) % 7]}, {prikaziDatum(odabran)}
        </h2>

        <div className="mt-3 grid grid-cols-3 gap-3">
          <div className="panel px-3">
            <p className="flex items-center gap-1 text-[0.8125rem] font-semibold text-trening-tekst">
              <Dumbbell aria-hidden="true" className="size-3.5" strokeWidth={2.6} />
              Trening
            </p>
            <p className="broj mt-1 text-[1.375rem]">{d.obujam.kg}</p>
            <p className="text-[0.75rem] text-muted">kg obujma, {d.obujam.serija} serija</p>
          </div>
          <div className="panel px-3">
            <p className="flex items-center gap-1 text-[0.8125rem] font-semibold text-tijelo-tekst">
              <PersonStanding aria-hidden="true" className="size-3.5" strokeWidth={2.6} />
              Težina
            </p>
            <p className="broj mt-1 text-[1.375rem]">{d.checkin?.kg ? d.checkin.kg.replace('.', ',') : '–'}</p>
            <p className="text-[0.75rem] text-muted">kg jutro</p>
          </div>
          <div className="panel px-3">
            <p className="flex items-center gap-1 text-[0.8125rem] font-semibold text-hrana-tekst">
              <Utensils aria-hidden="true" className="size-3.5" strokeWidth={2.6} />
              Hrana
            </p>
            <p className="broj mt-1 text-[1.375rem]">{Math.round(d.hranaKcal) || 0}</p>
            <p className="text-[0.75rem] text-muted">kcal</p>
          </div>
        </div>

        {d.checkin ? (
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem]">
            {[
              ['Struk', d.checkin.struk],
              ['Ruka', d.checkin.ruka],
              ['Bedro', d.checkin.noga],
            ].map(([k, v]) => (
              <span key={String(k)} className="text-muted">
                {k} <span className="font-semibold text-ink">{v ? `${String(v).replace('.', ',')} cm` : '–'}</span>
              </span>
            ))}
          </div>
        ) : null}

        {d.checkin?.foto?.length ? (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {d.checkin.foto.map((f, i) =>
              izvor(f) ? (
                <img key={i} src={izvor(f)} alt={`Check-in slika ${i + 1}`} className="aspect-3/4 w-full rounded-sm object-cover" />
              ) : (
                <span key={i} className="flex aspect-3/4 items-center justify-center rounded-sm bg-fill text-[0.75rem] text-muted">
                  Slika {i + 1}
                </span>
              ),
            )}
          </div>
        ) : null}

        {obroci.length ? (
          <ul className="popis mt-4 border-t border-line text-[0.9375rem]">
            {obroci.map((o, i) => (
              <li key={i} className="flex justify-between gap-3 py-2">
                <span>{o.ime}</span>
                <span className="shrink-0 text-muted">{o.kcal} kcal</span>
              </li>
            ))}
          </ul>
        ) : null}

        {!d.obujam.serija && !d.checkin && !obroci.length ? (
          <p className="mt-4 text-[0.9375rem] text-muted">Za ovaj dan nema zapisa.</p>
        ) : null}
      </section>
    </main>
  );
}
