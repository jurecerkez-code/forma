export type NutrientUnit = 'kcal' | 'g' | 'mg' | 'ug';
export type NutrientCategory = 'energy' | 'macro' | 'vitamin' | 'mineral';

export type Nutrient = {
  code: string;
  label: string;
  unit: NutrientUnit;
  category: NutrientCategory;
  reference: number | null;
  referenceKind: 'nrv' | 'ri' | null;
  usdaNumber: number | null;
};

// Reference values from Regulation (EU) No 1169/2011, Annex XIII: NRV for vitamins and
// minerals in Part A, RI for energy and macronutrients in Part B. Fibre has no EU RI.
export const NUTRIENTS: Nutrient[] = [
  { code: 'kcal', label: 'Energija', unit: 'kcal', category: 'energy', reference: 2000, referenceKind: 'ri', usdaNumber: 1008 },
  { code: 'protein_g', label: 'Proteini', unit: 'g', category: 'macro', reference: 50, referenceKind: 'ri', usdaNumber: 1003 },
  { code: 'carbs_g', label: 'Ugljikohidrati', unit: 'g', category: 'macro', reference: 260, referenceKind: 'ri', usdaNumber: 1005 },
  { code: 'fat_g', label: 'Masti', unit: 'g', category: 'macro', reference: 70, referenceKind: 'ri', usdaNumber: 1004 },
  { code: 'satfat_g', label: 'Zasićene masti', unit: 'g', category: 'macro', reference: 20, referenceKind: 'ri', usdaNumber: 1258 },
  { code: 'sugar_g', label: 'Šećeri', unit: 'g', category: 'macro', reference: 90, referenceKind: 'ri', usdaNumber: 2000 },
  { code: 'fiber_g', label: 'Vlakna', unit: 'g', category: 'macro', reference: null, referenceKind: null, usdaNumber: 1079 },
  { code: 'salt_g', label: 'Sol', unit: 'g', category: 'macro', reference: 6, referenceKind: 'ri', usdaNumber: null },

  { code: 'vitamin_a_ug', label: 'Vitamin A', unit: 'ug', category: 'vitamin', reference: 800, referenceKind: 'nrv', usdaNumber: 1106 },
  { code: 'vitamin_d_ug', label: 'Vitamin D', unit: 'ug', category: 'vitamin', reference: 5, referenceKind: 'nrv', usdaNumber: 1114 },
  { code: 'vitamin_e_mg', label: 'Vitamin E', unit: 'mg', category: 'vitamin', reference: 12, referenceKind: 'nrv', usdaNumber: 1109 },
  { code: 'vitamin_k_ug', label: 'Vitamin K', unit: 'ug', category: 'vitamin', reference: 75, referenceKind: 'nrv', usdaNumber: 1185 },
  { code: 'vitamin_c_mg', label: 'Vitamin C', unit: 'mg', category: 'vitamin', reference: 80, referenceKind: 'nrv', usdaNumber: 1162 },
  { code: 'thiamin_mg', label: 'Vitamin B1 (tiamin)', unit: 'mg', category: 'vitamin', reference: 1.1, referenceKind: 'nrv', usdaNumber: 1165 },
  { code: 'riboflavin_mg', label: 'Vitamin B2 (riboflavin)', unit: 'mg', category: 'vitamin', reference: 1.4, referenceKind: 'nrv', usdaNumber: 1166 },
  { code: 'niacin_mg', label: 'Niacin (B3)', unit: 'mg', category: 'vitamin', reference: 16, referenceKind: 'nrv', usdaNumber: 1167 },
  { code: 'vitamin_b6_mg', label: 'Vitamin B6', unit: 'mg', category: 'vitamin', reference: 1.4, referenceKind: 'nrv', usdaNumber: 1175 },
  { code: 'folate_ug', label: 'Folat (B9)', unit: 'ug', category: 'vitamin', reference: 200, referenceKind: 'nrv', usdaNumber: 1177 },
  { code: 'vitamin_b12_ug', label: 'Vitamin B12', unit: 'ug', category: 'vitamin', reference: 2.5, referenceKind: 'nrv', usdaNumber: 1178 },
  { code: 'biotin_ug', label: 'Biotin (B7)', unit: 'ug', category: 'vitamin', reference: 50, referenceKind: 'nrv', usdaNumber: 1176 },
  { code: 'pantothenic_mg', label: 'Pantotenska kiselina (B5)', unit: 'mg', category: 'vitamin', reference: 6, referenceKind: 'nrv', usdaNumber: 1170 },

  { code: 'potassium_mg', label: 'Kalij', unit: 'mg', category: 'mineral', reference: 2000, referenceKind: 'nrv', usdaNumber: 1092 },
  { code: 'chloride_mg', label: 'Klorid', unit: 'mg', category: 'mineral', reference: 800, referenceKind: 'nrv', usdaNumber: 1088 },
  { code: 'calcium_mg', label: 'Kalcij', unit: 'mg', category: 'mineral', reference: 800, referenceKind: 'nrv', usdaNumber: 1087 },
  { code: 'phosphorus_mg', label: 'Fosfor', unit: 'mg', category: 'mineral', reference: 700, referenceKind: 'nrv', usdaNumber: 1091 },
  { code: 'magnesium_mg', label: 'Magnezij', unit: 'mg', category: 'mineral', reference: 375, referenceKind: 'nrv', usdaNumber: 1090 },
  { code: 'iron_mg', label: 'Željezo', unit: 'mg', category: 'mineral', reference: 14, referenceKind: 'nrv', usdaNumber: 1089 },
  { code: 'zinc_mg', label: 'Cink', unit: 'mg', category: 'mineral', reference: 10, referenceKind: 'nrv', usdaNumber: 1095 },
  { code: 'copper_mg', label: 'Bakar', unit: 'mg', category: 'mineral', reference: 1, referenceKind: 'nrv', usdaNumber: 1098 },
  { code: 'manganese_mg', label: 'Mangan', unit: 'mg', category: 'mineral', reference: 2, referenceKind: 'nrv', usdaNumber: 1101 },
  { code: 'fluoride_mg', label: 'Fluorid', unit: 'mg', category: 'mineral', reference: 3.5, referenceKind: 'nrv', usdaNumber: null },
  { code: 'selenium_ug', label: 'Selen', unit: 'ug', category: 'mineral', reference: 55, referenceKind: 'nrv', usdaNumber: 1103 },
  { code: 'chromium_ug', label: 'Krom', unit: 'ug', category: 'mineral', reference: 40, referenceKind: 'nrv', usdaNumber: 1096 },
  { code: 'molybdenum_ug', label: 'Molibden', unit: 'ug', category: 'mineral', reference: 50, referenceKind: 'nrv', usdaNumber: 1102 },
  { code: 'iodine_ug', label: 'Jod', unit: 'ug', category: 'mineral', reference: 150, referenceKind: 'nrv', usdaNumber: 1100 },
  { code: 'sodium_mg', label: 'Natrij', unit: 'mg', category: 'mineral', reference: 2400, referenceKind: 'nrv', usdaNumber: 1093 },
];

