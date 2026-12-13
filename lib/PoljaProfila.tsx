'use client';

import { useId, useMemo } from 'react';
import { ACTIVITY_FACTORS, REGIMES, imaPodatkeZaCiljeve, type Profil } from '@/lib/profil';
import { targetsForDay, type RegimeId } from '@/src/domain/regimes';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';

const useT = () => poruke(useJezik()).profilForma;

// Polja profila koja dijele Profil i Dobrodošli, da oba ekrana pitaju isto i isto spremaju.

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
  const j = useJezik();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="oznaka">
        {label}
        {jedinica ? <span className="sr-only">, {jedinica}</span> : null}
      </label>
      {/* Jedinica stoji u polju, kao u iOS formama; fokus se vidi na cijelom polju. */}
      <div className="polje mt-1 flex items-center gap-1.5 focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-acc focus-within:outline">
        <input
          id={id}
          inputMode={decimalno ? 'decimal' : 'numeric'}
          autoComplete="off"
          defaultValue={vrijednost > 0 ? (j === 'en' ? String(vrijednost) : String(vrijednost).replace('.', ',')) : ''}
          onChange={(e) => onChange(broj(e.target.value), e.target.value)}
          aria-describedby={pomoc ? `${id}-p` : undefined}
          className="w-full min-w-0 bg-transparent outline-none"
        />
        {jedinica ? (
          <span aria-hidden="true" className="shrink-0 text-muted">
            {jedinica}
          </span>
        ) : null}
      </div>
      {pomoc ? (
        <p id={`${id}-p`} className="mt-1 text-[0.8125rem] text-muted">
          {pomoc}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Jedna od nekoliko opcija kao radio grupa: tipkovnica, citac ekrana i dodir rade isto.
 * Izgleda kao iOS segmentirani izbor.
 */
export function Izbor<T extends string>({
  legenda,
  opcije,
  vrijednost,
  onChange,
}: {
  legenda: string;
  opcije: { id: T; naziv: string }[];
  vrijednost: T;
  onChange: (v: T) => void;
  /** Zadrzano zbog starih poziva; segment uvijek stane u jedan red. */
  stupci?: 1 | 2 | 3;
}) {
  const ime = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="oznaka">{legenda}</legend>
      <div className="segment mt-1.5">
        {opcije.map((o) => (
          <label
            key={o.id}
            data-izabrano={o.id === vrijednost}
            className="cursor-pointer text-center has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-acc"
          >
            <input type="radio" name={ime} value={o.id} checked={o.id === vrijednost} onChange={() => onChange(o.id)} className="sr-only" />
            {o.naziv}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SpolPolje({ p, postavi }: { p: Profil; postavi: (k: 'sex', v: Profil['sex']) => void }) {
  const t = useT();
  return (
    <Izbor
      legenda={t.spol}
      opcije={[
        { id: 'female', naziv: t.zensko },
        { id: 'male', naziv: t.musko },
      ]}
      vrijednost={p.sex}
      onChange={(v) => postavi('sex', v)}
    />
  );
}

export function AktivnostPolje({ p, postavi }: { p: Profil; postavi: (k: 'aktivnost', v: Profil['aktivnost']) => void }) {
  const id = useId();
  const t = useT();
  return (
    <div>
      <label htmlFor={id} className="oznaka">
        {t.kretanje}
      </label>
      <select
        id={id}
        value={p.aktivnost}
        onChange={(e) => postavi('aktivnost', e.target.value as Profil['aktivnost'])}
        className="polje mt-1"
      >
        {Object.keys(ACTIVITY_FACTORS)
          .filter((k) => k in t.aktivnosti)
          .map((k) => (
            <option key={k} value={k}>
              {t.aktivnosti[k]}
            </option>
          ))}
      </select>
    </div>
  );
}

export function RezimPolje({ p, postavi }: { p: Profil; postavi: (k: 'rezim', v: RegimeId) => void }) {
  const t = useT();
  return (
    <div>
      <Izbor
        legenda={t.cilj}
        stupci={3}
        opcije={(Object.keys(REGIMES) as RegimeId[]).map((id) => ({ id, naziv: t.rezimi[id] ?? REGIMES[id].label }))}
        vrijednost={p.rezim}
        onChange={(v) => postavi('rezim', v)}
      />
      <p className="mt-2 text-[0.9375rem] text-muted">{t.rezimiOpis[p.rezim] ?? REGIMES[p.rezim]?.summary}</p>
    </div>
  );
}

/** Dnevni ciljevi iz motora za dan treninga i dan odmora. */
export function Ciljevi({ p }: { p: Profil }) {
  const t = useT();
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
    return <p className="text-[0.9375rem] text-muted">{t.upisi}</p>;
  }

  return (
    <table className="w-full text-[0.9375rem]">
      <caption className="sr-only">{t.dnevni}</caption>
      <thead>
        <tr className="text-[0.8125rem] text-muted">
          <th scope="col" className="pb-2 text-left font-normal">
            {t.dan}
          </th>
          <th scope="col" className="pb-2 text-right font-normal">
            kcal
          </th>
          <th scope="col" className="pb-2 text-right font-normal">
            {t.proteini}
          </th>
          <th scope="col" className="pb-2 text-right font-normal">
            {t.uh}
          </th>
          <th scope="col" className="pb-2 text-right font-normal">
            {t.masti}
          </th>
        </tr>
      </thead>
      <tbody>
        {(
          [
            [t.trening, ciljevi.trening],
            [t.odmor, ciljevi.odmor],
          ] as const
        ).map(([naziv, c]) => (
          <tr key={naziv} className="border-t border-line">
            <th scope="row" className="py-2.5 text-left font-medium">
              {naziv}
            </th>
            <td className="broj py-2.5 text-right text-[1.1875rem]">{c.kcal}</td>
            <td className="py-2.5 text-right">{c.proteinG} g</td>
            <td className="py-2.5 text-right">{c.carbsG} g</td>
            <td className="py-2.5 text-right">{c.fatG} g</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
