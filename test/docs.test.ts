import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROGRAMS } from '../src/domain/programs';
import { targetsForDay, type BodyProfile, type RegimeId } from '../src/domain/regimes';
import { TRENINZI } from '../tools/demo-podaci.mjs';

// The demo profile behind every number published in docs/izracun.md and PLAN.md.
const demo: BodyProfile = { sex: 'male', age: 28, heightCm: 180, weightKg: 80, activity: 'moderate' };
const TRAINING_DAYS = 4;

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');

const expected = (id: RegimeId, day: 'trening' | 'odmor') => {
  const t = targetsForDay(demo, id, TRAINING_DAYS, day === 'trening' ? 'training' : 'rest');
  return [t.kcal, t.proteinG, t.carbsG, t.fatG];
};

const rowRegex =
  /^\|\s*(cut|maintain|gain_muscle)\s*\|\s*(trening|odmor)\s*\|\s*\**(\d+)\**\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|/gmu;

const tableRows = (markdown: string) =>
  [...markdown.matchAll(rowRegex)].map((m) => ({
    regime: m[1] as RegimeId,
    day: m[2] as 'trening' | 'odmor',
    numbers: [Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6])],
  }));

describe('published numbers match the engine', () => {
  for (const file of ['docs/izracun.md', 'PLAN.md']) {
    it(`${file} macro table`, () => {
      const rows = tableRows(read(file));
      expect(rows.length).toBe(6);
      for (const row of rows) {
        expect({ ...row, numbers: row.numbers }).toEqual({
          ...row,
          numbers: expected(row.regime, row.day),
        });
      }
    });
  }

  it('weekly average', () => {
    const [training] = expected('cut', 'trening');
    const [rest] = expected('cut', 'odmor');
    const average = Math.round((training * TRAINING_DAYS + rest * (7 - TRAINING_DAYS)) / 7);
    expect(read('docs/izracun.md')).toContain(`${average} kcal prosječno`);
  });
});

describe('dokumentacija vodi nekamo', () => {
  const datoteke = ['README.md', 'CHANGELOG.md', ...readdirSync(join(process.cwd(), 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)];

  it.each(datoteke)('%s: svaka lokalna veza i slika postoji', (datoteka) => {
    const tekst = read(datoteka);
    const veze = [...tekst.matchAll(/\]\(([^)\s]+)\)|(?:src|srcset|href)="([^"]+)"/gu)].map((m) => m[1] ?? m[2]);
    for (const veza of veze.filter((v) => !/^(https?:|#|mailto:)/u.test(v))) {
      const put = join(process.cwd(), dirname(datoteka), veza.split('#')[0]);
      expect(existsSync(put), `${datoteka} -> ${veza}`).toBe(true);
    }
  });

  it('naredbe iz README-a postoje u package.json', () => {
    const { scripts } = JSON.parse(read('package.json'));
    for (const [, ime] of read('README.md').matchAll(/npm run ([\w:]+)/gu)) expect(scripts).toHaveProperty([ime]);
  });
});

describe('verzije', () => {
  const verzije = JSON.parse(read('docs', 'verzije.json')) as { verzija: string; naziv: string; datum: string; testova: number; scenarija: number }[];
  const datumHr = (d: string) => d.split('-').reverse().join('.') + '.';

  it('CHANGELOG i README imaju iste verzije, nazive i datume kao docs/verzije.json', () => {
    const ocekivano = [...verzije].reverse().map((v) => [v.verzija, v.naziv, datumHr(v.datum)]);
    const changelog = [...read('CHANGELOG.md').matchAll(/^## (\S+) (.+) \((.+)\)$/gmu)].map((m) => m.slice(1));
    const readme = [...read('README.md').matchAll(/^\| \*\*\[(\S+)\]\(\S+\)\*\* (.+?) \| (\S+) \|/gmu)].map((m) => m.slice(1));
    expect(changelog).toEqual(ocekivano);
    expect(readme).toEqual(ocekivano);
  });

  it('zadnja verzija je ona iz package.json i pise u znacki README-a', () => {
    const zadnja = verzije.at(-1)!.verzija;
    expect(JSON.parse(read('package.json')).version).toBe(`${zadnja}.0`);
    expect(read('README.md')).toContain(`badge/verzija-${zadnja}-`);
  });

  it('graf je slozen iz istih brojki', () => {
    for (const tema of ['light', 'dark']) {
      const graf = [...read('docs', 'images', `razvoj-${tema}.svg`).matchAll(/font-weight="600"[^>]*>(\d+)</gu)].map((m) => Number(m[1]));
      expect(graf).toEqual(verzije.map((v) => v.testova));
    }
  });
});

describe('demo', () => {
  it('trenira pravi Jurin program: iste vjezbe, serije i raspon', () => {
    const iz = PROGRAMS.jurin.days.map((d) => [d.key, d.exercises.map((e) => [e.name, e.sets, e.repsMin, e.repsMax])]);
    const demo = Object.entries(TRENINZI).map(([k, v]) => [k, v.map(([ime, serija, , , od, do_]) => [ime, serija, od, do_])]);
    expect(demo).toEqual(iz);
  });
});
