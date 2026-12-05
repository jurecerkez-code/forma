import { describe, expect, it } from 'vitest';
import { bmr, splitByMeals, targets } from '../src/domain/tdee.js';

const male = {
  sex: 'male' as const,
  age: 28,
  heightCm: 180,
  weightKg: 80,
  activity: 'moderate' as const,
  goal: 'reduce_fat' as const,
};

const female = {
  sex: 'female' as const,
  age: 27,
  heightCm: 168,
  weightKg: 62,
  activity: 'light' as const,
  goal: 'maintain' as const,
};

describe('bmr', () => {
  it('uses Mifflin-St Jeor without body fat', () => {
    expect(bmr(male)).toBeCloseTo(1790, 5);
    expect(bmr(female)).toBeCloseTo(1374, 5);
  });

  it('uses Katch-McArdle when body fat is known', () => {
    expect(bmr({ ...male, bodyFatPct: 15 })).toBeCloseTo(1838.8, 1);
  });

  it('rejects impossible bodies', () => {
    expect(() => bmr({ ...male, weightKg: 0 })).toThrow(RangeError);
    expect(() => bmr({ ...male, bodyFatPct: 80 })).toThrow(RangeError);
  });
});

describe('targets', () => {
  it('matches the male reference case', () => {
    expect(targets(male)).toEqual({ bmr: 1790, tdee: 2775, kcal: 2636, proteinG: 176, carbsG: 264, fatG: 97 });
  });

  it('matches the female reference case', () => {
    expect(targets(female)).toEqual({ bmr: 1374, tdee: 1889, kcal: 1889, proteinG: 136, carbsG: 189, fatG: 65 });
  });

  it('matches the body fat reference case', () => {
    expect(targets({ ...male, bodyFatPct: 15 })).toEqual({ bmr: 1839, tdee: 2850, kcal: 2708, proteinG: 176, carbsG: 271, fatG: 102 });
  });

  it('keeps macros in kcal when the carb preset leaves no room for protein', () => {
    const t = targets({ ...male, weightKg: 100, goal: 'maintain', goalAdjustPct: -42, carbPreset: 'high' });
    expect(t.kcal).toBe(1789);
    expect(t.proteinG).toBe(201);
    expect(t.fatG).toBe(0);
    expect(t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9).toBeCloseTo(t.kcal, -1);
  });
});

describe('splitByMeals', () => {
  it('never loses a calorie or a gram to rounding', () => {
    const t = targets(male);
    const meals = splitByMeals(t, 4);
    const sum = (key: keyof (typeof meals)[number]) => meals.reduce((s, m) => s + m[key], 0);
    expect(sum('kcal')).toBe(t.kcal);
    expect(sum('proteinG')).toBe(t.proteinG);
    expect(sum('carbsG')).toBe(t.carbsG);
    expect(sum('fatG')).toBe(t.fatG);
  });

  it('puts the remainder in the last meal', () => {
    const meals = splitByMeals({ bmr: 0, tdee: 0, kcal: 2636, proteinG: 176, carbsG: 264, fatG: 97 }, 3);
    expect(meals.map((m) => m.fatG)).toEqual([32, 32, 33]);
  });
});
