import {
  CARB_PRESETS,
  GOAL_ADJUST_PCT,
  targets,
  type ActivityLevel,
  type CarbPreset,
  type Targets,
} from './tdee.js';

export type RegimeId = 'cut' | 'maintain' | 'gain_muscle';
export type DayType = 'training' | 'rest';

export type Regime = {
  id: RegimeId;
  label: string;
  summary: string;
  goalAdjustPct: number;
  proteinPerKg: number;
  carbPreset: CarbPreset;
  carbShare: Record<DayType, number>;
  trainingBoostPct: number;
  weeklyChangePct: [number, number];
};

export type BodyProfile = {
  sex: 'male' | 'female';
  age: number;
  heightCm: number;
  weightKg: number;
  bodyFatPct?: number | null;
  activity: ActivityLevel;
};

export const REGIMES: Record<RegimeId, Regime> = {
  cut: {
    id: 'cut',
    label: 'Mršavljenje i mast',
    summary: 'Manjak 20%, proteini visoko. Na treningu 8% više kalorija i više ugljikohidrata, na odmoru manje.',
    goalAdjustPct: -20,
    proteinPerKg: 2.2,
    carbPreset: 'low',
    carbShare: { training: 0.3, rest: 0.15 },
    trainingBoostPct: 8,
    weeklyChangePct: [-1, -0.5],
  },
  maintain: {
    id: 'maintain',
    label: 'Održavanje',
    summary: 'Kalorije na potrošnji. Trening nosi više ugljikohidrata, odmor više masti, težina stoji.',
    goalAdjustPct: 0,
    proteinPerKg: 1.8,
    carbPreset: 'med',
    carbShare: { training: 0.45, rest: 0.35 },
    trainingBoostPct: 8,
    weeklyChangePct: [-0.2, 0.2],
  },
  gain_muscle: {
    id: 'gain_muscle',
    label: 'Dobivanje mišića',
    summary: 'Višak 10%, proteini 2 g/kg. Trening je ugljikohidratni, odmor nosi isti višak u manjoj mjeri.',
    goalAdjustPct: 10,
    proteinPerKg: 2,
    carbPreset: 'high',
    carbShare: { training: 0.55, rest: 0.45 },
    trainingBoostPct: 8,
    weeklyChangePct: [0.2, 0.5],
  },
};

export const KCAL_PER_KG_FAT = 7700;

export function targetsForRegime(profile: BodyProfile, regimeId: RegimeId): Targets {
  return targets(withRegime(profile, REGIMES[regimeId]));
}

export function targetsForDay(
  profile: BodyProfile,
  regimeId: RegimeId,
  trainingDaysPerWeek: number,
  dayType: DayType,
): Targets {
  assertTrainingDays(trainingDaysPerWeek);
  const regime = REGIMES[regimeId];
  const base = targetsForRegime(profile, regimeId);
  const kcal = dayKcal(base.kcal, regime.trainingBoostPct, trainingDaysPerWeek, dayType);
  return macrosFor(kcal, base, regime.proteinPerKg, profile.weightKg, regime.carbShare[dayType]);
}

export type CustomPlan = {
  goalAdjustPct: number;
  proteinPerKg: number;
  carbShare: Record<DayType, number>;
  trainingBoostPct?: number;
};

// The presets are starting points; the user's own numbers go through the same maths.
export function targetsForCustom(
  profile: BodyProfile,
  plan: CustomPlan,
  trainingDaysPerWeek: number,
  dayType: DayType,
): Targets {
  assertTrainingDays(trainingDaysPerWeek);
  const base = targets(
    withRegime(profile, { ...REGIMES.maintain, ...plan, id: 'maintain', label: 'Vlastiti plan', summary: '' }),
  );
  const boost = plan.trainingBoostPct ?? REGIMES.maintain.trainingBoostPct;
  const kcal = dayKcal(base.kcal, boost, trainingDaysPerWeek, dayType);
  return macrosFor(kcal, base, plan.proteinPerKg, profile.weightKg, plan.carbShare[dayType]);
}

// Training days run a surplus, rest days pay it back, so the week still lands on the regime's calories.
function dayKcal(baseKcal: number, boostPct: number, trainingDays: number, dayType: DayType): number {
  if (trainingDays === 0 || trainingDays === 7) return baseKcal;
  const boost = Math.round((baseKcal * boostPct) / 100);
  if (dayType === 'training') return baseKcal + boost;
  const weekly = baseKcal * 7;
  const spent = (baseKcal + boost) * trainingDays;
  return Math.round((weekly - spent) / (7 - trainingDays));
}

function macrosFor(kcal: number, base: Targets, proteinPerKg: number, weightKg: number, carbShare: number): Targets {
  const carbsG = Math.round((kcal * carbShare) / 4);
  let proteinG = Math.round(proteinPerKg * weightKg);
  if (proteinG * 4 + carbsG * 4 > kcal) proteinG = Math.max(0, Math.round((kcal - carbsG * 4) / 4));
  const fatG = Math.max(0, Math.round((kcal - proteinG * 4 - carbsG * 4) / 9));
  return { ...base, kcal, proteinG, carbsG, fatG };
}

function assertTrainingDays(days: number): void {
  if (!Number.isInteger(days) || days < 0 || days > 7) throw new RangeError(`Training days must be 0 to 7, got ${days}`);
}

export function expectedWeeklyChangeKg(t: Targets): number {
  return Math.round(((t.kcal - t.tdee) * 7 * 100) / KCAL_PER_KG_FAT) / 100;
}

export function expectedWeeklyChangePct(t: Targets, weightKg: number): number {
  const kg = ((t.kcal - t.tdee) * 7) / KCAL_PER_KG_FAT;
  return Math.round((kg / weightKg) * 100 * 100) / 100;
}

// Flags a preset that cannot deliver its own promise on this body, for example a 20% deficit on 55 kg.
export function fitsRegime(t: Targets, regimeId: RegimeId, weightKg: number): boolean {
  const regime = REGIMES[regimeId];
  const pct = expectedWeeklyChangePct(t, weightKg);
  return pct >= regime.weeklyChangePct[0] && pct <= regime.weeklyChangePct[1];
}

function withRegime(profile: BodyProfile, regime: Regime) {
  return {
    ...profile,
    goal: regime.goalAdjustPct < 0 ? ('reduce_fat' as const) : regime.goalAdjustPct > 0 ? ('gain' as const) : ('maintain' as const),
    goalAdjustPct: regime.goalAdjustPct,
    proteinPerKg: regime.proteinPerKg,
    carbPreset: regime.carbPreset,
  };
}

export const GOAL_LABELS: Record<keyof typeof GOAL_ADJUST_PCT, string> = {
  reduce_fat: 'Manjak',
  maintain: 'Održavanje',
  gain: 'Višak',
};

export const CARB_LABELS: Record<keyof typeof CARB_PRESETS, string> = {
  low: 'nisko',
  med: 'srednje',
  high: 'visoko',
};

export const DAY_TYPE_LABELS: Record<DayType, string> = {
  training: 'Trening',
  rest: 'Odmor',
};
