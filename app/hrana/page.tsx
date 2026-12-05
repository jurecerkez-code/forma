'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Nav } from '@/lib/Nav';
import { citaj, danas, pisi, zbrojiHranu, type Hrana, type Obrok } from '@/lib/store';
import { SASTOJCI, type Sastojak } from '@/lib/sastojci';
import { posalji, useSinkronizacija } from '@/lib/sync';
import { bezKvakica, traziUSDA, type Namirnica } from '@/lib/trazi';
import { dnevniCiljevi } from '@/lib/profil';

const PRAZNO: Obrok = { ime: '', kcal: 0, p: 0, u: 0, m: 0 };

export default function HranaStranica() {
  const [cilj, setCilj] = useState<ReturnType<typeof dnevniCiljevi>>(null);
  const [datum, setDatum] = useState(danas());

  useEffect(() => {
    setCilj(dnevniCiljevi('training'));
  }, []);

  const [sve, setSve] = useState<Hrana>({});
  const [trazi, setTrazi] = useState('');
  const [izabran, setIzabran] = useState<Sastojak | null>(null);
  const [grama, setGrama] = useState('100');
  const [rucno, setRucno] = useState(false);
  const [novi, setNovi] = useState<Obrok>(PRAZNO);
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
    setPoruka('Tražim...');
    try {
      const r = await fetch(`/api/namirnica/${c}`);
      const d = await r.json();
      if (!r.ok) {
        setPoruka(d.greska ?? 'Nema tog proizvoda.');
        return;
      }
      setIzabran({ ime: d.ime, kcal: d.kcal, p: d.p, u: d.u, m: d.m } as Sastojak);
      setPoruka(`${d.ime} · ${d.kcal} kcal /100 g`);
    } catch {
      setPoruka('Nema mreže.');
    }
  }

  const ucitaj = useCallback(() => setSve(citaj<Hrana>('hrana')), []);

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
    dodajObrok(novi);
    setNovi(PRAZNO);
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
    const sljedece = { ...sve, [datum]: iz };
    setSve(sljedece);
    pisi('hrana', sljedece);
    posalji('hrana', datum, iz);
    setPoruka('Kopirano s jučerašnjeg dana.');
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
              / {ciljano} {jedinica}
            </span>
          </span>
        </div>
        <div className="mt-1 h-1 w-full rounded-full bg-line">
          <div className="h-1 rounded-full bg-ink" style={{ width: `${postotak}%` }} />
        </div>
      </div>
    );
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <Nav />

      <div className="mt-8 flex items-baseline justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Hrana</h1>
        <input
          type="date"
          value={datum}
          onChange={(e) => setDatum(e.target.value)}
          className="border-b border-line bg-transparent py-1 text-sm outline-none"
        />
      </div>

      <div className="mt-6 space-y-3">
        {cilj ? (
          <>
            {red('Kalorije', zbroj.kcal, cilj.kcal, 'kcal')}
            {red('Proteini', zbroj.p, cilj.proteinG)}
            {red('Ugljikohidrati', zbroj.u, cilj.carbsG)}
            {red('Masti', zbroj.m, cilj.fatG)}
          </>
        ) : (
          <p className="text-sm text-muted">
            <a href="/profil" className="underline">
              Upiši profil
            </a>{' '}
            da vidim dnevne ciljeve.
          </p>
        )}
      </div>

      <div className="mt-8">
        <input
          value={trazi}
          onChange={(e) => {
            setTrazi(e.target.value);
            setIzabran(null);
            void osigurajBazu();
          }}
          onFocus={() => void osigurajBazu()}
          placeholder="Traži namirnicu, npr. piletina"
          className="w-full rounded-sm border border-line bg-transparent px-3 py-3 outline-none"
        />

        <div className="mt-2 flex items-baseline gap-2">
          <input
            value={barkod}
            onChange={(e) => setBarkod(e.target.value)}
            inputMode="numeric"
            placeholder="barkod s pakiranja"
            className="min-w-0 flex-1 border-b border-line bg-transparent py-2 text-sm outline-none"
          />
          <button onClick={() => void poBarkodu()} className="whitespace-nowrap text-sm text-muted underline">
            Traži po barkodu
          </button>
        </div>

        {poruka ? <p className="mt-2 text-xs text-muted">{poruka}</p> : null}

        {rezultati.length ? (
          <ul className="mt-2 border-t border-line">
            {rezultati.map((s) => (
              <li key={s.ime}>
                <button
                  onClick={() => {
                    setIzabran(s);
                    setTrazi(s.ime);
                  }}
                  className="flex w-full items-baseline justify-between border-b border-line py-2 text-left text-sm"
                >
                  <span>{s.ime}</span>
                  <span className="text-muted">
                    {s.kcal} kcal · P{s.p} U{s.u} M{s.m} /100 g
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {izabran ? (
          <div className="mt-3 rounded-sm border border-line p-3">
            <p className="text-sm font-medium">{izabran.ime}</p>
            <div className="mt-2 flex items-center gap-3">
              <input
                inputMode="decimal"
                value={grama}
                onChange={(e) => setGrama(e.target.value)}
                className="w-24 border-b border-line bg-transparent py-1 text-lg outline-none"
              />
              <span className="text-sm text-muted">g</span>
              <span className="flex-1 text-right text-sm text-muted">
                {Math.round((izabran.kcal * (Number(grama.replace(',', '.')) || 0)) / 100)} kcal
              </span>
            </div>
            <button onClick={dodajIzabran} className="mt-3 w-full rounded-sm bg-ink px-4 py-2 text-sm text-paper">
              Dodaj u dan
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-6 flex items-baseline gap-5">
        <button onClick={() => setRucno(!rucno)} className="self-start text-sm text-muted underline">
          {rucno ? 'Zatvori ručni unos' : 'Ručni unos'}
        </button>
        <button onClick={kopirajJucer} className="self-start text-sm text-muted underline">
          Kopiraj jučerašnji
        </button>
      </div>

      {rucno ? (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-6">
          <input
            value={novi.ime}
            onChange={(e) => setNovi({ ...novi, ime: e.target.value })}
            placeholder="što si jeo"
            className="col-span-2 border-b border-line bg-transparent py-2 outline-none sm:col-span-1"
          />
          {(
            [
              ['kcal', 'kcal'],
              ['p', 'P'],
              ['u', 'U'],
              ['m', 'M'],
            ] as const
          ).map(([k, label]) => (
            <input
              key={k}
              inputMode="decimal"
              value={novi[k] || ''}
              onChange={(e) => setNovi({ ...novi, [k]: Number(e.target.value) || 0 })}
              placeholder={label}
              className="border-b border-line bg-transparent py-2 outline-none"
            />
          ))}
          <button onClick={dodajRucno} className="rounded-sm bg-ink px-4 py-2 text-sm text-paper">
            Dodaj
          </button>
        </div>
      ) : null}

      <ul className="mt-8 border-t border-line">
        {obroci.map((o, i) => (
          <li key={i} className="flex items-baseline justify-between border-b border-line py-2 text-sm">
            <span>{o.ime}</span>
            <span className="flex items-baseline gap-3 text-muted">
              <span>
                {o.kcal} kcal · P{o.p} U{o.u} M{o.m}
              </span>
              <button onClick={() => obrisi(i)} aria-label="Obriši" className="text-xs underline">
                obriši
              </button>
            </span>
          </li>
        ))}
      </ul>
      {obroci.length === 0 ? <p className="mt-4 text-sm text-muted">Nema zapisa za ovaj dan.</p> : null}
    </main>
  );
}
