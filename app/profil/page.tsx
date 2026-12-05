'use client';

import { useEffect, useMemo, useState } from 'react';
import { Nav } from '@/lib/Nav';
import { ACTIVITY_FACTORS, REGIMES, citajProfil, imaPodatkeZaCiljeve, pisiProfil, type Profil } from '@/lib/profil';
import { targetsForDay, type RegimeId } from '@/src/domain/regimes';
import { spremiProfil } from '@/lib/actions';

const NAZIVI_AKTIVNOSTI: Record<string, string> = {
  sedentary: 'sjedeći, bez treninga',
  light: 'lagan, 1-3 treninga tjedno',
  moderate: 'umjeren, 3-5 treninga tjedno',
  heavy: 'jak, 6-7 treninga tjedno',
  athlete: 'atleta, dva puta dnevno',
};

export default function ProfilStranica() {
  const [p, setP] = useState<Profil | null>(null);
  const [spremljeno, setSpremljeno] = useState(false);
  const [tekst, setTekst] = useState<Record<string, string>>({});

  useEffect(() => {
    setP(citajProfil());
  }, []);

  const spreman = !!p && imaPodatkeZaCiljeve(p);

  const ciljevi = useMemo(() => {
    if (!p || !imaPodatkeZaCiljeve(p)) return null;
    try {
      return targetsForDay(
        { sex: p.sex, age: Number(p.godina), heightCm: Number(p.visinaCm), weightKg: Number(p.tezinaKg), activity: p.aktivnost },
        p.rezim,
        Number(p.danaTjedno),
        'training',
      );
    } catch {
      return null;
    }
  }, [p]);

  if (!p) return null;

  function postavi<K extends keyof Profil>(kljuc: K, vrijednost: Profil[K]) {
    setP({ ...p, [kljuc]: vrijednost } as Profil);
    setSpremljeno(false);
  }

  function broj(
    kljuc: 'godina' | 'visinaCm' | 'tezinaKg' | 'danaTjedno',
    label: string,
    inputMode: 'numeric' | 'decimal',
  ) {
    if (!p) return null;
    const upisano = tekst[kljuc] ?? (p[kljuc] > 0 ? String(p[kljuc]) : '');
    return (
      <label className="block">
        <span className="text-sm text-muted">{label}</span>
        <input
          inputMode={inputMode}
          value={upisano}
          onChange={(e) => {
            const v = e.target.value;
            setTekst({ ...tekst, [kljuc]: v });
            const n = Number(v.replace(',', '.'));
            postavi(kljuc, Number.isFinite(n) ? n : 0);
          }}
          className="mt-1 w-full border-b border-line bg-transparent py-2 outline-none"
        />
      </label>
    );
  }

  function spremi() {
    if (!p) return;
    pisiProfil(p);
    void spremiProfil(JSON.stringify(p));
    setSpremljeno(true);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <Nav />

      <h1 className="mt-8 text-3xl font-semibold tracking-tight">Profil i ciljevi</h1>
      <p className="mt-2 text-sm text-muted">Iz ovih brojeva računam kalorije i makronutrijente.</p>

      <div className="mt-8 grid grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm text-muted">Ime</span>
          <input
            value={p.ime}
            onChange={(e) => postavi('ime', e.target.value)}
            className="mt-1 w-full border-b border-line bg-transparent py-2 outline-none"
            placeholder="kako da te zovem"
          />
        </label>

        <label className="block">
          <span className="text-sm text-muted">Spol</span>
          <select
            value={p.sex}
            onChange={(e) => postavi('sex', e.target.value as 'male' | 'female')}
            className="mt-1 w-full border-b border-line bg-transparent py-2 outline-none"
          >
            <option value="male">muško</option>
            <option value="female">žensko</option>
          </select>
        </label>

        {broj('godina', 'Godine', 'numeric')}

        {broj('visinaCm', 'Visina, cm', 'numeric')}

        {broj('tezinaKg', 'Težina, kg', 'decimal')}

        {broj('danaTjedno', 'Treninga tjedno', 'numeric')}
      </div>

      {spreman ? null : (
        <p className="mt-3 text-sm text-muted">
          Upiši godine, visinu, težinu i broj treninga. Dok nešto fali, ciljeve ne prikazujem.
        </p>
      )}

      <label className="mt-6 block">
        <span className="text-sm text-muted">Aktivnost izvan treninga</span>
        <select
          value={p.aktivnost}
          onChange={(e) => postavi('aktivnost', e.target.value as Profil['aktivnost'])}
          className="mt-1 w-full border-b border-line bg-transparent py-2 outline-none"
        >
          {Object.keys(ACTIVITY_FACTORS).map((k) => (
            <option key={k} value={k}>
              {NAZIVI_AKTIVNOSTI[k] ?? k}
            </option>
          ))}
        </select>
      </label>

      <div className="mt-6">
        <span className="text-sm text-muted">Cilj</span>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {(Object.keys(REGIMES) as RegimeId[]).map((id) => (
            <button
              key={id}
              onClick={() => postavi('rezim', id)}
              className={
                p.rezim === id
                  ? 'rounded-sm bg-ink px-3 py-2 text-sm text-paper'
                  : 'rounded-sm border border-line px-3 py-2 text-sm text-muted'
              }
            >
              {REGIMES[id].label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">{REGIMES[p.rezim].summary}</p>
      </div>

      {ciljevi ? (
        <dl className="mt-8 grid grid-cols-2 gap-px border-t border-line pt-5 text-sm sm:grid-cols-4">
          {[
            ['Kalorije', `${ciljevi.kcal} kcal`],
            ['Proteini', `${ciljevi.proteinG} g`],
            ['Ugljikohidrati', `${ciljevi.carbsG} g`],
            ['Masti', `${ciljevi.fatG} g`],
          ].map(([k, v]) => (
            <div key={k} className="py-2">
              <dt className="text-muted">{k}</dt>
              <dd className="mt-0.5 text-lg font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="mt-8 flex items-baseline gap-4">
        <button
          onClick={spremi}
          disabled={!spreman}
          className="rounded-sm bg-ink px-5 py-3 text-base font-medium text-paper disabled:opacity-40"
        >
          Spremi
        </button>
        <a href="/" className="text-sm text-muted underline">
          Natrag
        </a>
      </div>

      {spremljeno ? <p className="mt-3 text-sm text-muted">Spremljeno. Ciljevi su odmah drugdje u aplikaciji.</p> : null}
    </main>
  );
}