export const NUTRIENT_BY_CODE: Record<string, Nutrient> = Object.fromEntries(
  NUTRIENTS.map((n) => [n.code, n]),
);

export function referenceFor(code: string): number | null {
  return NUTRIENT_BY_CODE[code]?.reference ?? null;
}

export function saltFromSodium(sodiumMg: number): number {
  return Math.round(((sodiumMg * 2.5) / 1000) * 100) / 100;
}

/** Engleski nazivi nutrijenata po kodu, za prikaz na engleskom. */
export const NUTRIJENT_EN: Record<string, string> = {
  kcal: 'Energy',
  protein_g: 'Protein',
  carbs_g: 'Carbohydrates',
  fat_g: 'Fat',
  satfat_g: 'Saturated fat',
  sugar_g: 'Sugars',
  fiber_g: 'Fibre',
  salt_g: 'Salt',
  vitamin_a_ug: 'Vitamin A',
  vitamin_d_ug: 'Vitamin D',
  vitamin_e_mg: 'Vitamin E',
  vitamin_k_ug: 'Vitamin K',
  vitamin_c_mg: 'Vitamin C',
  thiamin_mg: 'Vitamin B1 (thiamin)',
  riboflavin_mg: 'Vitamin B2 (riboflavin)',
  niacin_mg: 'Niacin (B3)',
  vitamin_b6_mg: 'Vitamin B6',
  folate_ug: 'Folate (B9)',
  vitamin_b12_ug: 'Vitamin B12',
  biotin_ug: 'Biotin (B7)',
  pantothenic_mg: 'Pantothenic acid (B5)',
  potassium_mg: 'Potassium',
  chloride_mg: 'Chloride',
  calcium_mg: 'Calcium',
  phosphorus_mg: 'Phosphorus',
  magnesium_mg: 'Magnesium',
  iron_mg: 'Iron',
  zinc_mg: 'Zinc',
  copper_mg: 'Copper',
  manganese_mg: 'Manganese',
  fluoride_mg: 'Fluoride',
  selenium_ug: 'Selenium',
  chromium_ug: 'Chromium',
  molybdenum_ug: 'Molybdenum',
  iodine_ug: 'Iodine',
  sodium_mg: 'Sodium',
};
