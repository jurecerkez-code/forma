import { describe, expect, it } from 'vitest';
import { bestE1rm, e1rm, parsePrescription, sessionVolume } from '../src/domain/training.js';

describe('parsePrescription', () => {
  it('reads a rep range and a weight', () => {
    expect(parsePrescription('3x8-12 @ 60')).toEqual({ sets: 3, repsMin: 8, repsMax: 12, weightKg: 60 });
  });

  it('reads a fixed rep count without weight', () => {
    expect(parsePrescription('4x10')).toEqual({ sets: 4, repsMin: 10, repsMax: 10, weightKg: null });
  });

  it('reads a comma decimal, as people write it in German', () => {
    expect(parsePrescription('3x12 @ 22,5 kg').weightKg).toBe(22.5);
  });

  it('reads bodyweight work', () => {
    expect(parsePrescription('3x10 bw')).toEqual({ sets: 3, repsMin: 10, repsMax: 10, weightKg: null });
  });

  it('refuses nonsense', () => {
    expect(() => parsePrescription('heavy')).toThrow(RangeError);
    expect(() => parsePrescription('3x12-8 @ 40')).toThrow(RangeError);
  });
});

describe('e1rm', () => {
  it('uses Epley rounded to half a kilo', () => {
    expect(e1rm(60, 8)).toBe(76);
    expect(e1rm(100, 5)).toBe(116.5);
    expect(e1rm(100, 1)).toBe(103.5);
  });

  it('has nothing to estimate from an empty bar', () => {
    expect(e1rm(0, 10)).toBe(0);
  });
});

describe('volume', () => {
  it('counts weight times reps and skips warmups', () => {
    const sets = [
      { weightKg: 60, reps: 10, isWarmup: true },
      { weightKg: 100, reps: 5 },
      { weightKg: 100, reps: 5 },
      { weightKg: null, reps: 12 },
    ];
    expect(sessionVolume(sets)).toBe(1000);
    expect(sessionVolume(sets)).toBe(1000);
  });

  it('picks the best estimated single', () => {
    expect(bestE1rm([{ weightKg: 100, reps: 5 }, { weightKg: 90, reps: 10 }])).toBe(120);
  });
});
