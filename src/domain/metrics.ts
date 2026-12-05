import { addDays, daysBetween } from './dates.js';

export type Point = { date: string; value: number };

export function trailingAverage(points: Point[], date: string, days: number): number | null {
  if (!Number.isInteger(days) || days < 1) throw new RangeError(`Window must be a positive integer: ${days}`);
  const from = addDays(date, -(days - 1));
  const window = points.filter((p) => p.date >= from && p.date <= date);
  if (window.length === 0) return null;
  return window.reduce((sum, p) => sum + p.value, 0) / window.length;
}

// Daily weight swings of a kilo or more are water and salt, so the UI shows this, not the raw point.
export function trendWeight(points: Point[], date: string): number | null {
  const average = trailingAverage(points, date, 7);
  return average == null ? null : Math.round(average * 10) / 10;
}

export function changeOver(points: Point[], from: string, to: string): number | null {
  const start = points.find((p) => p.date === from);
  const end = points.find((p) => p.date === to);
  if (!start || !end) return null;
  return Math.round((end.value - start.value) * 10) / 10;
}

export function zScore(value: number, baseline: number[]): number | null {
  if (baseline.length < 7) return null;
  const mean = baseline.reduce((sum, v) => sum + v, 0) / baseline.length;
  const variance = baseline.reduce((sum, v) => sum + (v - mean) ** 2, 0) / baseline.length;
  const sd = Math.sqrt(variance);
  if (sd < 1e-9) return null;
  return (value - mean) / sd;
}

export type ReadinessInputs = {
  hrvMs: number | null;
  restingHr: number | null;
  sleepMinutes: number | null;
};

export type ReadinessBaselines = {
  hrvMs: number[];
  restingHr: number[];
  sleepMinutes: number[];
};

// 50 is a normal day. HRV and sleep above baseline lift it, resting heart rate above baseline lowers it.
export function readiness(inputs: ReadinessInputs, baselines: ReadinessBaselines): number | null {
  const terms: number[] = [];
  const push = (value: number | null, baseline: number[], direction: 1 | -1) => {
    if (value == null) return;
    const z = zScore(value, baseline);
    if (z != null) terms.push(direction * Math.max(-2, Math.min(2, z)));
  };
  push(inputs.hrvMs, baselines.hrvMs, 1);
  push(inputs.sleepMinutes, baselines.sleepMinutes, 1);
  push(inputs.restingHr, baselines.restingHr, -1);
  if (terms.length < 2) return null;
  const raw = 50 + 15 * (terms.reduce((sum, t) => sum + t, 0) / terms.length);
  return Math.round(Math.max(0, Math.min(100, raw)));
}

export type DayAdherence = {
  kcalTarget: number;
  kcalEaten: number;
  proteinTarget: number;
  proteinEaten: number;
};

// Full credit inside 10% of the calorie target, half credit inside 20%, nothing outside.
export function nutritionAdherence(day: DayAdherence): number {
  if (day.kcalTarget <= 0) return 0;
  const delta = Math.abs(day.kcalEaten - day.kcalTarget) / day.kcalTarget;
  const kcalPart = delta <= 0.1 ? 1 : delta <= 0.2 ? 0.5 : 0;
  const proteinPart = day.proteinEaten >= day.proteinTarget * 0.9 ? 1 : day.proteinEaten >= day.proteinTarget * 0.75 ? 0.5 : 0;
  return (kcalPart + proteinPart) / 2;
}

export function habitStreak(dates: string[], today: string): number {
  const logged = new Set(dates);
  let cursor = logged.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (logged.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function coverage(points: Point[], from: string, to: string): number {
  const total = daysBetween(from, to) + 1;
  const logged = points.filter((p) => p.date >= from && p.date <= to).length;
  return Math.round((logged / total) * 100) / 100;
}
