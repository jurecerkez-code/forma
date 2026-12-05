import { describe, expect, it } from 'vitest';
import { effortSummary, needsDeload, nextTarget, overloadVerdict, roundToIncrement, tonnage } from '../src/domain/progression.js';
import type { ExercisePlan } from '../src/domain/programs.js';

const bench: ExercisePlan = {
  name: 'Bench Press',
  muscle: 'chest',
  sets: 3,
  repsMin: 6,
  repsMax: 8,
  rirTarget: 2,
  incrementKg: 2.5,
};

const dip: ExercisePlan = { ...bench, name: 'Dip', repsMin: 8, repsMax: 12 };

describe('nextTarget', () => {
  it('adds weight once every set is at the top of the range', () => {
    const next = nextTarget(
      [
        { weightKg: 80, reps: 8, rir: 1 },
        { weightKg: 80, reps: 8, rir: 1 },
        { weightKg: 80, reps: 8, rir: 0 },
      ],
      bench,
    );
    expect(next).toMatchObject({ weightKg: 82.5, repsTarget: 6, action: 'add_weight' });
  });

  it('keeps the weight and chases reps while the range is not full', () => {
    const next = nextTarget(
      [
        { weightKg: 80, reps: 7, rir: 2 },
        { weightKg: 80, reps: 6, rir: 3 },
        { weightKg: 80, reps: 6, rir: 2 },
      ],
      bench,
    );
    expect(next).toMatchObject({ weightKg: 80, repsTarget: 8, action: 'add_reps' });
  });

  it('backs off five percent after failing below the range', () => {
    const next = nextTarget(
      [
        { weightKg: 80, reps: 5, rir: 0 },
        { weightKg: 80, reps: 5, rir: 0 },
        { weightKg: 80, reps: 4, rir: 0 },
      ],
      bench,
    );
    expect(next).toMatchObject({ weightKg: 75, repsTarget: 6, action: 'reduce' });
  });

  it('adds weight when the sets were clearly too easy', () => {
    const next = nextTarget(
      [
        { weightKg: 80, reps: 7, rir: 4 },
        { weightKg: 80, reps: 7, rir: 3 },
      ],
      bench,
    );
    expect(next).toMatchObject({ weightKg: 82.5, action: 'add_weight' });
  });

  it('progresses bodyweight work by reps, never by kilos', () => {
    const next = nextTarget(
      [
        { weightKg: null, reps: 12, rir: 1 },
        { weightKg: null, reps: 13, rir: 1 },
      ],
      dip,
    );
    expect(next).toMatchObject({ weightKg: null, repsTarget: 13, action: 'bodyweight_reps' });
  });

  it('holds the plan when there is nothing logged', () => {
    expect(nextTarget([], bench)).toMatchObject({ repsTarget: 8, action: 'hold' });
  });
});

describe('roundToIncrement', () => {
  it('rounds to plate steps', () => {
    expect(roundToIncrement(76, 2.5)).toBe(75);
    expect(roundToIncrement(81.2, 2.5)).toBe(80);
    expect(roundToIncrement(81.4, 2.5)).toBe(82.5);
  });
});

describe('effort', () => {
  it('counts hard and failure sets separately', () => {
    const summary = effortSummary([
      { weightKg: 80, reps: 8, rir: 0 },
      { weightKg: 80, reps: 7, rir: 2 },
      { weightKg: 80, reps: 6, rir: 5 },
      { weightKg: 60, reps: 10, rir: 3 },
    ]);
    expect(summary.hardSets).toBe(3);
    expect(summary.failureSets).toBe(1);
    expect(summary.avgRir).toBe(2.5);
    expect(summary.totalReps).toBe(31);
  });

  it('sums tonnage only for sets with weight', () => {
    expect(tonnage([{ weightKg: 100, reps: 5 }, { weightKg: null, reps: 12 }])).toBe(500);
  });
});

describe('monthly check', () => {
  it('calls a rising estimated single progress', () => {
    const result = overloadVerdict([
      { date: '2026-12-01', e1rm: 100, tonnage: 4000 },
      { date: '2026-12-08', e1rm: 101, tonnage: 4100 },
      { date: '2026-12-15', e1rm: 104, tonnage: 4300 },
      { date: '2026-12-22', e1rm: 105, tonnage: 4400 },
    ]);
    expect(result).toEqual({ verdict: 'progressing', changePct: 4 });
  });

  it('calls a flat month stalled', () => {
    const result = overloadVerdict([
      { date: '2026-12-01', e1rm: 100, tonnage: 4000 },
      { date: '2026-12-08', e1rm: 100, tonnage: 4000 },
      { date: '2026-12-15', e1rm: 100, tonnage: 4000 },
      { date: '2026-12-22', e1rm: 100, tonnage: 4000 },
    ]);
    expect(result.verdict).toBe('stalled');
    expect(result.changePct).toBe(0);
  });

  it('needs at least four sessions before it judges', () => {
    expect(overloadVerdict([{ date: '2026-12-01', e1rm: 100, tonnage: 1 }]).verdict).toBe('stalled');
  });

  it('asks for a deload only after three near failure sessions and a stuck single', () => {
    expect(
      needsDeload([
        { avgRir: 1, e1rm: 100 },
        { avgRir: 0.5, e1rm: 100 },
        { avgRir: 0, e1rm: 99 },
        { avgRir: 0, e1rm: 98 },
      ]),
    ).toBe(true);
    expect(
      needsDeload([
        { avgRir: 2, e1rm: 100 },
        { avgRir: 2, e1rm: 102 },
        { avgRir: 2, e1rm: 104 },
        { avgRir: 2, e1rm: 106 },
      ]),
    ).toBe(false);
  });
});
