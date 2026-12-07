'use client';

import { useState } from 'react';

const tjedniDan = new Intl.DateTimeFormat('hr-HR', { weekday: 'long' });
const kratki = new Intl.DateTimeFormat('hr-HR', { day: 'numeric', month: 'short' });

export type DanAzm = { datum: string; azm: number };

const datum = (iso: string) => new Date(`${iso}T12:00:00`);

/**
 * Sedam stupaca aktivnih zona minuta. Stupac se može odabrati mišem ili
 * dodirom, a ispod grafa piše koji je dan, koliko minuta i kako stoji prema
 * prosjeku tjedna. Bez toga graf ne kaže ni što mjeri ni koliko.
 */
export function TrakaTjedna({ dani }: { dani: DanAzm[] }) {
  const [odabran, postavi] = useState(Math.max(0, dani.length - 1));
  const najveci = Math.max(...dani.map((d) => d.azm), 1);
  const najveciDan = dani.reduce((a, d) => (d.azm > a.azm ? d : a), dani[0]);
  const prosjek = dani.reduce((zbroj, d) => zbroj + d.azm, 0) / dani.length;
  const izabran = dani[odabran];

  return (
    <div>
      <div className="mt-3 flex h-24 items-end gap-1.5">
        {dani.map((d, i) => (
          <button
            key={d.datum}
            type="button"
            aria-pressed={i === odabran}
            aria-label={`${tjedniDan.format(datum(d.datum))}, ${kratki.format(datum(d.datum))}: ${d.azm} minuta u aktivnim zonama`}
            onMouseEnter={() => postavi(i)}
            onFocus={() => postavi(i)}
            onClick={() => postavi(i)}
            className="group flex min-h-11 flex-1 cursor-pointer flex-col items-center justify-end gap-1 rounded-[0.375rem]"
          >
            <span className={i === odabran ? 'broj text-[0.75rem]' : 'text-[0.75rem] tabular-nums text-muted'}>
              {d.azm}
            </span>
            <span
              className={
                i === odabran
                  ? 'w-full rounded-[0.375rem] bg-srce'
                  : d.azm > 0
                    ? 'w-full rounded-[0.375rem] bg-srce/35 group-hover:bg-srce/60'
                    : 'w-full rounded-[0.375rem] bg-fill'
              }
              style={{ height: `${Math.max(3, (d.azm / najveci) * 56)}px` }}
            />
          </button>
        ))}
      </div>

      <div className="mt-1 flex gap-1.5">
        {dani.map((d, i) => (
          <span
            key={d.datum}
            className={
              i === odabran ? 'flex-1 text-center text-[0.6875rem] font-semibold' : 'flex-1 text-center text-[0.6875rem] text-muted'
            }
          >
            {kratki.format(datum(d.datum))}
          </span>
        ))}
      </div>

      <p className="mt-3 text-[0.9375rem]">
        <span className="capitalize">{tjedniDan.format(datum(izabran.datum))}</span>,{' '}
        {kratki.format(datum(izabran.datum))}: {izabran.azm === 0 ? 'bez aktivnih zona' : `${izabran.azm} min u aktivnim zonama`}
      </p>
      <p className="text-[0.9375rem] text-muted">
        Prosjek tjedna {Math.round(prosjek)} min
        {najveciDan.azm > 0
          ? najveciDan.datum === izabran.datum
            ? ', ovo je najviše ovaj tjedan.'
            : `, najviše ${najveciDan.azm} min, ${kratki.format(datum(najveciDan.datum))}.`
          : '.'}
      </p>
    </div>
  );
}
