export const ACTIVITY_FACTORS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  heavy: 1.725,
  athlete: 1.9,
} as const;

export const GOAL_ADJUST_PCT = {
  reduce_fat: -5,
  maintain: 0,
  gain: 5,
} as const;

export const CARB_PRESETS = {
  low: 0.2,
  med: 0.4,
  high: 0.55,
} as const;

export type ActivityLevel = keyof typeof ACTIVITY_FACTORS;
export type Goal = keyof typeof GOAL_ADJUST_PCT;
export type CarbPreset = keyof typeof CARB_PRESETS;

export type ProfileInput = {
  sex: 'male' | 'female';
  age: number;
  heightCm: number;
  weightKg: number;
  bodyFatPct?: number | null;
  activity: ActivityLevel;
  goal: Goal;
  goalAdjustPct?: number | null;
  proteinPerKg?: number;
  carbPreset?: CarbPreset;
};

export type Targets = {
  bmr: number;
  tdee: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

const DEFAULT_PROTEIN_PER_KG = 2.2;

export function bmr(input: ProfileInput): number {
  const { sex, age, heightCm, weightKg, bodyFatPct } = input;
  assertPositive({ age, heightCm, weightKg });
  if (bodyFatPct != null) {
    if (bodyFatPct <= 0 || bodyFatPct >= 70) throw new RangeError(`Body fat out of range: ${bodyFatPct}`);
    const leanKg = weightKg * (1 - bodyFatPct / 100);
    return 370 + 21.6 * leanKg;
  }
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

export function targets(input: ProfileInput): Targets {
  const base = bmr(input);
  const tdee = base * ACTIVITY_FACTORS[input.activity];
  const adjustPct = input.goalAdjustPct ?? GOAL_ADJUST_PCT[input.goal];
  const kcal = Math.round(tdee * (1 + adjustPct / 100));

  let proteinG = Math.round((input.proteinPerKg ?? DEFAULT_PROTEIN_PER_KG) * input.weightKg);
  const carbsG = Math.round((kcal * CARB_PRESETS[input.carbPreset ?? 'med']) / 4);

  // Protein gives way when the carb preset leaves no room for it; fat is always the remainder.
  if (proteinG * 4 + carbsG * 4 > kcal) {
    proteinG = Math.max(0, Math.round((kcal - carbsG * 4) / 4));
  }
  const fatG = Math.max(0, Math.round((kcal - proteinG * 4 - carbsG * 4) / 9));

  return {
    bmr: Math.round(base),
    tdee: Math.round(tdee),
    kcal,
    proteinG,
    carbsG,
    fatG,
  };
}

export type MealShare = { kcal: number; proteinG: number; carbsG: number; fatG: number };

export function splitByMeals(t: Targets, meals: number): MealShare[] {
  if (!Number.isInteger(meals) || meals < 1) throw new RangeError(`Meals must be a positive integer: ${meals}`);
  const per = (v: number) => Math.floor(v / meals);
  const rest = (v: number) => v - per(v) * (meals - 1);
  return Array.from({ length: meals }, (_, i) => {
    const last = i === meals - 1;
    return {
      kcal: last ? rest(t.kcal) : per(t.kcal),
      proteinG: last ? rest(t.proteinG) : per(t.proteinG),
      carbsG: last ? rest(t.carbsG) : per(t.carbsG),
      fatG: last ? rest(t.fatG) : per(t.fatG),
    };
  });
}

function assertPositive(values: Record<string, number>): void {
  for (const [key, value] of Object.entries(values)) {
    if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${key} must be positive, got ${value}`);
  }
}
