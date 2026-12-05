import { describe, expect, it } from 'vitest';
import { nrvBand, nrvPercent, recipeTotals, roundTo, scaleFood, sumMacros } from '../src/domain/food.js';
import { saltFromSodium } from '../src/domain/nutrients.js';

const chicken = { kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, fiberG: 0 };
const rice = { kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3, fiberG: 0.4 };

describe('scaleFood', () => {
  it('scales 100 gram values to the eaten weight', () => {
    expect(scaleFood(chicken, 180)).toEqual({ kcal: 297, proteinG: 55.8, carbsG: 0, fatG: 6.5, fiberG: 0 });
  });

  it('treats missing nutrients as zero', () => {
    expect(scaleFood({ kcal: 400 }, 50)).toEqual({ kcal: 200, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 });
  });

  it('rejects negative grams', () => {
    expect(() => scaleFood(chicken, -10)).toThrow(RangeError);
  });
});

describe('recipeTotals', () => {
  it('sums ingredients and divides by servings', () => {
    const r = recipeTotals([{ per100g: chicken, grams: 180 }, { per100g: rice, grams: 130 }], 2);
    expect(r.totalGrams).toBe(310);
    expect(r.total).toEqual({ kcal: 466, proteinG: 59.3, carbsG: 36.4, fatG: 6.9, fiberG: 0.5 });
    expect(r.perServing).toEqual({ kcal: 233, proteinG: 29.7, carbsG: 18.2, fatG: 3.5, fiberG: 0.3 });
  });

  it('rejects zero servings', () => {
    expect(() => recipeTotals([], 0)).toThrow(RangeError);
  });
});

describe('macros', () => {
  it('sums with one decimal, not floating noise', () => {
    const total = sumMacros([scaleFood(chicken, 180), scaleFood(chicken, 170)]);
    expect(total.proteinG).toBe(108.5);
    expect(roundTo(0.1 + 0.2, 1)).toBe(0.3);
  });
});

describe('reference values', () => {
  it('computes percent of reference intake', () => {
    expect(nrvPercent(82, 80)).toBe(103);
    expect(nrvPercent(0, 80)).toBe(0);
  });

  it('bands a day of vitamins and minerals', () => {
    expect(nrvBand(20)).toBe('low');
    expect(nrvBand(75)).toBe('under');
    expect(nrvBand(103)).toBe('met');
    expect(nrvBand(340)).toBe('over');
  });

  it('converts sodium to salt', () => {
    expect(saltFromSodium(800)).toBe(2);
    expect(saltFromSodium(1200)).toBe(3);
  });
});
