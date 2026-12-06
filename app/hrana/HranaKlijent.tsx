'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { citaj, danas, obujam, pisi, zbrojiHranu, type Hrana, type Log, type Obrok } from '@/lib/store';
import { SASTOJCI, type Sastojak } from '@/lib/sastojci';
import { posalji, useSinkronizacija } from '@/lib/sync';
import { bezKvakica, traziUSDA, type Namirnica } from '@/lib/trazi';
import { dnevniCiljevi } from '@/lib/profil';

type RucniUnos = { ime: string; kcal: string; p: string; u: string; m: string };
const PRAZNO: RucniUnos = { ime: '', kcal: '', p: '', u: '', m: '' };
const br = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const dec = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

export function HranaKlijent() {
  const [ciljevi, setCiljevi] = useState<{ trening: ReturnType<typeof dnevniCiljevi>; odmor: ReturnType<typeof dnevniCiljevi> }>({
    trening: null,
    odmor: null,
  });
  const [datum, setDatum] = useState(danas());
  const [trenirano, setTrenirano] = useState(false);

  useEffect(() => {
    setCiljevi({ trening: dnevniCiljevi('training'), odmor: dnevniCiljevi('rest') });
  }, []);

  useEffect(() => {
    setTrenirano(obujam(citaj<Log>('log'), datum).serija > 0);
  }, [datum]);

  const cilj = trenirano ? ciljevi.trening : ciljevi.odmor;

  const [sve, setSve] = useState<Hrana>({});
  const [trazi, setTrazi] = useState('');
  const [izabran, setIzabran] = useState<Sastojak | null>(null);
  const [grama, setGrama] = useState('100');
  const [rucno, setRucno] = useState(false);
  const [novi, setNovi] = useState<RucniUnos>(PRAZNO);
  const [usda, setUsda] = useState<Namirnica[]>([]);
  const [barkod, setBarkod] = useState('');
  const [poruka, setPoruka] = useState<string | null>(null);

  async function osigurajBazu() {
    if (usda.length) return;
    const m = await import('@/lib/namirnice.json');
    setUsda(((m as { default?: Namirnica[] }).default ?? (m as unknown as Namirnica[])) as Namirnica[]);
  }

  async function poBarkodu(kod = barkod) {
    const c = kod.replace(/\D/g, '');
    if (c.length < 6) return;
    setPoruka('Tražim proizvod.');
    try {
      const r = await fetch(`/api/namirnica/${c}`);
      const d = await r.json();
      if (!r.ok) {
        setPoruka(d.greska ?? 'Nema tog proizvoda.');
        return;
      }
      setIzabran({ ime: d.ime, kcal: d.kcal, p: d.p, u: d.u, m: d.m } as Sastojak);
      setPoruka(`${d.ime}, ${d.kcal} kcal na 100 g.`);
    } catch {
      setPoruka('Barkod traži mrežu. Pretraga namirnica radi i bez nje.');
    }
  }

  const ucitaj = useCallback(() => {
    setSve(citaj<Hrana>('hrana'));
    setCiljevi({ trening: dnevniCiljevi('training'), odmor: dnevniCiljevi('rest') });
  }, []);

  useEffect(() => {
    ucitaj();
  }, [ucitaj]);

  useSinkronizacija(ucitaj);

  const obroci = sve[datum] ?? [];
  const zbroj = useMemo(() => zbrojiHranu(obroci), [obroci]);

  const rezultati = useMemo(() => {
    const t = bezKvakica(trazi.trim());
    if (t.length < 2) return [] as Sastojak[];
    const hrvatski = SASTOJCI.filter((s) => bezKvakica(s.ime).includes(t)).slice(0, 4);
    const izBaze = traziUSDA(usda, trazi, 6)
      .filter((n) => !hrvatski.some((h) => bezKvakica(h.ime) === bezKvakica(n.i)))
      .map((n) => ({ ime: n.i, kcal: n.k, p: n.p, u: n.u, m: n.m }) as Sastojak);
    return [...hrvatski, ...izBaze].slice(0, 8);
  }, [trazi, usda]);

  function dodajObrok(o: Obrok) {
    const sljedece = { ...sve, [datum]: [...obroci, o] };
    setSve(sljedece);
    pisi('hrana', sljedece);
    posalji('hrana', datum, sljedece[datum]);
  }

  function dodajIzabran() {
    if (!izabran) return;
    const g = Number(grama.replace(',', '.')) || 0;
    const k = g / 100;
    dodajObrok({
      ime: `${izabran.ime} ${Math.round(g)} g`,
      kcal: Math.round(izabran.kcal * k),
      p: Math.round(izabran.p * k * 10) / 10,
      u: Math.round(izabran.u * k * 10) / 10,
      m: Math.round(izabran.m * k * 10) / 10,
    });
    setIzabran(null);
    setTrazi('');
    setGrama('100');
  }

  function dodajRucno() {
    if (!novi.ime.trim()) return;
    dodajObrok({ ime: novi.ime.trim(), kcal: Math.round(br(novi.kcal)), p: br(novi.p), u: br(novi.u), m: br(novi.m) });
    setNovi(PRAZNO);
    setPoruka('Obrok je dodan.');
  }

  function obrisi(i: number) {
    const sljedece = { ...sve, [datum]: obroci.filter((_, j) => j !== i) };
    setSve(sljedece);
    pisi('hrana', sljedece);
    posalji('hrana', datum, sljedece[datum]);
  }

  function kopirajJucer() {
    const d = new Date(`${datum}T12:00:00`);
    d.setDate(d.getDate() - 1);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const iz = sve[k] ?? [];
    if (!iz.length) {
      setPoruka('Jučer nema zapisa.');
      return;
    }
    // Dodaje na ono sto je vec upisano danas, nikad ne brise.
    const sljedece = { ...sve, [datum]: [...obroci, ...iz] };
    setSve(sljedece);
    pisi('hrana', sljedece);
    posalji('hrana', datum, sljedece[datum]);
    setPoruka(`Dodano ${iz.length} ${iz.length === 1 ? 'obrok' : 'obroka'} s prethodnog dana.`);
  }

  const red = (label: string, gotovo: number, ciljano: number, jedinica = 'g') => {
    const postotak = ciljano ? Math.min(100, Math.round((gotovo / ciljano) * 100)) : 0;
    return (
      <div key={label}>
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-muted">{label}</span>
          <span>
            {Math.round(gotovo)}
            <span className="text-muted">
              {' '}
              od {ciljano} {jedinica}
            </span>
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={postotak}
          className="mt-1 h-2 w-full overflow-hidden rounded-sm bg-line"
        >
          <div className="h-full bg-acc" style={{ width: `${postotak}%` }} />
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="mt-6 max-w-xs">
        <label htmlFor="hrana-datum" className="oznaka">
          Dan
        </label>
        <input
          id="hrana-datum"
          type="date"
          value={datum}
          onChange={(e) => e.target.value && setDatum(e.target.value)}
          className="polje mt-1"
        />
      </div>

      <section aria-labelledby="hrana-cilj" className="sekcija">
        <h2 id="hrana-cilj" className="text-base font-semibold">
          {cilj ? `Cilj za dan ${trenirano ? 'treninga' : 'odmora'}` : 'Cilj'}
        </h2>
        <div className="mt-3 space-y-3">
          {cilj ? (
            <>
              {red('Kalorije', zbroj.kcal, cilj.kcal, 'kcal')}
              {red('Proteini', zbroj.p, cilj.proteinG)}
              {red('Ugljikohidrati', zbroj.u, cilj.carbsG)}
              {red('Masti', zbroj.m, cilj.fatG)}
            </>
          ) : (
            <p className="text-sm text-muted">
              Ciljevi se računaju iz profila.{' '}
              <a href="/nalog" className="underline">
                Upiši tijelo i cilj na Nalogu
              </a>
              .
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="hrana-dodaj" className="sekcija">
        <h2 id="hrana-dodaj" className="text-base font-semibold">
          Dodaj
        </h2>

        <label htmlFor="hrana-trazi" className="oznaka mt-3 block">
          Namirnica
        </label>
        <input
          id="hrana-trazi"
          type="search"
          value={trazi}
          autoComplete="off"
          onChange={(e) => {
            setTrazi(e.target.value);
            setIzabran(null);
            void osigurajBazu();
          }}
          onFocus={() => void osigurajBazu()}
          placeholder="npr. piletina, zobene"
          aria-describedby="hrana-trazi-p"
          className="polje mt-1"
        />
        <p id="hrana-trazi-p" className="mt-1 text-xs text-muted">
          7.748 namirnica, radi i bez mreže. Vrijednosti su na 100 g.
        </p>

        {rezultati.length ? (
          <ul className="mt-2 border-t border-line" aria-label="Rezultati pretrage">
            {rezultati.map((s) => (
              <li key={s.ime}>
                <button
                  type="button"
                  onClick={() => {
                    setIzabran(s);
                    setTrazi(s.ime);
                  }}
                  className="flex min-h-11 w-full flex-wrap items-baseline justify-between gap-x-3 border-b border-line py-2 text-left text-sm hover:bg-card"
                >
                  <span>{s.ime}</span>
                  <span className="text-muted">
                    {s.kcal} kcal, P {dec(s.p)}, UH {dec(s.u)}, M {dec(s.m)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {izabran ? (
          <form
            className="mt-3 rounded-sm border border-edge p-4"
            onSubmit={(e) => {
              e.preventDefault();
              dodajIzabran();
            }}
          >
            <p className="text-sm font-semibold">{izabran.ime}</p>
            <div className="mt-2 flex items-center gap-3">
              <label htmlFor="hrana-grama" className="sr-only">
                Količina u gramima
              </label>
              <input
                id="hrana-grama"
                inputMode="decimal"
                value={grama}
                onChange={(e) => setGrama(e.target.value)}
                className="polje w-24 text-lg"
              />
              <span aria-hidden="true" className="text-sm text-muted">
                g
              </span>
              <span className="flex-1 text-right text-sm text-muted">
                {Math.round((izabran.kcal * br(grama)) / 100)} kcal
              </span>
            </div>
            <button type="submit" className="gumb-glavni mt-3 w-full">
              Dodaj u dan
            </button>
          </form>
        ) : null}

        <form
          className="mt-6 flex items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void poBarkodu();
          }}
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="hrana-barkod" className="oznaka">
              Barkod s pakiranja
            </label>
            <input
              id="hrana-barkod"
              value={barkod}
              onChange={(e) => setBarkod(e.target.value)}
              inputMode="numeric"
              autoComplete="off"
              className="polje mt-1"
            />
          </div>
          <button type="submit" className="gumb-sporedni">
            Traži
          </button>
        </form>

        <p role="status" className="mt-2 text-sm text-muted">
          {poruka ?? ''}
        </p>

        <div className="mt-4 flex flex-wrap gap-x-5">
          <button type="button" onClick={() => setRucno(!rucno)} aria-expanded={rucno} className="veza text-sm text-muted">
            {rucno ? 'Zatvori ručni unos' : 'Ručni unos'}
          </button>
          <button type="button" onClick={kopirajJucer} className="veza text-sm text-muted">
            Dodaj obroke s prethodnog dana
          </button>
        </div>

        {rucno ? (
          <form
            className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-5"
            onSubmit={(e) => {
              e.preventDefault();
              dodajRucno();
            }}
          >
            <div className="col-span-2 sm:col-span-5">
              <label htmlFor="rucno-ime" className="oznaka">
                Što si jeo
              </label>
              <input
                id="rucno-ime"
                value={novi.ime}
                onChange={(e) => setNovi({ ...novi, ime: e.target.value })}
                className="polje mt-1"
              />
            </div>
            {(
              [
                ['kcal', 'Kalorije, kcal'],
                ['p', 'Proteini, g'],
                ['u', 'Ugljikohidrati, g'],
                ['m', 'Masti, g'],
              ] as const
            ).map(([k, label]) => (
              <div key={k}>
                <label htmlFor={`rucno-${k}`} className="oznaka">
                  {label}
                </label>
                <input
                  id={`rucno-${k}`}
                  inputMode="decimal"
                  value={novi[k]}
                  onChange={(e) => setNovi({ ...novi, [k]: e.target.value })}
                  className="polje mt-1"
                />
              </div>
            ))}
            <button type="submit" disabled={!novi.ime.trim()} className="gumb-glavni self-end">
              Dodaj
            </button>
          </form>
        ) : null}
      </section>

      <section aria-labelledby="hrana-dan" className="sekcija">
        <h2 id="hrana-dan" className="text-base font-semibold">
          Pojedeno
        </h2>
        {obroci.length ? (
          <ul className="mt-2 border-t border-line">
            {obroci.map((o, i) => (
              <li key={i} className="flex items-center justify-between gap-3 border-b border-line py-1 text-sm">
                <span className="min-w-0">
                  <span className="block">{o.ime}</span>
                  <span className="block text-muted">
                    {o.kcal} kcal, P {dec(o.p)}, UH {dec(o.u)}, M {dec(o.m)}
                  </span>
                </span>
                <button type="button" onClick={() => obrisi(i)} className="veza shrink-0 text-muted">
                  Obriši<span className="sr-only"> {o.ime}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">Za ovaj dan još nema obroka. Potraži namirnicu gore.</p>
        )}
      </section>
    </>
  );
}
