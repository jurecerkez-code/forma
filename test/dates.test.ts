import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, eachDay, fromISO, monthRange, toISO, weekStart } from '../src/domain/dates.js';

describe('calendar strings', () => {
  it('round trips a date', () => {
    expect(toISO(fromISO('2026-12-05'))).toBe('2026-12-05');
  });

  it('rejects anything that is not a real day', () => {
    expect(() => fromISO('05.12.2026')).toThrow(RangeError);
    expect(() => fromISO('2026-13-01')).toThrow(RangeError);
    expect(() => fromISO('2026-02-30')).toThrow(RangeError);
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts days between', () => {
    expect(daysBetween('2026-12-01', '2026-12-31')).toBe(30);
    expect(daysBetween('2026-12-31', '2026-12-01')).toBe(-30);
  });
});

describe('week boundaries', () => {
  it('starts the week on Monday', () => {
    expect(weekStart('2026-12-07')).toBe('2026-12-07');
    expect(weekStart('2026-12-05')).toBe('2026-11-30');
    expect(weekStart('2026-12-06')).toBe('2026-11-30');
  });
});

describe('month boundaries', () => {
  it('covers february in a leap year', () => {
    expect(monthRange('2024-02-10')).toEqual({ start: '2024-02-01', end: '2024-02-29' });
  });

  it('covers december', () => {
    expect(monthRange('2026-12-15')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
  });

  it('lists every day of a week', () => {
    expect(eachDay('2026-11-30', '2026-12-06')).toHaveLength(7);
  });
});
