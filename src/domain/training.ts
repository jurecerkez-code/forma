export type Prescription = {
  sets: number;
  repsMin: number | null;
  repsMax: number | null;
  weightKg: number | null;
};

export type LoggedSet = {
  weightKg: number | null;
  reps: number | null;
  isWarmup?: boolean;
};

const PRESCRIPTION = /^\s*(\d+)\s*[x×]\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:@\s*([\d.,]+)\s*(?:kg)?)?\s*$/i;
const BODYWEIGHT = /\bbw\b|bodyweight|tjelesn/i;

export function parsePrescription(text: string): Prescription {
  const normalized = text.trim();
  if (BODYWEIGHT.test(normalized)) {
    const bare = PRESCRIPTION.exec(normalized.replace(BODYWEIGHT, '').replace(/@/, ' @ ').trim());
    return {
      sets: bare ? Number(bare[1]) : 3,
      repsMin: bare ? Number(bare[2]) : parseRepsOnly(normalized),
      repsMax: bare && bare[3] ? Number(bare[3]) : bare ? Number(bare[2]) : parseRepsOnly(normalized),
      weightKg: null,
    };
  }
  const match = PRESCRIPTION.exec(normalized);
  if (!match) throw new RangeError(`Cannot read prescription: "${text}"`);
  const sets = Number(match[1]);
  const repsMin = Number(match[2]);
  const repsMax = match[3] ? Number(match[3]) : repsMin;
  const weightKg = match[4] ? Number(match[4].replace(',', '.')) : null;
  if (repsMax < repsMin) throw new RangeError(`Rep range inverted: "${text}"`);
  return { sets, repsMin, repsMax, weightKg };
}

function parseRepsOnly(text: string): number | null {
  const reps = /(\d+)/.exec(text);
  return reps ? Number(reps[1]) : null;
}

// Epley, rounded to the nearest half kilo: 0.5 kg is the smallest plate step people log.
export function e1rm(weightKg: number, reps: number): number {
  if (weightKg <= 0) return 0;
  if (reps <= 0) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 2) / 2;
}

export function sessionVolume(sets: LoggedSet[]): number {
  return Math.round(
    sets.reduce((sum, set) => {
      if (set.isWarmup) return sum;
      if (set.weightKg == null || set.reps == null) return sum;
      return sum + set.weightKg * set.reps;
    }, 0),
  );
}

export function bestE1rm(sets: LoggedSet[]): number {
  return sets.reduce((best, set) => {
    if (set.weightKg == null || set.reps == null) return best;
    return Math.max(best, e1rm(set.weightKg, set.reps));
  }, 0);
}
