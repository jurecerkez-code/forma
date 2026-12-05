export type Macros = {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
};

export type Per100g = Partial<Macros>;

export type FoodAmount = { per100g: Per100g; grams: number };

const MACRO_KEYS = ['proteinG', 'carbsG', 'fatG', 'fiberG'] as const;

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function scaleFood(per100g: Per100g, grams: number): Macros {
  if (!Number.isFinite(grams) || grams < 0) throw new RangeError(`Grams must be zero or more, got ${grams}`);
  const share = grams / 100;
  const out: Macros = {
    kcal: Math.round((per100g.kcal ?? 0) * share),
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
  };
  for (const key of MACRO_KEYS) out[key] = roundTo((per100g[key] ?? 0) * share, 1);
  return out;
}

export function sumMacros(items: Macros[]): Macros {
  const total: Macros = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 };
  for (const item of items) {
    total.kcal += item.kcal;
    for (const key of MACRO_KEYS) total[key] = roundTo(total[key] + item[key], 1);
  }
  return total;
}

export function recipeTotals(items: FoodAmount[], servings = 1): {
  totalGrams: number;
  total: Macros;
  perServing: Macros;
} {
  if (!Number.isInteger(servings) || servings < 1) throw new RangeError(`Servings must be a positive integer: ${servings}`);
  const parts = items.map((item) => scaleFood(item.per100g, item.grams));
  const totalGrams = roundTo(items.reduce((sum, item) => sum + item.grams, 0), 1);
  const total = sumMacros(parts);
  return {
    totalGrams,
    total,
    perServing: {
      kcal: Math.round(total.kcal / servings),
      proteinG: roundTo(total.proteinG / servings, 1),
      carbsG: roundTo(total.carbsG / servings, 1),
      fatG: roundTo(total.fatG / servings, 1),
      fiberG: roundTo(total.fiberG / servings, 1),
    },
  };
}

export type NrvBand = 'low' | 'under' | 'met' | 'over';

export function nrvPercent(amount: number, nrv: number): number {
  if (!Number.isFinite(nrv) || nrv <= 0) throw new RangeError(`NRV must be positive, got ${nrv}`);
  return Math.round((amount / nrv) * 100 + 1e-9);
}

// Above 200% of the reference intake is usually fortified food or a supplement, not a win.
export function nrvBand(percent: number): NrvBand {
  if (percent < 60) return 'low';
  if (percent < 90) return 'under';
  if (percent <= 200) return 'met';
  return 'over';
}
