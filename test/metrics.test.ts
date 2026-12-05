import { describe, expect, it } from 'vitest';
import { coverage, habitStreak, nutritionAdherence, readiness, trailingAverage, trendWeight, zScore } from '../src/domain/metrics.js';

const weights = [
  { date: '2026-12-01', value: 80 },
  { date: '2026-12-02', value: 79.6 },
  { date: '2026-12-03', value: 80.4 },
];

describe('trailingAverage', () => {
  it('averages the window that ends on the date', () => {
    expect(trailingAverage(weights, '2026-12-03', 3)).toBeCloseTo(80, 5);
    expect(trailingAverage(weights, '2026-12-03', 1)).toBe(80.4);
  });

  it('returns nothing when the window is empty', () => {
    expect(trailingAverage(weights, '2026-11-01', 7)).toBeNull();
  });

  it('shows a one decimal trend weight', () => {
    expect(trendWeight(weights, '2026-12-03')).toBe(80);
  });
});

describe('zScore', () => {
  const baseline = [50, 48, 52, 49, 51, 50, 53, 47, 50, 50];

  it('needs a baseline before it says anything', () => {
    expect(zScore(60, [50, 48, 52])).toBeNull();
  });

  it('returns null on a flat baseline', () => {
    expect(zScore(60, Array(10).fill(50))).toBeNull();
  });

  it('measures distance in standard deviations', () => {
    expect(zScore(53, baseline)).toBeCloseTo(1.79, 1);
  });
});

describe('readiness', () => {
  const baselines = {
    hrvMs: Array(30).fill(50).map((v, i) => v + (i % 2 === 0 ? -3 : 3)),
    sleepMinutes: Array(30).fill(420).map((v, i) => v + (i % 2 === 0 ? -10 : 10)),
    restingHr: Array(30).fill(55).map((v, i) => v + (i % 2 === 0 ? -2 : 2)),
  };

  it('calls an average day 50', () => {
    expect(readiness({ hrvMs: 50, restingHr: 55, sleepMinutes: 420 }, baselines)).toBe(50);
  });

  it('lifts the score on good recovery', () => {
    const score = readiness({ hrvMs: 60, restingHr: 50, sleepMinutes: 450 }, baselines);
    expect(score).toBeGreaterThan(50);
  });

  it('drops the score when resting heart rate is up', () => {
    const score = readiness({ hrvMs: 50, restingHr: 62, sleepMinutes: 420 }, baselines);
    expect(score).toBeLessThan(50);
  });

  it('stays quiet with fewer than two signals', () => {
    expect(readiness({ hrvMs: 60, restingHr: null, sleepMinutes: null }, baselines)).toBeNull();
  });
});

describe('adherence', () => {
  it('gives full credit inside 10 percent', () => {
    expect(nutritionAdherence({ kcalTarget: 2600, kcalEaten: 2700, proteinTarget: 176, proteinEaten: 170 })).toBe(1);
  });

  it('gives half credit for a sloppy day', () => {
    expect(nutritionAdherence({ kcalTarget: 2600, kcalEaten: 3100, proteinTarget: 176, proteinEaten: 150 })).toBe(0.5);
  });

  it('gives nothing for a write off', () => {
    expect(nutritionAdherence({ kcalTarget: 2600, kcalEaten: 3600, proteinTarget: 176, proteinEaten: 90 })).toBe(0);
  });
});

describe('habitStreak', () => {
  it('counts back from today', () => {
    expect(habitStreak(['2026-12-05', '2026-12-04', '2026-12-03', '2026-12-01'], '2026-12-05')).toBe(3);
  });

  it('forgives a day that is not over yet', () => {
    expect(habitStreak(['2026-12-04', '2026-12-03'], '2026-12-05')).toBe(2);
  });

  it('is zero when the last entry is old', () => {
    expect(habitStreak(['2026-11-01'], '2026-12-05')).toBe(0);
  });
});

describe('coverage', () => {
  it('says how much of a period has data', () => {
    const points = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'].map((date) => ({ date, value: 1 }));
    expect(coverage(points, '2026-12-01', '2026-12-07')).toBe(0.71);
  });
});
