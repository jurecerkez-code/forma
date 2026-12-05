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
      <div className="mt-2 flex h-20 items-end gap-1.5">
        {dani.map((d, i) => (
          <button
            key={d.datum}
            type="button"
            aria-pressed={i === odabran}
            aria-label={`${tjedniDan.format(datum(d.datum))}, ${kratki.format(datum(d.datum))}: ${d.azm} minuta u aktivnim zonama`}
            onMouseEnter={() => postavi(i)}
            onFocus={() => postavi(i)}
            onClick={() => postavi(i)}
            className="group flex flex-1 cursor-pointer flex-col items-center justify-end gap-1 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc"
          >
            <span className={i === odabran ? 'text-[10px] tabular-nums' : 'text-[10px] tabular-nums text-muted'}>
              {d.azm}
            </span>
            <span
              className={
                i === odabran
                  ? 'w-full rounded-sm bg-ink'
                  : d.azm > 0
                    ? 'w-full rounded-sm bg-acc/70 group-hover:bg-acc'
                    : 'w-full rounded-sm bg-line'
              }
              style={{ height: `${Math.max(2, (d.azm / najveci) * 44)}px` }}
            />
          </button>
        ))}
      </div>

      <div className="mt-1 flex gap-1.5">
        {dani.map((d, i) => (
          <span
            key={d.datum}
            className={
              i === odabran ? 'flex-1 text-center text-[10px]' : 'flex-1 text-center text-[10px] text-muted'
            }
          >
            {kratki.format(datum(d.datum))}
          </span>
        ))}
      </div>

      <p className="mt-3 text-sm">
        <span className="capitalize">{tjedniDan.format(datum(izabran.datum))}</span>,{' '}
        {kratki.format(datum(izabran.datum))}
        <span className="text-muted"> · </span>
        {izabran.azm === 0 ? 'bez aktivnih zona' : `${izabran.azm} min u aktivnim zonama`}
      </p>
      <p className="text-xs text-muted">
        prosjek tjedna {Math.round(prosjek)} min
        {najveciDan.azm > 0
          ? najveciDan.datum === izabran.datum
            ? ' · najviše ovaj tjedan'
            : ` · najviše ${najveciDan.azm} min, ${kratki.format(datum(najveciDan.datum))}`
          : ''}
      </p>
    </div>
  );
}
