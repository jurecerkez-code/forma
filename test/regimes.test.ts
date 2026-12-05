import { describe, expect, it } from 'vitest';
import {
  REGIMES,
  expectedWeeklyChangeKg,
  expectedWeeklyChangePct,
  fitsRegime,
  targetsForCustom,
  targetsForDay,
  targetsForRegime,
} from '../src/domain/regimes.js';

const male = {
  sex: 'male' as const,
  age: 28,
  heightCm: 180,
  weightKg: 80,
  activity: 'moderate' as const,
};

const female = {
  sex: 'female' as const,
  age: 27,
  heightCm: 168,
  weightKg: 62,
  activity: 'light' as const,
};

describe('three regimes', () => {
  it('ships exactly cut, maintain and gain', () => {
    expect(Object.keys(REGIMES)).toEqual(['cut', 'maintain', 'gain_muscle']);
  });

  it('cut male average day', () => {
    expect(targetsForRegime(male, 'cut')).toEqual({ bmr: 1790, tdee: 2775, kcal: 2220, proteinG: 176, carbsG: 111, fatG: 119 });
  });

  it('maintain female average day', () => {
    expect(targetsForRegime(female, 'maintain')).toEqual({ bmr: 1374, tdee: 1889, kcal: 1889, proteinG: 112, carbsG: 189, fatG: 76 });
  });

  it('gain male average day', () => {
    expect(targetsForRegime(male, 'gain_muscle')).toEqual({ bmr: 1790, tdee: 2775, kcal: 3052, proteinG: 160, carbsG: 420, fatG: 81 });
  });
});

describe('training and rest days', () => {
  it('cut male on a training day', () => {
    expect(targetsForDay(male, 'cut', 4, 'training')).toEqual({
      bmr: 1790,
      tdee: 2775,
      kcal: 2398,
      proteinG: 176,
      carbsG: 180,
      fatG: 108,
    });
  });

  it('cut male on a rest day', () => {
    expect(targetsForDay(male, 'cut', 4, 'rest')).toEqual({
      bmr: 1790,
      tdee: 2775,
      kcal: 1983,
      proteinG: 176,
      carbsG: 74,
      fatG: 109,
    });
  });

  it('maintain female on a training day', () => {
    expect(targetsForDay(female, 'maintain', 3, 'training')).toMatchObject({ kcal: 2040, proteinG: 112, carbsG: 230, fatG: 75 });
  });

  it('maintain female on a rest day', () => {
    expect(targetsForDay(female, 'maintain', 3, 'rest')).toMatchObject({ kcal: 1776, proteinG: 112, carbsG: 155, fatG: 79 });
  });

  it('keeps the week on the regime calories', () => {
    for (const days of [2, 3, 4, 5, 6]) {
      for (const regime of ['cut', 'maintain', 'gain_muscle'] as const) {
        const base = targetsForRegime(male, regime).kcal;
        const training = targetsForDay(male, regime, days, 'training').kcal;
        const rest = targetsForDay(male, regime, days, 'rest').kcal;
        const week = training * days + rest * (7 - days);
        expect(Math.abs(week - base * 7)).toBeLessThanOrEqual(3);
      }
    }
  });

  it('gives training days more carbs than rest days in every regime', () => {
    for (const regime of ['cut', 'maintain', 'gain_muscle'] as const) {
      const training = targetsForDay(male, regime, 4, 'training');
      const rest = targetsForDay(male, regime, 4, 'rest');
      expect(training.carbsG).toBeGreaterThan(rest.carbsG);
      expect(training.proteinG).toBe(rest.proteinG);
    }
  });

  it('does not invent a compensation when nobody trains or everybody trains', () => {
    const base = targetsForRegime(male, 'cut').kcal;
    expect(targetsForDay(male, 'cut', 0, 'rest').kcal).toBe(base);
    expect(targetsForDay(male, 'cut', 7, 'training').kcal).toBe(base);
  });

  it('rejects an impossible week', () => {
    expect(() => targetsForDay(male, 'cut', 9, 'rest')).toThrow(RangeError);
  });
});

describe('expected change', () => {
  it('computes weekly kilos from the calorie gap', () => {
    const cut = targetsForRegime(male, 'cut');
    expect(expectedWeeklyChangeKg(cut)).toBe(-0.5);
    expect(expectedWeeklyChangePct(cut, 80)).toBe(-0.63);
  });

  it('says whether a preset keeps its promise', () => {
    expect(fitsRegime(targetsForRegime(male, 'cut'), 'cut', 80)).toBe(true);
    expect(fitsRegime({ ...targetsForRegime(male, 'cut'), kcal: 1500 }, 'cut', 80)).toBe(false);
  });
});

describe('own plan', () => {
  it('runs the same maths with custom numbers', () => {
    const t = targetsForCustom(male, { goalAdjustPct: -10, proteinPerKg: 2, carbShare: { training: 0.25, rest: 0.2 } }, 4, 'rest');
    expect(t.kcal).toBe(2230);
    expect(t.proteinG).toBe(160);
    expect(t.carbsG).toBe(112);
    expect(t.fatG).toBe(127);
  });
});
