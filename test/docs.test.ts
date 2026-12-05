import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { targetsForDay, type BodyProfile, type RegimeId } from '../src/domain/regimes';

// The demo profile behind every number published in README, PLAN and the hero image.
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
  for (const file of ['README.md', 'PLAN.md']) {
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

  it('README weekly average', () => {
    const [training] = expected('cut', 'trening');
    const [rest] = expected('cut', 'odmor');
    const average = Math.round((training * TRAINING_DAYS + rest * (7 - TRAINING_DAYS)) / 7);
    expect(read('README.md')).toContain(`${average} kcal prosječno`);
  });

  it('hero image numbers', () => {
    const hero = read('tools', 'make-hero.mjs');
    const [trainingKcal, , trainingCarbs] = expected('cut', 'trening');
    const [restKcal] = expected('cut', 'odmor');

    const kcal = [...hero.matchAll(/kcal: (\d+)/gu)].map((m) => Number(m[1]));
    expect(kcal.filter((v) => v === trainingKcal).length).toBe(TRAINING_DAYS);
    expect(kcal.filter((v) => v === restKcal).length).toBe(7 - TRAINING_DAYS);

    for (const value of [trainingKcal, trainingCarbs]) {
      expect(hero).toContain(`value: '${value}'`);
    }
  });
});
