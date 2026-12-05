'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Nav } from '@/lib/Nav';
import { citaj, danas, pisi, smanjiSliku, type Checkin, type Checkini } from '@/lib/store';
import { posalji, useSinkronizacija } from '@/lib/sync';
import { posaljiSliku, potpisiSlike } from '@/lib/actions';

const POLJA: { kljuc: keyof Checkin; label: string; jedinica: string }[] = [
  { kljuc: 'kg', label: 'Težina', jedinica: 'kg' },
  { kljuc: 'struk', label: 'Struk', jedinica: 'cm' },
  { kljuc: 'ruka', label: 'Ruka', jedinica: 'cm' },
  { kljuc: 'noga', label: 'Noga', jedinica: 'cm' },
];

const FOTKE = ['Prednja', 'Strana', 'Straga'];

export default function CheckinStranica() {
  const [datum, setDatum] = useState(danas());
  const [checkini, setCheckini] = useState<Checkini>({});
  const [polja, setPolja] = useState<Record<string, string>>({});
  const [foto, setFoto] = useState<string[]>([]);
  const [linkovi, setLinkovi] = useState<Record<string, string>>({});
  const [radi, setRadi] = useState(false);
  const [poruka, setPoruka] = useState<string | null>(null);
  const kamera = useRef<(HTMLInputElement | null)[]>([]);
  const galerija = useRef<(HTMLInputElement | null)[]>([]);

  const ucitaj = useCallback(() => {
    const svi = citaj<Checkini>('checkin');
    setCheckini(svi);
    const d = svi[datum];
    setPolja({ kg: d?.kg ?? '', struk: d?.struk ?? '', ruka: d?.ruka ?? '', noga: d?.noga ?? '' });
    setFoto(d?.foto ?? []);
  }, [datum]);

  useEffect(() => {
    ucitaj();
  }, [ucitaj]);

  useSinkronizacija(ucitaj);

  useEffect(() => {
    const putanje = foto.filter((f) => f && !f.startsWith('data:'));
    if (!putanje.length) return;
    void potpisiSlike(putanje).then((m) => setLinkovi((staro) => ({ ...staro, ...m })));
  }, [foto]);

  async function slika(i: number, file?: File) {
    if (!file) return;
    setRadi(true);
    setPoruka(null);
    const mala = await smanjiSliku(file);
    const nova = [...foto];
    nova[i] = mala;
    setFoto(nova);
    setLinkovi((staro) => ({ ...staro, [mala]: mala }));

    if (localStorage.getItem('forma:racun') === '1') {
      const r = await posaljiSliku(datum, i, mala);
      if (r && 'putanja' in r && r.putanja) {
        const s = [...foto];
        s[i] = r.putanja;
        setFoto(s);
        setPoruka('Slika je na računu.');
      } else {
        setPoruka('Slika ostaje na uređaju dok ne bude mreže.');
      }
    }
    setRadi(false);
  }

  function spremi() {
    const svi = { ...checkini };
    const zapis = { ...(svi[datum] ?? {}), ...polja, foto };
    svi[datum] = zapis;
    setCheckini(svi);
    pisi('checkin', svi);
    posalji('checkin', datum, zapis);
    setPoruka('Spremljeno.');
  }

  const povijest = Object.entries(checkini)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 8);

  const izvor = (f: string) => (f.startsWith('data:') ? f : linkovi[f]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <Nav />

      <h1 className="mt-8 text-3xl font-semibold tracking-tight">Check-in</h1>
      <p className="mt-2 text-sm text-muted">Jednom tjedno, ujutro, prije jela. Ista svjetlost, ista poza.</p>

      <div className="mt-6 flex items-baseline gap-3">
        <input
          type="date"
          value={datum}
          onChange={(e) => setDatum(e.target.value)}
          className="border-b border-line bg-transparent py-1 text-sm outline-none"
        />
        <span className="text-xs text-muted">{datum === danas() ? 'danas' : 'ranije'}</span>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {POLJA.map((p) => (
          <label key={p.kljuc} className="block">
            <span className="text-sm text-muted">{p.label}</span>
            <span className="mt-1 flex items-baseline gap-1">
              <input
                inputMode="decimal"
                value={polja[p.kljuc as string] ?? ''}
                onChange={(e) => setPolja({ ...polja, [p.kljuc]: e.target.value })}
                placeholder="-"
                className="w-full border-b border-line bg-transparent py-1 text-2xl font-semibold outline-none"
              />
              <span className="text-sm text-muted">{p.jedinica}</span>
            </span>
          </label>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-3 gap-2">
        {FOTKE.map((naziv, i) => (
          <div key={naziv} className="flex flex-col gap-1">
            <div className="relative aspect-3/4 overflow-hidden rounded-sm border border-line bg-card">
              {foto[i] && izvor(foto[i]) ? (
                <img src={izvor(foto[i])} alt={naziv} className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full items-center justify-center text-xs text-muted">{naziv}</span>
              )}
              {foto[i] ? (
                <span className="absolute bottom-1 left-1 rounded-sm bg-paper/90 px-1 text-[10px]">{naziv}</span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => kamera.current[i]?.click()}
              className="rounded-sm bg-ink px-2 py-2 text-xs text-paper"
            >
              Slikaj
            </button>
            <button
              type="button"
              onClick={() => galerija.current[i]?.click()}
              className="rounded-sm border border-line px-2 py-2 text-xs text-muted"
            >
              Galerija
            </button>
            <input
              ref={(el) => {
                kamera.current[i] = el;
              }}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => slika(i, e.target.files?.[0])}
              className="hidden"
            />
            <input
              ref={(el) => {
                galerija.current[i] = el;
              }}
              type="file"
              accept="image/*"
              onChange={(e) => slika(i, e.target.files?.[0])}
              className="hidden"
            />
          </div>
        ))}
      </div>

      <button
        onClick={spremi}
        disabled={radi}
        className="mt-6 w-full rounded-sm bg-ink px-5 py-3 text-base font-medium text-paper disabled:opacity-60"
      >
        {radi ? 'Spremam sliku...' : 'Spremi check-in'}
      </button>

      {poruka ? <p className="mt-2 text-sm text-muted">{poruka}</p> : null}

      <section className="mt-10 border-t border-line pt-6">
        <h2 className="text-sm text-muted">Povijest</h2>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-muted">
              <th className="py-1 text-left font-normal">datum</th>
              <th className="py-1 text-right font-normal">kg</th>
              <th className="py-1 text-right font-normal">struk</th>
              <th className="py-1 text-right font-normal">ruka</th>
              <th className="py-1 text-right font-normal">noga</th>
            </tr>
          </thead>
          <tbody>
            {povijest.map(([d, c]) => (
              <tr key={d} className="border-t border-line">
                <td className="py-2">
                  <button onClick={() => setDatum(d)} className="underline">
                    {d}
                  </button>
                </td>
                <td className="py-2 text-right">{c.kg || '-'}</td>
                <td className="py-2 text-right">{c.struk || '-'}</td>
                <td className="py-2 text-right">{c.ruka || '-'}</td>
                <td className="py-2 text-right">{c.noga || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {povijest.length === 0 ? <p className="mt-3 text-sm text-muted">Još nema zapisa.</p> : null}
      </section>
    </main>
  );
}
