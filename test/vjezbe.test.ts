import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PROGRAMS, nazivMisica } from '../src/domain/programs';
import { MISICI_FILTRA, OPREMA, korakOpreme, slikeVjezbe, traziVjezbe, type VjezbaBaze } from '../src/domain/vjezbe';
import { izBaze, izPrograma, noviKljuc } from '../lib/vlastiti';

const baza = (JSON.parse(readFileSync('public/podaci/vjezbe.json', 'utf8')) as { vjezbe: VjezbaBaze[] }).vjezbe;
const prvih = (upit: string, n = 5) => traziVjezbe(baza, upit).slice(0, n).map((v) => v.i);

describe('baza vjezbi', () => {
  it('svaka vjezba ima obje slike, poznat misic i opremu, i ime samo jednom', () => {
    expect(baza.length).toBeGreaterThan(850);
    expect(new Set(baza.map((v) => v.i)).size).toBe(baza.length);
    for (const v of baza) {
      for (const slika of slikeVjezbe(v.id)) expect(existsSync(`public${slika}`), slika).toBe(true);
      expect(MISICI_FILTRA, v.i).toContain(v.m);
      expect(OPREMA, v.i).toHaveProperty(v.o);
    }
  });

  it('misici imaju naziv na oba jezika', () => {
    const isti = ['biceps', 'triceps'];
    for (const m of MISICI_FILTRA.filter((x) => !isti.includes(x))) expect(nazivMisica(m, 'hr')).not.toBe(m);
  });

  it('sadrzi svaku vjezbu iz gotovih programa pod istim imenom, da se povijest nastavi', () => {
    const imena = new Set(baza.map((v) => v.i));
    for (const p of Object.values(PROGRAMS)) for (const e of p.days.flatMap((d) => d.exercises)) expect(imena, e.name).toContain(e.name);
  });
});

describe('trazenje vjezbi', () => {
  it('na hrvatskom, s kvacicama i bez', () => {
    expect(prvih('sklek', 1)).toEqual(['Push-Up']);
    expect(prvih('mrtvo dizanje')).toContain('Romanian Deadlift');
    expect(prvih('čučanj')).toContain('Back Squat');
    expect(prvih('cucanj')).toEqual(prvih('čučanj'));
    expect(prvih('bočno odručenje')).toContain('Lateral Raise');
    expect(traziVjezbe(baza, 'potisak bučice').every((v) => v.o === 'dumbbell')).toBe(true);
    expect(traziVjezbe(baza, 'leđa sajla').every((v) => v.m === 'back' && v.o === 'cable')).toBe(true);
  });

  it('na engleskom, spojeno i odvojeno', () => {
    expect(prvih('reverse grip triceps', 1)).toEqual(['Reverse Grip Triceps Pushdown']);
    expect(prvih('pull up')).toContain('Pullups');
    expect(prvih('pullup')).toContain('V-Bar Pullup');
    expect(prvih('t-bar', 99).every((ime) => /T-Bar/.test(ime))).toBe(true);
    // Originalni naziv nadje vjezbu i kad je u Formi drukcije zovemo.
    expect(prvih('butterfly')).toContain('Machine Fly');
  });

  it('filtri suzuju, a nepoznata rijec ne vraca nista', () => {
    const r = traziVjezbe(baza, '', { misic: 'chest', oprema: 'machine' });
    expect(r.length).toBeGreaterThan(5);
    expect(r.every((v) => v.m === 'chest' && v.o === 'machine')).toBe(true);
    expect(traziVjezbe(baza, 'xyzq')).toEqual([]);
  });
});

describe('vlastiti program iz baze', () => {
  it('vjezba nosi misic, sliku i korak prema opremi', () => {
    const v = baza.find((x) => x.i === 'Arnold Dumbbell Press')!;
    expect(izBaze(v)).toMatchObject({ name: 'Arnold Dumbbell Press', muscle: 'shoulders', id: 'Arnold_Dumbbell_Press', korak: 2, sets: 3 });
    expect(korakOpreme('body')).toBe(0);
  });

  it('kopija gotovog programa zadrzi serije, korake i slike, a stane u granicu racuna od 32 kB', () => {
    const dani = izPrograma(PROGRAMS.jurin.days, baza);
    expect(dani.map((d) => d.name)).toEqual(['Upper 1', 'Lower', 'Upper 2', 'Ruke']);
    expect(dani[1].exercises[0]).toMatchObject({ name: 'Leg Press', sets: 4, korak: 5, id: 'Leg_Press' });
    for (const p of Object.values(PROGRAMS)) {
      const kopija = izPrograma(p.days, baza);
      expect(kopija.flatMap((d) => d.exercises).every((e) => e.id), p.id).toBe(true);
      expect(JSON.stringify({ days: kopija }).length).toBeLessThan(16_000);
    }
  });

  it('novi dan nikad ne dobije kljuc postojeceg', () => {
    const dan = (key: string) => ({ key, name: '', focus: '', exercises: [] });
    expect(noviKljuc([])).toBe('dan-1');
    expect(noviKljuc([dan('dan-2')])).toBe('dan-3');
  });
});
