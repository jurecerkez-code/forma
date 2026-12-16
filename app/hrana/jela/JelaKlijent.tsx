'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChefHat, ChevronLeft, Plus, Search, Trash2, X } from 'lucide-react';
import { Gumb, GumbVeza, Kartica } from '@/lib/ui';
import { citajJela, spremiPopisJela } from '@/lib/jela';
import { useSinkronizacija } from '@/lib/sync';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';
import { cijeliBroj } from '@/src/domain/jezik';
import { na100Jela, noviIdJela, ukupnoGrama, type Jelo, type Sastojak } from '@/src/domain/jela';
import { GRAM, mjereZa, pocetnaKolicina, uGrame, type Mjera } from '@/src/domain/mjere';
import { nazivNamirnice, porcija, traziNamirnice, type Namirnica } from '@/src/domain/pretraga';
import { KolicinaPolje } from '../KolicinaPolje';
import { useBaza } from '../useBaza';

const br = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

type Uredjivanje = { id: string | null; naziv: string; sastojci: Sastojak[] };

export function JelaKlijent() {
  const j = useJezik();
  const sve = poruke(j);
  const t = sve.jela;
  const th = sve.hrana;
  const dec = (n: number) => {
    const s = String(Math.round(n * 10) / 10);
    return j === 'en' ? s : s.replace('.', ',');
  };
  const makro = (n: Record<string, number>) =>
    th.makro(cijeliBroj(n.kcal ?? 0, j), dec(n.protein_g ?? 0), dec(n.carbs_g ?? 0), dec(n.fat_g ?? 0));

  const { baza } = useBaza();
  const [jela, setJela] = useState<Jelo[]>([]);
  const [uredi, setUredi] = useState<Uredjivanje | null>(null);
  const [brisi, setBrisi] = useState<string | null>(null);
  const [poruka, setPoruka] = useState<string | null>(null);

  const [trazi, setTrazi] = useState('');
  const [izabran, setIzabran] = useState<Namirnica | null>(null);
  const [kolicina, setKolicina] = useState('100');
  const [mjera, setMjera] = useState<Mjera>(GRAM);
  const kolicinaPolje = useRef<HTMLInputElement>(null);
  const nazivPolje = useRef<HTMLInputElement>(null);

  const ucitaj = () => setJela(citajJela());
  useEffect(ucitaj, []);
  useSinkronizacija(ucitaj);

  // Novo jelo iz poveznice /hrana/jela?novo=1 otvara se odmah.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('novo')) setUredi({ id: null, naziv: '', sastojci: [] });
  }, []);

  useEffect(() => {
    if (izabran) kolicinaPolje.current?.focus();
  }, [izabran]);

  const rezultati = useMemo(() => (baza && !izabran ? traziNamirnice(baza, trazi, 6, j) : []), [baza, trazi, izabran, j]);
  const mjereIzabrane = izabran ? mjereZa(izabran.i, `baza:${izabran.id}`, null, j) : [GRAM];
  const izabranG = izabran ? uGrame(br(kolicina), mjera) : 0;

  async function spremi(lista: Jelo[], ok: string) {
    setJela(lista);
    const r = await spremiPopisJela(lista);
    setPoruka(r.ok ? ok : (r.poruka ?? t.spremljenoUredaj));
  }

  function izaberi(n: Namirnica) {
    const pocetak = pocetnaKolicina(mjereZa(n.i, `baza:${n.id}`, null, j));
    setIzabran(n);
    setMjera(pocetak.mjera);
    setKolicina(dec(pocetak.kolicina));
  }

  function dodajSastojak() {
    if (!uredi || !izabran || izabranG <= 0) return;
    const s: Sastojak = { ime: nazivNamirnice(izabran, j), izvor: `baza:${izabran.id}`, g: Math.round(izabranG * 10) / 10, na100: izabran.n };
    setUredi({ ...uredi, sastojci: [...uredi.sastojci, s] });
    setIzabran(null);
    setTrazi('');
  }

  async function spremiJelo() {
    if (!uredi) return;
    const naziv = uredi.naziv.trim();
    if (!naziv) {
      setPoruka(t.upisiNaziv);
      nazivPolje.current?.focus();
      return;
    }
    const jelo: Jelo = { id: uredi.id ?? noviIdJela(), naziv, sastojci: uredi.sastojci };
    const lista = uredi.id ? jela.map((x) => (x.id === uredi.id ? jelo : x)) : [...jela, jelo];
    setUredi(null);
    await spremi(lista, t.spremljeno);
  }

  const ukupnoUredi = uredi ? ukupnoGrama(uredi) : 0;
  const zbrojUredi = uredi && ukupnoUredi > 0 ? porcija(na100Jela(uredi), ukupnoUredi) : null;

  return (
    <>

      {poruka ? (
        <p role="status" className="kartica text-[0.9375rem]">
          {poruka}
        </p>
      ) : null}

      {uredi ? (
        <Kartica id="jelo-uredi" naslov={uredi.id ? t.urediJelo : t.novo} kategorija="hrana" ikona={ChefHat}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void spremiJelo();
            }}
          >
            <label htmlFor="jelo-naziv" className="oznaka">
              {t.nazivJela}
            </label>
            <input
              id="jelo-naziv"
              ref={nazivPolje}
              className="polje mt-1 w-full"
              value={uredi.naziv}
              maxLength={80}
              placeholder={t.nazivPrimjer}
              onChange={(e) => setUredi({ ...uredi, naziv: e.target.value })}
            />

            <h3 className="mt-5 text-[0.8125rem] font-semibold text-muted">{t.sastojci}</h3>
            {uredi.sastojci.length ? (
              <ul className="popis mt-2">
                {uredi.sastojci.map((s, i) => (
                  <li key={`${s.izvor ?? s.ime}-${i}`} className="red gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{s.ime}</span>
                      <span className="block text-[0.8125rem] text-muted">{makro(porcija(s.na100, s.g))}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={t.gramaSr(s.ime)}
                        className="polje w-20 text-right"
                        defaultValue={dec(s.g)}
                        onBlur={(e) => {
                          const g = br(e.target.value);
                          if (g <= 0 || g > 5000) {
                            e.target.value = dec(s.g);
                            return;
                          }
                          setUredi({ ...uredi, sastojci: uredi.sastojci.map((x, k) => (k === i ? { ...x, g } : x)) });
                        }}
                      />
                      <span className="text-muted">g</span>
                    </span>
                    <button
                      type="button"
                      className="grid size-11 shrink-0 place-items-center rounded-full text-opasno active:bg-fill"
                      aria-label={t.makniSr(s.ime)}
                      onClick={() => setUredi({ ...uredi, sastojci: uredi.sastojci.filter((_, k) => k !== i) })}
                    >
                      <X aria-hidden="true" className="size-5" strokeWidth={2.4} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[0.9375rem] text-muted">{t.nemaSastojaka}</p>
            )}

            {zbrojUredi ? (
              <p className="mt-3 text-[0.9375rem] font-semibold" aria-live="polite">
                {t.ukupno(dec(ukupnoUredi))}: {makro(zbrojUredi)}
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-3">
              <Gumb type="submit" disabled={!uredi.sastojci.length} className="flex-1">
                {t.spremi}
              </Gumb>
              <Gumb varijanta="sporedni" onClick={() => setUredi(null)}>
                {t.odustani}
              </Gumb>
            </div>
          </form>

          <div className="panel mt-5">
            <label htmlFor="jelo-trazi" className="oznaka">
              {t.potrazi}
            </label>
            <div className="polje mt-1 flex items-center gap-2 focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-acc">
              <Search aria-hidden="true" className="size-[1.125rem] shrink-0 text-muted" strokeWidth={2.4} />
              <input
                id="jelo-trazi"
                type="search"
                autoComplete="off"
                value={trazi}
                placeholder={th.primjer}
                onChange={(e) => {
                  setTrazi(e.target.value);
                  setIzabran(null);
                }}
                className="w-full min-w-0 bg-transparent outline-none"
              />
            </div>
            {rezultati.length ? (
              <ul className="popis mt-2" aria-label={th.rezultati}>
                {rezultati.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      className="red w-full flex-wrap gap-x-3 text-left active:opacity-60"
                      onClick={() => {
                        izaberi(n);
                        setTrazi(nazivNamirnice(n, j));
                      }}
                    >
                      <span className="min-w-0">{nazivNamirnice(n, j)}</span>
                      <span className="text-[0.8125rem] text-muted">{makro(n.n)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {izabran ? (
              <div className="mt-3">
                <KolicinaPolje
                  id="jelo-kolicina"
                  oznaka={th.kolicina}
                  kolicina={kolicina}
                  mjera={mjera}
                  mjere={mjereIzabrane}
                  grama={izabranG}
                  onKolicina={setKolicina}
                  onMjera={(m) => {
                    const g = uGrame(br(kolicina), mjera);
                    setMjera(m);
                    setKolicina(g > 0 ? dec(m.id === 'g' || m.id === 'ml' ? g / m.g : Math.max(1, Math.round((g / m.g) * 2) / 2)) : '1');
                  }}
                  ulaz={kolicinaPolje}
                />
                <Gumb className="mt-3" sirina="puna" ikona={Plus} disabled={izabranG <= 0} onClick={dodajSastojak}>
                  {t.dodajSastojak}
                </Gumb>
              </div>
            ) : null}
          </div>
        </Kartica>
      ) : (
        <Gumb ikona={Plus} sirina="puna" onClick={() => setUredi({ id: null, naziv: '', sastojci: [] })}>
          {t.novo}
        </Gumb>
      )}

      <Kartica id="jela-popis" naslov={t.popis} kategorija="hrana" ikona={ChefHat}>
        {jela.length ? (
          <ul className="popis">
            {jela.map((x) => {
              const g = ukupnoGrama(x);
              const kcal = porcija(na100Jela(x), g).kcal ?? 0;
              return (
                <li key={x.id} className="py-3">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{x.naziv}</p>
                      <p className="text-[0.8125rem] text-muted">
                        {t.porcija(dec(g), cijeliBroj(kcal, j))}, {t.sastojaka(x.sastojci.length)}
                      </p>
                    </div>
                    <Gumb
                      varijanta="sporedni"
                      onClick={() => {
                        setUredi({ id: x.id, naziv: x.naziv, sastojci: x.sastojci });
                        setBrisi(null);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      {t.uredi}
                      <span className="sr-only"> {x.naziv}</span>
                    </Gumb>
                    <button
                      type="button"
                      className="grid size-11 shrink-0 place-items-center rounded-full text-opasno active:bg-fill"
                      aria-label={`${t.obrisi} ${x.naziv}`}
                      onClick={() => setBrisi(x.id)}
                    >
                      <Trash2 aria-hidden="true" className="size-5" strokeWidth={2.2} />
                    </button>
                  </div>
                  {brisi === x.id ? (
                    <div className="mt-3 rounded-md border border-line p-3" role="group" aria-label={t.obrisatiPitanje(x.naziv)}>
                      <p className="text-[0.9375rem]">{t.obrisatiPitanje(x.naziv)}</p>
                      <div className="mt-3 flex gap-3">
                        <Gumb
                          varijanta="opasni"
                          onClick={() => {
                            setBrisi(null);
                            void spremi(
                              jela.filter((y) => y.id !== x.id),
                              t.obrisano(x.naziv),
                            );
                          }}
                        >
                          {t.obrisi}
                        </Gumb>
                        <Gumb varijanta="sporedni" onClick={() => setBrisi(null)}>
                          {t.odustani}
                        </Gumb>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-[0.9375rem] text-muted">{t.nema}</p>
        )}
      </Kartica>

      <GumbVeza href="/hrana" varijanta="sporedni" ikona={ChevronLeft} sirina="puna">
        {t.natrag}
      </GumbVeza>
    </>
  );
}
