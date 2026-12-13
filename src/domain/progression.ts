import type { ExercisePlan } from './programs';

export type SetLog = { weightKg: number | null; reps: number; rir?: number | null };

export type ProgressionAction = 'add_weight' | 'add_reps' | 'hold' | 'reduce' | 'bodyweight_reps';

export type NextTarget = {
  weightKg: number | null;
  repsTarget: number;
  action: ProgressionAction;
  reason: string;
  /** Isti razlog na engleskom. */
  reasonEn: string;
};

export function roundToIncrement(value: number, incrementKg: number): number {
  if (incrementKg <= 0) return value;
  return Math.round(value / incrementKg) * incrementKg;
}

// Double progression: fill the rep range, then add weight and start again at the bottom.
export function nextTarget(last: SetLog[], plan: Pick<ExercisePlan, 'repsMin' | 'repsMax' | 'incrementKg'>): NextTarget {
  const done = last.filter((s) => s.reps > 0);
  if (done.length === 0) {
    return { weightKg: null, repsTarget: plan.repsMax, action: 'hold', reason: 'Nema zapisa, ostaje plan', reasonEn: 'No log yet, the plan stays' };
  }

  const bodyweight = done.every((s) => s.weightKg == null);
  if (bodyweight) {
    const allMaxed = done.every((s) => s.reps >= plan.repsMax);
    return {
      weightKg: null,
      repsTarget: allMaxed ? plan.repsMax + 1 : plan.repsMax,
      action: allMaxed ? 'bodyweight_reps' : 'add_reps',
      reason: allMaxed ? 'Sve serije na vrhu raspona, dodaj ponavljanje' : 'Ostani na tijelu, gurni ponavljanja',
      reasonEn: allMaxed ? 'All sets at the top of the range, add a rep' : 'Stay with bodyweight, push the reps',
    };
  }

  const weight = Math.max(...done.map((s) => s.weightKg ?? 0));
  const reps = done.map((s) => s.reps);
  const minReps = Math.min(...reps);
  const allMaxed = reps.every((r) => r >= plan.repsMax);
  const rirValues = done.map((s) => s.rir).filter((r): r is number => r != null);
  const avgRir = rirValues.length ? rirValues.reduce((a, b) => a + b, 0) / rirValues.length : null;

  if (minReps < plan.repsMin && avgRir != null && avgRir <= 0) {
    const reduced = roundToIncrement(weight * 0.95, plan.incrementKg);
    return {
      weightKg: reduced,
      repsTarget: plan.repsMin,
      action: 'reduce',
      reason: 'Propao ispod raspona do otkaza, skini 5% i vrati se na dno raspona',
      reasonEn: 'Fell below the range at failure, drop 5% and go back to the bottom of the range',
    };
  }

  if (allMaxed) {
    return {
      weightKg: roundToIncrement(weight + plan.incrementKg, plan.incrementKg),
      repsTarget: plan.repsMin,
      action: 'add_weight',
      reason: `Sve serije na ${plan.repsMax}, dodaj ${String(plan.incrementKg).replace('.', ',')} kg`,
      reasonEn: `All sets at ${plan.repsMax}, add ${plan.incrementKg} kg`,
    };
  }

  if (avgRir != null && avgRir >= 3 && minReps >= plan.repsMin) {
    return {
      weightKg: roundToIncrement(weight + plan.incrementKg, plan.incrementKg),
      repsTarget: plan.repsMin,
      action: 'add_weight',
      reason: 'Ostalo je 3 ili više ponavljanja u rezervi, težina je premala',
      reasonEn: '3 or more reps left in reserve, the weight is too light',
    };
  }

  return { weightKg: weight, repsTarget: plan.repsMax, action: 'add_reps', reason: 'Ista težina, puni raspon ponavljanja', reasonEn: 'Same weight, fill the rep range' };
}

export type EffortSummary = { hardSets: number; failureSets: number; avgRir: number | null; totalReps: number };

export function effortSummary(sets: SetLog[]): EffortSummary {
  const worked = sets.filter((s) => s.reps > 0);
  const rirs = worked.map((s) => s.rir).filter((r): r is number => r != null);
  return {
    hardSets: worked.filter((s) => s.rir != null && s.rir <= 3).length,
    failureSets: worked.filter((s) => s.rir === 0).length,
    avgRir: rirs.length ? Math.round((rirs.reduce((a, b) => a + b, 0) / rirs.length) * 10) / 10 : null,
    totalReps: worked.reduce((sum, s) => sum + s.reps, 0),
  };
}

export type SessionPoint = { date: string; e1rm: number; tonnage: number };

export type OverloadVerdict = 'progressing' | 'stalled' | 'regressing';

// Compares the best estimated single of the first half of the period with the second half.
export function overloadVerdict(sessions: SessionPoint[]): { verdict: OverloadVerdict; changePct: number } {
  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length < 4) return { verdict: 'stalled', changePct: 0 };
  const mid = Math.floor(sorted.length / 2);
  const first = Math.max(...sorted.slice(0, mid).map((s) => s.e1rm));
  const second = Math.max(...sorted.slice(mid).map((s) => s.e1rm));
  if (first <= 0) return { verdict: 'stalled', changePct: 0 };
  const changePct = Math.round(((second - first) / first) * 1000) / 10;
  if (changePct >= 2) return { verdict: 'progressing', changePct };
  if (changePct <= -2) return { verdict: 'regressing', changePct };
  return { verdict: 'stalled', changePct };
}

// A deload is due when the last three sessions were all near failure and the best single has stopped moving.
export function needsDeload(history: Array<{ avgRir: number | null; e1rm: number }>): boolean {
  const last = history.slice(-4);
  if (last.length < 4) return false;
  const recent = last.slice(-3);
  const allHard = recent.every((s) => s.avgRir != null && s.avgRir <= 0.5);
  const best = (rows: Array<{ e1rm: number }>) => Math.max(...rows.map((r) => r.e1rm));
  const flat = best(last.slice(-3)) <= best(last.slice(0, 1));
  return allHard && flat;
}

export function tonnage(sets: SetLog[]): number {
  return Math.round(
    sets.reduce((sum, s) => sum + (s.weightKg ?? 0) * s.reps, 0),
  );
}
