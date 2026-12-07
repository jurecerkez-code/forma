'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { Nav } from '@/lib/Nav';
import { citaj, danas, pisi, smanjiSliku, type Checkin, type Checkini } from '@/lib/store';
import { posalji, useSinkronizacija } from '@/lib/sync';
import { useSlike } from '@/lib/slike';
import { obrisiSlike } from '@/lib/actions';
import { prikaziDatum } from '@/src/domain/dates';
import { Camera, CalendarDays, History, Ruler } from 'lucide-react';
import { Gumb, Kartica, Zaglavlje } from '@/lib/ui';

const POLJA: { kljuc: 'kg' | 'struk' | 'ruka' | 'noga'; label: string; jedinica: string }[] = [
  { kljuc: 'kg', label: 'Težina', jedinica: 'kg' },
  { kljuc: 'struk', label: 'Struk', jedinica: 'cm' },
  { kljuc: 'ruka', label: 'Ruka', jedinica: 'cm' },
  { kljuc: 'noga', label: 'Bedro', jedinica: 'cm' },
];

const FOTKE = ['Sprijeda', 'Sa strane', 'Straga'];

const prikaz = (v?: string) => (v ? v.replace('.', ',') : '–');

function SlikaPolje({
  naziv,
  izvor,
  ima,
  onIzbor,
}: {
  naziv: string;
  izvor?: string;
  ima: boolean;
  onIzbor: (f?: File) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <div className="relative aspect-3/4 overflow-hidden rounded-md bg-fill">
        {izvor ? (
          <img src={izvor} alt={`Check-in, ${naziv.toLowerCase()}`} className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-1.5 px-2 text-center text-[0.8125rem] text-muted">
            <Camera aria-hidden="true" className="size-6" strokeWidth={1.8} />
            {ima ? 'Učitavam' : naziv}
          </span>
        )}
      </div>
      <input id={id} type="file" accept="image/*" onChange={(e) => onIzbor(e.target.files?.[0])} className="peer sr-only" />
      <label
        htmlFor={id}
        className="gumb-sporedni cursor-pointer px-2 text-[0.9375rem] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-acc"
      >
        {ima ? 'Zamijeni' : 'Dodaj'}
        <span className="sr-only"> sliku {naziv.toLowerCase()}</span>
      </label>
    </div>
  );
}

