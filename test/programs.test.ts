import { describe, expect, it } from 'vitest';
import { PROGRAMS, programById, rotationForWeek, volumeVerdict, weeklyMuscleSets } from '../src/domain/programs.js';

describe('program presets', () => {
  it('ships the six splits the user asked for plus custom', () => {
    expect(Object.keys(PROGRAMS)).toEqual(['ppl', 'upper_lower', 'full_body', 'bro_split', 'arnold', 'mentzer_hd', 'custom']);
  });

  it('every preset is internally consistent', () => {
    for (const program of Object.values(PROGRAMS)) {
      if (program.id === 'custom') continue;
      expect(program.days.length).toBe(program.daysPerWeek);
      expect(program.rotation.length).toBe(program.daysPerWeek);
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
