'use client';

import { useState } from 'react';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';
import { lokalizacija } from '@/src/domain/jezik';

export type DanAzm = { datum: string; azm: number };

const datum = (iso: string) => new Date(`${iso}T12:00:00`);

/**
 * Sedam stupaca aktivnih zona minuta. Stupac se može odabrati mišem ili
 * dodirom, a ispod grafa piše koji je dan, koliko minuta i kako stoji prema
 * prosjeku tjedna. Bez toga graf ne kaže ni što mjeri ni koliko.
 */
export function TrakaTjedna({ dani }: { dani: DanAzm[] }) {
  const j = useJezik();
  const t = poruke(j).tjedan;
  const tjedniDan = new Intl.DateTimeFormat(lokalizacija(j), { weekday: 'long' });
  const kratki = new Intl.DateTimeFormat(lokalizacija(j), { day: 'numeric', month: 'short' });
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
            aria-label={`${tjedniDan.format(datum(d.datum))}, ${kratki.format(datum(d.datum))}: ${t.minuta(d.azm)}`}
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
        {kratki.format(datum(izabran.datum))}: {izabran.azm === 0 ? t.bezZona : t.minUZonama(izabran.azm)}
      </p>
      <p className="text-[0.9375rem] text-muted">
        {t.prosjek(Math.round(prosjek))}
        {najveciDan.azm > 0
          ? najveciDan.datum === izabran.datum
            ? t.ovoNajvise
            : t.najvise(najveciDan.azm, kratki.format(datum(najveciDan.datum)))
          : '.'}
      </p>
    </div>
  );
}
