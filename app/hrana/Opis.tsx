'use client';

import { useState } from 'react';
import { Mic, Sparkles, X } from 'lucide-react';
import { Gumb } from '@/lib/ui';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';
import { cijeliBroj } from '@/src/domain/jezik';
import { mjereZa, uGrame, type Mjera } from '@/src/domain/mjere';
import { obrokIzNamirnice, type Obrok } from '@/src/domain/obrok';
import { kljucUpita, prepoznajOpis, prepoznajStavke, stavkeIzAi, type Prepoznato } from '@/src/domain/opis';
import { nazivNamirnice, type Namirnica } from '@/src/domain/pretraga';
import { noviIdJela, sastojakIzObroka, type Jelo } from '@/src/domain/jela';
import { KolicinaPolje } from './KolicinaPolje';

const IZBOR = 'forma:opis_izbor';

type Red = { p: Prepoznato; izabran: number; kolicina: string; mjera: Mjera | null };

const br = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

function citajIzbor(): Record<string, string> {
  try {
    const x = JSON.parse(localStorage.getItem(IZBOR) ?? '{}') as unknown;
    return x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/**
 * Obrok opisan rijecima (diktat s tipkovnice ili tipkanje) u popis namirnica na
 * potvrdu. Pravila rade na uredjaju; "Pitaj AI" salje samo tekst kad ga korisnik dodirne.
 */
export function Opis({
  baza,
  ai,
  onDodaj,
  onJelo,
}: {
  baza: Namirnica[] | null;
  ai: boolean;
  onDodaj: (obroci: Obrok[], poruka: string) => void;
  onJelo: (jelo: Jelo, poruka: string) => void;
}) {
  const j = useJezik();
  const sve = poruke(j);
  const t = sve.opis;
  const th = sve.hrana;
  const dec = (n: number) => {
    const s = String(Math.round(n * 10) / 10);
    return j === 'en' ? s : s.replace('.', ',');
  };

  const [tekst, setTekst] = useState('');
  const [redovi, setRedovi] = useState<Red[] | null>(null);
  const [naziv, setNaziv] = useState('');
  const [kaoJelo, setKaoJelo] = useState(false);
  const [poruka, setPoruka] = useState<string | null>(null);
  const [radi, setRadi] = useState(false);

  function postavi(p: Prepoznato[], n: string | null) {
    setRedovi(
      p.map((x) => ({
        p: x,
        izabran: 0,
        kolicina: dec(x.kolicina),
        mjera: x.mjera,
      })),
    );
    setNaziv(n ?? '');
    setKaoJelo(!!n);
  }

  function prepoznaj() {
    if (!baza || !tekst.trim()) return;
    const r = prepoznajOpis(baza, tekst, j, citajIzbor());
    postavi(r.stavke, r.naziv);
    setPoruka(r.stavke.length ? null : t.nista);
  }

  async function pitajAi() {
    if (!baza || !tekst.trim()) return;
    setRadi(true);
    setPoruka(t.aiRadi);
    try {
      const odg = await fetch('/api/opis', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tekst }),
      });
      const d = (await odg.json().catch(() => ({}))) as { rezultat?: unknown; greska?: string };
      if (!odg.ok || !d.rezultat) {
        setPoruka(t.aiGreske[d.greska ?? 'ai'] ?? t.aiGreske.ai);
        return;
      }
      const r = stavkeIzAi(d.rezultat, j);
      postavi(prepoznajStavke(baza, r.stavke, j, citajIzbor()), r.naziv);
      setPoruka(r.stavke.length ? t.aiGotov : t.nista);
    } catch {
      setPoruka(t.aiGreske.mreza);
    } finally {
      setRadi(false);
    }
  }

  // Red u obrok: izabrana namirnica, kolicina u izabranoj mjeri.
  const obrokReda = (r: Red): Obrok | null => {
    const n = r.p.kandidati[r.izabran];
    if (!n || !r.mjera) return null;
    const g = uGrame(br(r.kolicina), r.mjera);
    return g > 0 ? obrokIzNamirnice(nazivNamirnice(n, j), n.n, g, `baza:${n.id}`) : null;
  };
  const obroci = (redovi ?? []).map(obrokReda).filter((o): o is Obrok => !!o);
  const zbroj = obroci.reduce((s, o) => ({ kcal: s.kcal + o.kcal, p: s.p + o.p, u: s.u + o.u, m: s.m + o.m }), { kcal: 0, p: 0, u: 0, m: 0 });
  const nepoznato = (redovi ?? []).some((r) => !r.p.kandidati.length);
  const nesigurno = (redovi ?? []).some((r) => !r.p.sigurno);

  function zapamti() {
    const izbor = citajIzbor();
    for (const r of redovi ?? []) {
      const n = r.p.kandidati[r.izabran];
      if (n) izbor[kljucUpita(r.p.stavka.upit)] = n.id;
    }
    // Pamti se zadnjih 200 izbora, da zapis ne raste bez kraja.
    const kljucevi = Object.keys(izbor);
    for (const k of kljucevi.slice(0, Math.max(0, kljucevi.length - 200))) delete izbor[k];
    localStorage.setItem(IZBOR, JSON.stringify(izbor));
  }

  function zatvori() {
    setRedovi(null);
    setTekst('');
    setNaziv('');
    setKaoJelo(false);
  }

  function dodaj() {
    if (!obroci.length) return;
    zapamti();
    if (kaoJelo) {
      const sastojci = obroci.map(sastojakIzObroka).filter((s): s is NonNullable<typeof s> => !!s);
      const ime = naziv.trim() || t.nazivZadani;
      onJelo({ id: noviIdJela(), naziv: ime, sastojci }, t.jeloDodano(ime));
    } else {
      onDodaj(obroci, t.dodano(obroci.length));
    }
    setPoruka(null);
    zatvori();
  }

  const promijeni = (i: number, izmjena: Partial<Red>) => setRedovi((rs) => (rs ? rs.map((r, k) => (k === i ? { ...r, ...izmjena } : r)) : rs));

  return (
    <div>
      <label htmlFor="opis-tekst" className="oznaka flex items-center gap-1.5">
        <Mic aria-hidden="true" className="size-4 text-muted" strokeWidth={2.4} />
        {t.naslov}
      </label>
      <textarea
        id="opis-tekst"
        className="polje mt-1 min-h-[5.5rem] w-full resize-y"
        value={tekst}
        maxLength={600}
        placeholder={t.primjer}
        aria-describedby="opis-uputa"
        onChange={(e) => setTekst(e.target.value)}
      />
      <p id="opis-uputa" className="mt-1.5 text-[0.8125rem] text-muted">
        {t.uputa}
      </p>
      {tekst.trim() ? (
        <div className="pojava mt-3 flex flex-wrap gap-3">
          <Gumb className="flex-1" disabled={!baza} onClick={prepoznaj}>
            {t.prepoznaj}
          </Gumb>
          {ai && redovi && (nepoznato || nesigurno) ? (
            <Gumb varijanta="sporedni" ikona={Sparkles} disabled={radi} onClick={() => void pitajAi()}>
              {t.pitajAi}
            </Gumb>
          ) : null}
        </div>
      ) : null}
      {ai && redovi && (nepoznato || nesigurno) ? <p className="mt-1.5 text-[0.8125rem] text-muted">{t.pitajAiOpis}</p> : null}

      {poruka ? (
        <p role="status" className="mt-3 text-[0.9375rem]">
          {poruka}
        </p>
      ) : null}

      {redovi && redovi.length ? (
        <form
          className="panel mt-3"
          aria-label={t.prepoznato}
          onSubmit={(e) => {
            e.preventDefault();
            dodaj();
          }}
        >
          <ul className="popis">
            {redovi.map((r, i) => {
              const n = r.p.kandidati[r.izabran];
              const o = obrokReda(r);
              return (
                <li key={`${r.p.stavka.tekst}-${i}`} className="py-3">
                  {n && r.mjera ? (
                    <>
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <label htmlFor={`opis-n-${i}`} className="sr-only">
                            {t.namirnica(i + 1)}
                          </label>
                          <select
                            id={`opis-n-${i}`}
                            className="polje w-full"
                            value={r.izabran}
                            onChange={(e) => {
                              const izabran = Number(e.target.value);
                              const novi = r.p.kandidati[izabran];
                              const mjere = mjereZa(novi.i, `baza:${novi.id}`, null, j);
                              const g = uGrame(br(r.kolicina), r.mjera!);
                              // Ista kolicina hrane; mjera ostaje ako je nova namirnica ima.
                              const ista = mjere.find((m) => m.id === r.mjera!.id);
                              const mjera = ista ?? mjere.find((m) => m.id === 'g') ?? mjere[0];
                              promijeni(i, { izabran, mjera, kolicina: ista ? r.kolicina : dec(g / mjera.g) });
                            }}
                          >
                            {r.p.kandidati.map((k, x) => (
                              <option key={k.id} value={x}>
                                {nazivNamirnice(k, j)}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          className="grid size-11 shrink-0 place-items-center rounded-full text-muted active:bg-fill"
                          aria-label={t.makni(nazivNamirnice(n, j))}
                          onClick={() => setRedovi((rs) => (rs ? rs.filter((_, k) => k !== i) : rs))}
                        >
                          <X aria-hidden="true" className="size-5" strokeWidth={2.4} />
                        </button>
                      </div>
                      <div className="mt-2">
                        <KolicinaPolje
                          id={`opis-k-${i}`}
                          oznaka={th.kolicina}
                          kolicina={r.kolicina}
                          mjera={r.mjera}
                          mjere={mjereZa(n.i, `baza:${n.id}`, null, j)}
                          grama={o?.g ?? 0}
                          onKolicina={(v) => promijeni(i, { kolicina: v })}
                          onMjera={(m) => {
                            const g = uGrame(br(r.kolicina), r.mjera!);
                            promijeni(i, {
                              mjera: m,
                              kolicina: g > 0 ? dec(m.id === 'g' || m.id === 'ml' ? g / m.g : Math.max(1, Math.round((g / m.g) * 2) / 2)) : '1',
                            });
                          }}
                        />
                      </div>
                      <p className="mt-1 text-[0.8125rem] text-muted">
                        {o ? th.makro(cijeliBroj(o.kcal, j), dec(o.p), dec(o.u), dec(o.m)) : null}
                        {!r.p.sigurno ? <span className="font-semibold text-trening-tekst"> · {t.provjeri}</span> : null}
                      </p>
                    </>
                  ) : (
                    <div className="flex items-center gap-2">
                      <p className="min-w-0 flex-1 text-[0.9375rem] text-opasno">{t.nijePrepoznato(r.p.stavka.tekst)}</p>
                      <button
                        type="button"
                        className="grid size-11 shrink-0 place-items-center rounded-full text-muted active:bg-fill"
                        aria-label={t.makni(r.p.stavka.tekst)}
                        onClick={() => setRedovi((rs) => (rs ? rs.filter((_, k) => k !== i) : rs))}
                      >
                        <X aria-hidden="true" className="size-5" strokeWidth={2.4} />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {obroci.length ? (
            <p className="mt-3 text-[0.9375rem] font-semibold" aria-live="polite">
              {t.ukupno}: {th.makro(cijeliBroj(zbroj.kcal, j), dec(zbroj.p), dec(zbroj.u), dec(zbroj.m))}
            </p>
          ) : null}

          <label className="mt-4 flex items-center gap-3 text-[0.9375rem]">
            <input type="checkbox" className="size-5 accent-acc" checked={kaoJelo} onChange={(e) => setKaoJelo(e.target.checked)} />
            {t.kaoJelo}
          </label>
          {kaoJelo ? (
            <div className="mt-3">
              <label htmlFor="opis-naziv" className="oznaka">
                {t.nazivJela}
              </label>
              <input
                id="opis-naziv"
                className="polje mt-1 w-full"
                maxLength={80}
                value={naziv}
                placeholder={sve.jela.nazivPrimjer}
                onChange={(e) => setNaziv(e.target.value)}
              />
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-3">
            <Gumb type="submit" className="flex-1" disabled={!obroci.length}>
              {kaoJelo ? t.dodajJelo : t.dodajSve(obroci.length)}
            </Gumb>
            <Gumb varijanta="sporedni" onClick={zatvori}>
              {t.odustani}
            </Gumb>
          </div>
        </form>
      ) : null}
    </div>
  );
}
