'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { citaj, danas, obujam, zbrojiHranu, type Checkini, type Hrana, type Log } from '@/lib/store';
import { dnevniCiljevi, imaProfil } from '@/lib/profil';
import { useSinkronizacija } from '@/lib/sync';

export function Pregled() {
  const [log, setLog] = useState<Log>({});
  const [checkini, setCheckini] = useState<Checkini>({});
  const [hrana, setHrana] = useState<Hrana>({});
  const [spreman, setSpreman] = useState(false);
  const [cilj, setCilj] = useState<ReturnType<typeof dnevniCiljevi>>(null);

  const ucitaj = useCallback(() => {
    setLog(citaj<Log>('log'));
    setCheckini(citaj<Checkini>('checkin'));
    setHrana(citaj<Hrana>('hrana'));
    setSpreman(imaProfil());
    setCilj(dnevniCiljevi('training'));
  }, []);

  useEffect(() => {
    ucitaj();
  }, [ucitaj]);

  useSinkronizacija(ucitaj);

  const d = danas();
  const t = obujam(log, d);
  const jelo = zbrojiHranu(hrana[d]);

  const [zadnji, prije] = useMemo(
    () =>
      Object.entries(checkini)
        .filter(([, c]) => c.kg)
        .sort((a, b) => (a[0] < b[0] ? 1 : -1)),
    [checkini],
  );

  const razlika =
    zadnji && prije && zadnji[1].kg && prije[1].kg
      ? (Number(zadnji[1].kg) - Number(prije[1].kg)).toFixed(1)
      : null;

  return (
    <section className="mt-8">
      {!spreman ? (
        <a href="/profil" className="mb-6 block rounded-sm border border-line px-4 py-3 text-sm">
          Ciljevi su još primjer. <span className="underline">Podesi profil</span> pa se kalorije računaju iz tvojih brojeva.
        </a>
      ) : null}
      <div className="grid gap-px sm:grid-cols-3">
        <a href="/treniraj" className="border-t border-line py-4 sm:border-t-0 sm:border-l sm:pl-4">
          <p className="text-sm text-muted">Trening danas</p>
          <p className="mt-1 text-3xl font-semibold">{t.kg}</p>
          <p className="text-xs text-muted">kg obujam · {t.serija} serija</p>
        </a>
        <a href="/checkin" className="border-t border-line py-4 sm:border-t-0 sm:border-l sm:pl-4">
          <p className="text-sm text-muted">Težina</p>
          <p className="mt-1 text-3xl font-semibold">{zadnji?.[1].kg ?? '–'}</p>
          <p className="text-xs text-muted">
            {razlika ? `${Number(razlika) > 0 ? '+' : ''}${razlika} kg` : zadnji ? zadnji[0] : 'nema check-ina'}
          </p>
        </a>
        <a href="/hrana" className="border-t border-line py-4 sm:border-t-0 sm:border-l sm:pl-4">
          <p className="text-sm text-muted">Hrana danas</p>
          <p className="mt-1 text-3xl font-semibold">{Math.round(jelo.kcal)}</p>
          <p className="text-xs text-muted">
            {cilj ? `od ${cilj.kcal} kcal · P ${Math.round(jelo.p)}/${cilj.proteinG}` : 'profil nije popunjen'}
          </p>
        </a>
      </div>

      <a
        href="/treniraj"
        className="mt-6 block w-full rounded-sm bg-ink px-5 py-4 text-center text-base font-medium text-paper"
      >
        Treniraj danas
      </a>
      <div className="mt-3 grid grid-cols-2 gap-3 text-center text-sm">
        <a href="/checkin" className="rounded-sm border border-line px-4 py-3">
          Check-in
        </a>
        <a href="/kalendar" className="rounded-sm border border-line px-4 py-3">
          Kalendar
        </a>
      </div>
    </section>
  );
}