export default function CheckinStranica() {
  const [datum, setDatum] = useState(danas());
  const [checkini, setCheckini] = useState<Checkini>({});
  const [polja, setPolja] = useState<Record<string, string>>({});
  const [foto, setFoto] = useState<string[]>([]);
  const [poruka, setPoruka] = useState<string | null>(null);
  const [brisanje, setBrisanje] = useState(false);
  const izvor = useSlike(foto);

  const ucitaj = useCallback(() => {
    const svi = citaj<Checkini>('checkin');
    setCheckini(svi);
    const d = svi[datum];
    setPolja({ kg: d?.kg ?? '', struk: d?.struk ?? '', ruka: d?.ruka ?? '', noga: d?.noga ?? '' });
    setFoto(d?.foto ?? []);
  }, [datum]);

  useEffect(() => {
    ucitaj();
    setPoruka(null);
    setBrisanje(false);
  }, [ucitaj]);

  useSinkronizacija(ucitaj);

  function zapisi(promjena: Partial<Checkin>) {
    const svi = citaj<Checkini>('checkin');
    const zapis = { ...(svi[datum] ?? {}), ...polja, foto, ...promjena };
    svi[datum] = zapis;
    pisi('checkin', svi);
    setCheckini(svi);
    posalji('checkin', datum, zapis);
  }

  async function slika(i: number, file?: File) {
    if (!file) return;
    setPoruka('Pripremam sliku.');
    try {
      const mala = await smanjiSliku(file);
      const nova = [...foto];
      nova[i] = mala;
      setFoto(nova);
      zapisi({ foto: nova });
      setPoruka(navigator.onLine ? 'Slika je spremljena.' : 'Slika je spremljena na uređaju i ide na račun kad bude mreže.');
    } catch {
      setPoruka('Ovu sliku nije moguće otvoriti. Probaj JPG ili PNG.');
    }
  }

  function spremi(e: React.FormEvent) {
    e.preventDefault();
    zapisi({});
    setPoruka(navigator.onLine ? 'Check-in je spremljen.' : 'Check-in je spremljen na uređaju i ide na račun kad bude mreže.');
  }

  function obrisi() {
    const svi = citaj<Checkini>('checkin');
    const naRacunu = (svi[datum]?.foto ?? []).filter((f) => f && !f.startsWith('data:'));
    if (naRacunu.length) void obrisiSlike(naRacunu).catch(() => {});
    delete svi[datum];
    pisi('checkin', svi);
    setCheckini(svi);
    setPolja({ kg: '', struk: '', ruka: '', noga: '' });
    setFoto([]);
    posalji('checkin', datum);
    setBrisanje(false);
    setPoruka(`Check-in za ${prikaziDatum(datum)} je obrisan.`);
  }

  const postoji = !!checkini[datum];

  const povijest = Object.entries(checkini)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 8);

  return (
    <main className="stranica">
      <Nav />

      <Zaglavlje naslov="Check-in" opis="Jednom tjedno, ujutro prije jela. Isto svjetlo i ista poza za slike." />

      <form onSubmit={spremi}>
        <div className="kartica red py-1.5">
          <label htmlFor="checkin-datum" className="flex items-center gap-2 font-medium">
            <CalendarDays aria-hidden="true" className="size-5 text-tijelo-tekst" strokeWidth={2.2} />
            Datum
          </label>
          <input
            id="checkin-datum"
            type="date"
            value={datum}
            max={danas()}
            onChange={(e) => e.target.value && setDatum(e.target.value)}
            className="polje w-auto min-w-0 py-1.5"
          />
        </div>

        <Kartica id="checkin-mjere" naslov="Mjere" kategorija="tijelo" ikona={Ruler}>
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
          {POLJA.map((p) => (
            <div key={p.kljuc}>
              <label htmlFor={`checkin-${p.kljuc}`} className="oznaka">
                {p.label}
                <span className="sr-only">, {p.jedinica}</span>
              </label>
              <div className="polje mt-1 flex items-center gap-1.5 focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-acc">
                <input
                  id={`checkin-${p.kljuc}`}
                  inputMode="decimal"
                  autoComplete="off"
                  value={polja[p.kljuc] ?? ''}
                  onChange={(e) => setPolja({ ...polja, [p.kljuc]: e.target.value })}
                  className="broj w-full min-w-0 bg-transparent text-[1.5rem] outline-none"
                />
                <span aria-hidden="true" className="text-muted">
                  {p.jedinica}
                </span>
              </div>
            </div>
          ))}
        </div>
        </Kartica>

        <Kartica id="checkin-slike" naslov="Slike" kategorija="tijelo" ikona={Camera} desno="vidiš ih samo ti">
          <fieldset>
            <legend className="sr-only">Slike, vidiš ih samo ti</legend>
            <div className="grid grid-cols-3 gap-3">
              {FOTKE.map((naziv, i) => (
                <SlikaPolje key={naziv} naziv={naziv} izvor={izvor(foto[i])} ima={!!foto[i]} onIzbor={(f) => slika(i, f)} />
              ))}
            </div>
          </fieldset>
        </Kartica>

        <div className="mt-4">
          <Gumb type="submit" sirina="puna">
            Spremi check-in
          </Gumb>
          {postoji && !brisanje ? (
            <Gumb varijanta="tekst" onClick={() => setBrisanje(true)} className="mt-1 w-full justify-center text-opasno">
              Obriši ovaj dan
            </Gumb>
          ) : null}
          {brisanje ? (
            <div role="alert" className="kartica text-[0.9375rem]">
              <p>Obrisati check-in za {prikaziDatum(datum)} zajedno sa slikama s ovog dana?</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Gumb varijanta="opasni" onClick={obrisi}>
                  Obriši
                </Gumb>
                <Gumb varijanta="sporedni" onClick={() => setBrisanje(false)}>
                  Odustani
                </Gumb>
              </div>
            </div>
          ) : null}
          <p role="status" className="mt-2 px-1 text-[0.9375rem] text-muted">
            {poruka ?? ''}
          </p>
        </div>
      </form>

      <Kartica id="povijest" naslov="Povijest" kategorija="tijelo" ikona={History}>
        {povijest.length ? (
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full text-[0.9375rem]">
              <caption className="sr-only">Zadnjih osam check-ina</caption>
              <thead>
                <tr className="text-[0.8125rem] text-muted">
                  <th scope="col" className="pb-1 text-left font-normal">
                    Datum
                  </th>
                  <th scope="col" className="pb-1 text-right font-normal">
                    kg
                  </th>
                  <th scope="col" className="pb-1 text-right font-normal">
                    Struk
                  </th>
                  <th scope="col" className="pb-1 text-right font-normal">
                    Ruka
                  </th>
                  <th scope="col" className="pb-1 text-right font-normal">
                    Bedro
                  </th>
                </tr>
              </thead>
              <tbody>
                {povijest.map(([d, c]) => (
                  <tr key={d} className="border-t border-line">
                    <th scope="row" className="py-1 text-left font-normal">
                      <button type="button" onClick={() => setDatum(d)} className="veza" aria-current={d === datum ? 'date' : undefined}>
                        {prikaziDatum(d)}
                      </button>
                    </th>
                    <td className="broj py-1 text-right">{prikaz(c.kg)}</td>
                    <td className="py-1 text-right">{prikaz(c.struk)}</td>
                    <td className="py-1 text-right">{prikaz(c.ruka)}</td>
                    <td className="py-1 text-right">{prikaz(c.noga)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[0.9375rem] text-muted">Još nema check-ina. Upiši težinu gore i spremi.</p>
        )}
      </Kartica>
    </main>
  );
}
