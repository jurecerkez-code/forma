'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { DvijeFaze } from '@/lib/DvijeFaze';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';
import { Gumb, cn } from '@/lib/ui';
import { nazivMisica } from '@/src/domain/programs';
import { MISICI_FILTRA, OPREMA, nazivOpreme, slikeVjezbe, traziVjezbe, type Oprema, type VjezbaBaze } from '@/src/domain/vjezbe';

const PO_STRANICI = 30;

const velikoSlovo = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Izbor vjezbi iz baze za jedan dan. Ostaje otvoren dok se ne zatvori, pa se
 * cijeli trening slozi odjednom. Vjezba koje nema u bazi doda se po imenu.
 */
export function BiracVjezbi({
  dan,
  baza,
  greska,
  dodane,
  onDodaj,
  onZatvori,
}: {
  dan: string;
  baza: VjezbaBaze[] | null;
  greska: boolean;
  /** Imena vjezbi koje su vec u tom danu. */
  dodane: string[];
  onDodaj: (v: VjezbaBaze | string) => void;
  onZatvori: () => void;
}) {
  const j = useJezik();
  const t = poruke(j).vlastiti;
  const okvir = useRef<HTMLDialogElement>(null);
  const [upit, setUpit] = useState('');
  const [misic, setMisic] = useState('');
  const [oprema, setOprema] = useState('');
  const [otvorena, setOtvorena] = useState<string | null>(null);
  const [koliko, setKoliko] = useState(PO_STRANICI);

  useEffect(() => {
    const d = okvir.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  const pogoci = useMemo(() => (baza ? traziVjezbe(baza, upit, { misic, oprema }) : []), [baza, upit, misic, oprema]);
  const promijeni = (postavi: (v: string) => void) => (e: { target: { value: string } }) => {
    postavi(e.target.value);
    setKoliko(PO_STRANICI);
    setOtvorena(null);
  };
  const vlastitoIme = upit.trim();

  return (
    <dialog
      ref={okvir}
      aria-labelledby="birac-naslov"
      onCancel={(e) => {
        e.preventDefault();
        onZatvori();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-paper text-ink backdrop:bg-black/50 md:m-auto md:h-[85dvh] md:max-w-2xl md:rounded-lg"
    >
      <div className="flex h-full flex-col">
        <div className="border-b border-line bg-card px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <div className="flex items-center justify-between gap-3">
            <h2 id="birac-naslov" className="min-w-0 truncate text-[1.1875rem] font-bold">
              {t.biracNaslov(dan)}
            </h2>
            <button type="button" onClick={onZatvori} className="veza shrink-0 font-semibold">
              {dodane.length ? t.gotovoN(dodane.length) : t.zatvori}
            </button>
          </div>
          <label className="polje mt-2 flex items-center gap-2 py-0 focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-acc">
            <Search aria-hidden="true" className="size-5 shrink-0 text-muted" />
            <span className="sr-only">{t.trazi}</span>
            <input
              type="search"
              value={upit}
              onChange={promijeni(setUpit)}
              placeholder={t.traziPrimjer}
              autoComplete="off"
              className="min-h-11 min-w-0 flex-1 bg-transparent outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {upit ? (
              <button type="button" onClick={() => setUpit('')} aria-label={t.ocisti} className="-mr-2 grid size-11 place-items-center text-muted">
                <X aria-hidden="true" className="size-5" />
              </button>
            ) : null}
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <select aria-label={t.misic} value={misic} onChange={promijeni(setMisic)} className="polje">
              <option value="">{t.sviMisici}</option>
              {MISICI_FILTRA.map((m) => (
                <option key={m} value={m}>
                  {velikoSlovo(nazivMisica(m, j))}
                </option>
              ))}
            </select>
            <select aria-label={t.oprema} value={oprema} onChange={promijeni(setOprema)} className="polje">
              <option value="">{t.svaOprema}</option>
              {(Object.keys(OPREMA) as Oprema[]).map((o) => (
                <option key={o} value={o}>
                  {velikoSlovo(nazivOpreme(o, j))}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
          <p role="status" className="px-1 pt-3 text-[0.8125rem] text-muted">
            {baza ? t.nadjeno(pogoci.length) : greska ? t.bazaGreska : t.bazaUcitavam}
          </p>
          <ul aria-label={t.pogoci} className="popis kartica mt-2 py-0 empty:hidden">
            {pogoci.slice(0, koliko).map((v, n) => {
              const otv = otvorena === v.i;
              const vec = dodane.includes(v.i);
              return (
                <li key={v.i} className="py-2.5">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      aria-expanded={otv}
                      onClick={() => setOtvorena(otv ? null : v.i)}
                      className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <img src={slikeVjezbe(v.id)[0]} alt="" loading={n < 8 ? 'eager' : 'lazy'} className="size-14 shrink-0 rounded-sm bg-white object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{v.i}</span>
                        <span className="block text-[0.875rem] text-muted">
                          {nazivMisica(v.m, j)}, {nazivOpreme(v.o, j)}
                        </span>
                      </span>
                      <ChevronDown aria-hidden="true" className={cn('size-4 shrink-0 text-muted transition-transform', otv && 'rotate-180')} strokeWidth={2.6} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDodaj(v)}
                      disabled={vec}
                      aria-label={vec ? t.vecDodana(v.i) : t.dodajIme(v.i)}
                      className="grid size-11 shrink-0 place-items-center rounded-full bg-fill text-acc disabled:text-hrana-tekst"
                    >
                      {vec ? <Check aria-hidden="true" className="size-5" strokeWidth={2.6} /> : <Plus aria-hidden="true" className="size-5" strokeWidth={2.6} />}
                    </button>
                  </div>
                  {otv ? (
                    <div className="pb-2 pt-3">
                      <DvijeFaze naziv={v.i} slike={slikeVjezbe(v.id)} />
                      <ol className="mt-3 list-decimal space-y-1 pl-5 text-[0.9375rem] text-muted">
                        {v.u.map((u) => (
                          <li key={u}>{u}</li>
                        ))}
                      </ol>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {pogoci.length > koliko ? (
            <Gumb varijanta="sporedni" sirina="puna" onClick={() => setKoliko(koliko + PO_STRANICI)} className="mt-4">
              {t.prikaziJos}
            </Gumb>
          ) : null}
          {vlastitoIme.length >= 2 && !dodane.includes(vlastitoIme) && pogoci.length < 10 ? (
            <Gumb
              varijanta="tekst"
              onClick={() => {
                onDodaj(vlastitoIme);
                setUpit('');
              }}
              className="mt-2"
            >
              {t.dodajBezSlike(vlastitoIme)}
            </Gumb>
          ) : null}
        </div>
      </div>
    </dialog>
  );
}
