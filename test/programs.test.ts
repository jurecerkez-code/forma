import { describe, expect, it } from 'vitest';
import { mediaFor } from '../lib/exercises';
import { PROGRAMS, programById, rotationForWeek, volumeVerdict, weeklyMuscleSets } from '../src/domain/programs';

describe('program presets', () => {
  it('ships the presets plus custom', () => {
    expect(Object.keys(PROGRAMS)).toEqual(['ppl', 'upper_lower', 'full_body', 'bro_split', 'arnold', 'mentzer_hd', 'doma', 'jurin', 'custom']);
  });

  it('every preset is internally consistent', () => {
    for (const program of Object.values(PROGRAMS)) {
      if (program.id === 'custom') continue;
      // Rotacija ima svaki dan jednom; kraca rotacija (Doma) se ponavlja kroz tjedan.
      expect(program.rotation.length).toBe(program.days.length);
      expect(program.daysPerWeek).toBeGreaterThanOrEqual(program.days.length);
      const keys = new Set(program.days.map((d) => d.key));
      expect(keys.size).toBe(program.days.length);
      for (const key of program.rotation) expect(keys.has(key)).toBe(true);
      for (const day of program.days) {
        expect(day.exercises.length).toBeGreaterThan(0);
        for (const exercise of day.exercises) {
          expect(exercise.sets).toBeGreaterThan(0);
          expect(exercise.repsMax).toBeGreaterThanOrEqual(exercise.repsMin);
          expect(exercise.rirTarget).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('Doma je jedan trening koji se ponavlja kroz tjedan', () => {
    const doma = programById('doma');
    expect(rotationForWeek(doma, 3).map((d) => d.key)).toEqual(['doma_cijelo', 'doma_cijelo', 'doma_cijelo']);
    expect(doma.days[0].exercises.every((e) => e.incrementKg === 0)).toBe(true);
  });

  it('Jurin program: cetiri dana, bar 5 vjezbi po danu, 3 do 4 serije, svaka vjezba ima dvije slike', () => {
    const p = programById('jurin');
    expect(p.days.map((d) => [d.name, d.exercises.length])).toEqual([
      ['Upper 1', 5],
      ['Lower', 5],
      ['Upper 2', 6],
      ['Ruke', 7],
    ]);
    for (const e of p.days.flatMap((d) => d.exercises)) {
      expect(e.sets).toBeGreaterThanOrEqual(3);
      expect(e.sets).toBeLessThanOrEqual(4);
      expect(e.incrementKg).toBeGreaterThan(0);
      expect(mediaFor(e.name)?.images, e.name).toHaveLength(2);
    }
  });

  it('runs the rotation once for a short week and repeats it for a long one', () => {
    const ppl = programById('ppl');
    expect(rotationForWeek(ppl, 3).map((d) => d.key)).toEqual(['push', 'pull', 'legs']);
    expect(rotationForWeek(ppl, 6).map((d) => d.key)).toEqual(['push', 'pull', 'legs', 'push_b', 'pull_b', 'legs_b']);
    expect(rotationForWeek(ppl, 9)[2].key).toBe('legs');
  });

  it('Mentzer is one set per exercise, all to failure', () => {
    const hd = programById('mentzer_hd');
    for (const day of hd.days) {
      for (const exercise of day.exercises) {
        expect(exercise.sets).toBe(1);
        expect(exercise.rirTarget).toBe(0);
      }
    }
  });
});

describe('weekly volume', () => {
  it('adds working sets per muscle across the week', () => {
    const sets = weeklyMuscleSets(programById('ppl'), 6);
    expect(sets.chest).toBe(12);
    expect(sets.back).toBe(15);
    expect(sets.shoulders).toBe(15);
    expect(sets.biceps).toBe(10);
  });

  it('counts a half week differently from a full one', () => {
    const three = weeklyMuscleSets(programById('ppl'), 3);
    const six = weeklyMuscleSets(programById('ppl'), 6);
    expect(three.chest).toBe(6);
    expect(three.chest).toBeLessThan(six.chest);
  });

  it('flags volume outside the landmarks', () => {
    expect(volumeVerdict('chest', 4)).toBe('low');
    expect(volumeVerdict('chest', 12)).toBe('ok');
    expect(volumeVerdict('chest', 26)).toBe('high');
    expect(volumeVerdict('forearm', 2)).toBe('ok');
  });
});
