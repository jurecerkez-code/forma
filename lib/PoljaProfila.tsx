'use client';

import { useId, useMemo } from 'react';
import { ACTIVITY_FACTORS, REGIMES, imaPodatkeZaCiljeve, type Profil } from '@/lib/profil';
import { targetsForDay, type RegimeId } from '@/src/domain/regimes';

// Polja profila koja dijele Profil i Dobrodošli, da oba ekrana pitaju isto i isto spremaju.

export const NAZIVI_AKTIVNOSTI: Record<string, string> = {
  sedentary: 'Sjedeći posao, malo hodanja',
  light: 'Lagano aktivan, nešto hodanja',
  moderate: 'Umjereno aktivan, puno na nogama',
  heavy: 'Fizički posao',
  athlete: 'Sportaš, dva treninga dnevno',
};

const broj = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export function BrojPolje({
  label,
  jedinica,
  vrijednost,
  onChange,
  decimalno = false,
  pomoc,
}: {
  label: string;
  jedinica?: string;
  vrijednost: number;
  onChange: (n: number, tekst: string) => void;
  decimalno?: boolean;
  pomoc?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="oznaka">
        {label}
        {jedinica ? <span className="sr-only">, {jedinica}</span> : null}
      </label>
      <div className="mt-1 flex items-baseline gap-2">
        <input
          id={id}
          inputMode={decimalno ? 'decimal' : 'numeric'}
          autoComplete="off"
          defaultValue={vrijednost > 0 ? String(vrijednost).replace('.', ',') : ''}
          onChange={(e) => onChange(broj(e.target.value), e.target.value)}
          aria-describedby={pomoc ? `${id}-p` : undefined}
          className="polje text-lg"
        />
        {jedinica ? (
          <span aria-hidden="true" className="text-sm text-muted">
            {jedinica}
          </span>
        ) : null}
      </div>
      {pomoc ? (
        <p id={`${id}-p`} className="mt-1 text-xs text-muted">
          {pomoc}
        </p>
      ) : null}
    </div>
  );
}

/** Dvije ili vise opcija kao radio grupa: tipkovnica, citac ekrana i dodir rade isto. */
export function Izbor<T extends string>({
  legenda,
  opcije,
  vrijednost,
  onChange,
  stupci = 2,
}: {
  legenda: string;
  opcije: { id: T; naziv: string; opis?: string }[];
  vrijednost: T;
  onChange: (v: T) => void;
  stupci?: 1 | 2 | 3;
}) {
  const ime = useId();
  const mreza = stupci === 3 ? 'sm:grid-cols-3' : stupci === 2 ? 'grid-cols-2' : '';
  return (
    <fieldset>
      <legend className="oznaka">{legenda}</legend>
      <div className={`mt-2 grid gap-2 ${mreza}`}>
        {opcije.map((o) => {
          const odabrano = o.id === vrijednost;
          return (
            <label
              key={o.id}
              className={`flex min-h-11 cursor-pointer flex-col justify-center rounded-sm border px-3 py-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${
                odabrano ? 'border-ink bg-ink text-paper' : 'border-edge text-ink hover:bg-card'
              }`}
            >
              <input
                type="radio"
                name={ime}
                value={o.id}
                checked={odabrano}
                onChange={() => onChange(o.id)}
                className="sr-only"
              />
              <span className="text-sm font-semibold">{o.naziv}</span>
              {o.opis ? <span className={`text-xs ${odabrano ? 'text-paper/80' : 'text-muted'}`}>{o.opis}</span> : null}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function SpolPolje({ p, postavi }: { p: Profil; postavi: (k: 'sex', v: Profil['sex']) => void }) {
  return (
    <Izbor
      legenda="Spol, za formulu bazalnog metabolizma"
      opcije={[
        { id: 'female', naziv: 'Žensko' },
        { id: 'male', naziv: 'Muško' },
      ]}
      vrijednost={p.sex}
      onChange={(v) => postavi('sex', v)}
    />
  );
}

export function AktivnostPolje({ p, postavi }: { p: Profil; postavi: (k: 'aktivnost', v: Profil['aktivnost']) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="oznaka">
        Kretanje izvan treninga
      </label>
      <select
        id={id}
        value={p.aktivnost}
        onChange={(e) => postavi('aktivnost', e.target.value as Profil['aktivnost'])}
        className="polje mt-1"
      >
        {Object.keys(ACTIVITY_FACTORS)
          .filter((k) => k in NAZIVI_AKTIVNOSTI)
          .map((k) => (
            <option key={k} value={k}>
              {NAZIVI_AKTIVNOSTI[k]}
            </option>
          ))}
      </select>
    </div>
  );
}

export function RezimPolje({ p, postavi }: { p: Profil; postavi: (k: 'rezim', v: RegimeId) => void }) {
  return (
    <div>
      <Izbor
        legenda="Cilj"
        stupci={3}
        opcije={(Object.keys(REGIMES) as RegimeId[]).map((id) => ({ id, naziv: REGIMES[id].label }))}
        vrijednost={p.rezim}
        onChange={(v) => postavi('rezim', v)}
      />
      <p className="mt-2 text-sm text-muted">{REGIMES[p.rezim]?.summary}</p>
    </div>
  );
}

/** Dnevni ciljevi iz motora za dan treninga i dan odmora. */
export function Ciljevi({ p }: { p: Profil }) {
  const ciljevi = useMemo(() => {
    if (!imaPodatkeZaCiljeve(p)) return null;
    try {
      const tijelo = {
        sex: p.sex,
        age: Number(p.godina),
        heightCm: Number(p.visinaCm),
        weightKg: Number(p.tezinaKg),
        activity: p.aktivnost,
      };
      return {
        trening: targetsForDay(tijelo, p.rezim, Number(p.danaTjedno), 'training'),
        odmor: targetsForDay(tijelo, p.rezim, Number(p.danaTjedno), 'rest'),
      };
    } catch {
      return null;
    }
  }, [p]);

  if (!ciljevi) {
    return <p className="text-sm text-muted">Upiši godine, visinu, težinu i broj treninga pa ovdje vidiš svoje brojeve.</p>;
  }

  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Dnevni ciljevi</caption>
      <thead>
        <tr className="text-muted">
          <th scope="col" className="py-2 text-left font-normal">
            Dan
          </th>
          <th scope="col" className="py-2 text-right font-normal">
            kcal
          </th>
          <th scope="col" className="py-2 text-right font-normal">
            Proteini
          </th>
          <th scope="col" className="py-2 text-right font-normal">
            UH
          </th>
          <th scope="col" className="py-2 text-right font-normal">
            Masti
          </th>
        </tr>
      </thead>
      <tbody>
        {(
          [
            ['Trening', ciljevi.trening],
            ['Odmor', ciljevi.odmor],
          ] as const
        ).map(([naziv, c]) => (
          <tr key={naziv} className="border-t border-line">
            <th scope="row" className="py-2 text-left font-normal">
              {naziv}
            </th>
            <td className="py-2 text-right text-base font-semibold">{c.kcal}</td>
            <td className="py-2 text-right">{c.proteinG} g</td>
            <td className="py-2 text-right">{c.carbsG} g</td>
            <td className="py-2 text-right">{c.fatG} g</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
