export type Muscle =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'abs';

export type SplitId = 'ppl' | 'upper_lower' | 'full_body' | 'bro_split' | 'arnold' | 'mentzer_hd' | 'doma' | 'jurin' | 'custom';

export type ExercisePlan = {
  name: string;
  muscle: Muscle;
  sets: number;
  repsMin: number;
  repsMax: number;
  rirTarget: number;
  incrementKg: number;
};

export type ProgramDay = {
  key: string;
  name: string;
  focus: Muscle[];
  exercises: ExercisePlan[];
};

export type Program = {
  id: SplitId;
  name: string;
  summary: string;
  daysPerWeek: number;
  rotation: string[];
  days: ProgramDay[];
};

const ex = (
  name: string,
  muscle: Muscle,
  sets: number,
  repsMin: number,
  repsMax: number,
  rirTarget = 2,
  incrementKg = 2.5,
): ExercisePlan => ({ name, muscle, sets, repsMin, repsMax, rirTarget, incrementKg });

const push = [
  ex('Bench Press', 'chest', 3, 6, 8),
  ex('Incline Dumbbell Press', 'chest', 3, 8, 10, 2, 2),
  ex('Overhead Press', 'shoulders', 3, 6, 8),
  ex('Lateral Raise', 'shoulders', 3, 12, 15, 1, 1),
  ex('Triceps Pushdown', 'triceps', 3, 10, 12, 1, 2.5),
];

const pull = [
  ex('Barbell Row', 'back', 3, 6, 8),
  ex('Lat Pulldown', 'back', 3, 8, 10),
  ex('Face Pull', 'shoulders', 3, 12, 15, 1, 2.5),
  ex('Barbell Curl', 'biceps', 3, 8, 12, 1, 2.5),
  ex('Hammer Curl', 'biceps', 2, 10, 12, 2, 2),
];

const legs = [
  ex('Back Squat', 'quads', 3, 5, 8),
  ex('Romanian Deadlift', 'hamstrings', 3, 8, 10),
  ex('Leg Press', 'quads', 3, 10, 12, 2, 5),
  ex('Standing Calf Raise', 'calves', 4, 10, 15, 1, 5),
  ex('Hanging Leg Raise', 'abs', 3, 8, 12, 1, 0),
];

const pushB = [
  ex('Incline Barbell Press', 'chest', 3, 6, 8),
  ex('Cable Fly', 'chest', 3, 12, 15, 1, 2.5),
  ex('Dumbbell Shoulder Press', 'shoulders', 3, 8, 10, 2, 2),
  ex('Cable Lateral Raise', 'shoulders', 3, 12, 15, 1, 2.5),
  ex('Overhead Triceps Extension', 'triceps', 3, 10, 12, 1, 2.5),
];

const pullB = [
  ex('Deadlift', 'back', 3, 3, 5),
  ex('Chest Supported Row', 'back', 3, 8, 10),
  ex('Straight Arm Pulldown', 'back', 3, 12, 15, 1, 2.5),
  ex('Incline Dumbbell Curl', 'biceps', 3, 10, 12, 1, 2),
  ex('Reverse Curl', 'biceps', 2, 12, 15, 2, 2.5),
];

const legsB = [
  ex('Front Squat', 'quads', 3, 6, 8),
  ex('Hip Thrust', 'glutes', 3, 8, 10, 2, 5),
  ex('Leg Curl', 'hamstrings', 3, 10, 12, 1, 2.5),
  ex('Seated Calf Raise', 'calves', 4, 12, 15, 1, 5),
  ex('Cable Crunch', 'abs', 3, 12, 15, 1, 5),
];

const upperA = [push[0], push[2], pull[0], pull[1], push[4], pull[3]];
const upperB = [pushB[0], push[2], pullB[1], pull[1], push[4], pullB[3]];
const lowerA = [legs[0], legs[1], legs[2], legs[3], legs[4]];
const lowerB = [legsB[0], legs[1], legsB[2], legsB[3], legsB[4]];

export const PROGRAMS: Record<SplitId, Program> = {
  ppl: {
    id: 'ppl',
    name: 'Push / Pull / Legs',
    summary: 'Šest dana u rotaciji, svaka mišićna skupina dva puta tjedno ako treniraš 6 dana, jednom ako treniraš 3.',
    daysPerWeek: 6,
    rotation: ['push', 'pull', 'legs', 'push_b', 'pull_b', 'legs_b'],
    days: [
      { key: 'push', name: 'Push A', focus: ['chest', 'shoulders', 'triceps'], exercises: push },
      { key: 'pull', name: 'Pull A', focus: ['back', 'biceps'], exercises: pull },
      { key: 'legs', name: 'Legs A', focus: ['quads', 'hamstrings', 'calves', 'abs'], exercises: legs },
      { key: 'push_b', name: 'Push B', focus: ['chest', 'shoulders', 'triceps'], exercises: pushB },
      { key: 'pull_b', name: 'Pull B', focus: ['back', 'biceps'], exercises: pullB },
      { key: 'legs_b', name: 'Legs B', focus: ['quads', 'glutes', 'hamstrings', 'calves', 'abs'], exercises: legsB },
    ],
  },
  upper_lower: {
    id: 'upper_lower',
    name: 'Upper / Lower',
    summary: 'Četiri dana, dvije gornje i dvije donje sesije. Najbolji odnos uloženog vremena i rezultata za većinu ljudi.',
    daysPerWeek: 4,
    rotation: ['upper_a', 'lower_a', 'upper_b', 'lower_b'],
    days: [
      { key: 'upper_a', name: 'Upper A', focus: ['chest', 'back', 'shoulders', 'biceps', 'triceps'], exercises: upperA },
      { key: 'lower_a', name: 'Lower A', focus: ['quads', 'hamstrings', 'calves', 'abs'], exercises: lowerA },
      { key: 'upper_b', name: 'Upper B', focus: ['chest', 'back', 'shoulders', 'biceps', 'triceps'], exercises: upperB },
      { key: 'lower_b', name: 'Lower B', focus: ['quads', 'glutes', 'hamstrings', 'calves', 'abs'], exercises: lowerB },
    ],
  },
  full_body: {
    id: 'full_body',
    name: 'Full Body',
    summary: 'Tri dana, cijelo tijelo svaki put. Za početak i za ljude s malo vremena.',
    daysPerWeek: 3,
    rotation: ['fb_a', 'fb_b', 'fb_c'],
    days: [
      {
        key: 'fb_a',
        name: 'Full Body A',
        focus: ['quads', 'chest', 'back', 'abs'],
        exercises: [legs[0], push[0], pull[0], push[2], legs[4]],
      },
      {
        key: 'fb_b',
        name: 'Full Body B',
        focus: ['hamstrings', 'back', 'shoulders', 'biceps'],
        exercises: [legs[1], pull[1], pushB[0], pullB[3], legs[3]],
      },
      {
        key: 'fb_c',
        name: 'Full Body C',
        focus: ['glutes', 'chest', 'back', 'triceps'],
        exercises: [legsB[1], pushB[1], pullB[1], push[4], legsB[4]],
      },
    ],
  },
  bro_split: {
    id: 'bro_split',
    name: 'Bro Split',
    summary: 'Pet dana, jedna skupina po danu. Klasična teretana, puno serija za jednu mišićnu skupinu, svaka skupina jednom tjedno.',
    daysPerWeek: 5,
    rotation: ['chest_day', 'back_day', 'shoulder_day', 'arm_day', 'leg_day'],
    days: [
      {
        key: 'chest_day',
        name: 'Chest',
        focus: ['chest'],
        exercises: [push[0], push[1], pushB[1], ex('Machine Chest Press', 'chest', 3, 10, 12, 1, 5)],
      },
      {
        key: 'back_day',
        name: 'Back',
        focus: ['back'],
        exercises: [pull[0], pull[1], pullB[1], pullB[2], ex('Barbell Shrug', 'back', 3, 12, 15, 1, 5)],
      },
      {
        key: 'shoulder_day',
        name: 'Shoulders',
        focus: ['shoulders'],
        exercises: [push[2], pushB[2], push[3], pushB[3], pull[2]],
      },
      {
        key: 'arm_day',
        name: 'Arms',
        focus: ['biceps', 'triceps'],
        exercises: [pull[3], pullB[3], pullB[4], push[4], pushB[4]],
      },
      {
        key: 'leg_day',
        name: 'Legs',
        focus: ['quads', 'hamstrings', 'calves'],
        exercises: [legs[0], legs[1], legs[2], legsB[2], legs[3]],
      },
    ],
  },
  arnold: {
    id: 'arnold',
    name: 'Arnold Split',
    summary: 'Šest dana, prsa i leđa zajedno, ramena i ruke zajedno, noge. Arnoldov zlatni raspored, velik volumen.',
    daysPerWeek: 6,
    rotation: ['chest_back_a', 'shoulders_arms_a', 'legs_a', 'chest_back_b', 'shoulders_arms_b', 'legs_b'],
    days: [
      {
        key: 'chest_back_a',
        name: 'Chest and Back A',
        focus: ['chest', 'back'],
        exercises: [push[0], pull[0], push[1], pull[1], pushB[1], pullB[2]],
      },
      {
        key: 'shoulders_arms_a',
        name: 'Shoulders and Arms A',
        focus: ['shoulders', 'biceps', 'triceps'],
        exercises: [push[2], push[3], pull[3], push[4], pullB[4]],
      },
      { key: 'legs_a', name: 'Legs A', focus: ['quads', 'hamstrings', 'calves'], exercises: [legs[0], legs[1], legs[2], legs[3]] },
      {
        key: 'chest_back_b',
        name: 'Chest and Back B',
        focus: ['chest', 'back'],
        exercises: [pushB[0], pullB[0], pushB[1], pullB[1], push[2], pull[3]],
      },
      {
        key: 'shoulders_arms_b',
        name: 'Shoulders and Arms B',
        focus: ['shoulders', 'biceps', 'triceps'],
        exercises: [pushB[2], pushB[3], pullB[3], pushB[4], pull[4]],
      },
      { key: 'legs_b', name: 'Legs B', focus: ['quads', 'glutes', 'hamstrings', 'calves'], exercises: [legsB[0], legsB[1], legsB[2], legs[3]] },
    ],
  },
  mentzer_hd: {
    id: 'mentzer_hd',
    name: 'Mike Mentzer Heavy Duty',
    summary: 'Malo serija, sve do otkaza, dug odmor. Jedna radna serija po vježbi, dva do tri kruga tjedno, svaka skupina svakih 4 do 7 dana.',
    daysPerWeek: 3,
    rotation: ['hd_chest_back', 'hd_legs', 'hd_shoulders_arms'],
    days: [
      {
        key: 'hd_chest_back',
        name: 'Chest and Back',
        focus: ['chest', 'back'],
        exercises: [
          ex('Incline Bench Press', 'chest', 1, 6, 10, 0, 2.5),
          ex('Dumbbell Fly', 'chest', 1, 8, 12, 0, 2),
          ex('Close Grip Pulldown', 'back', 1, 6, 10, 0, 2.5),
          ex('Barbell Row', 'back', 1, 6, 10, 0, 2.5),
        ],
      },
      {
        key: 'hd_legs',
        name: 'Legs',
        focus: ['quads', 'hamstrings', 'calves'],
        exercises: [
          ex('Leg Press', 'quads', 1, 8, 12, 0, 5),
          ex('Leg Extension', 'quads', 1, 10, 15, 0, 5),
          ex('Leg Curl', 'hamstrings', 1, 8, 12, 0, 2.5),
          ex('Calf Raise', 'calves', 1, 12, 20, 0, 5),
        ],
      },
      {
        key: 'hd_shoulders_arms',
        name: 'Shoulders and Arms',
        focus: ['shoulders', 'biceps', 'triceps'],
        exercises: [
          ex('Lateral Raise', 'shoulders', 1, 10, 15, 0, 1),
          ex('Overhead Press', 'shoulders', 1, 6, 10, 0, 2.5),
          ex('Barbell Curl', 'biceps', 1, 6, 10, 0, 2.5),
          ex('Triceps Pushdown', 'triceps', 1, 8, 12, 0, 2.5),
        ],
      },
    ],
  },
  doma: {
    id: 'doma',
    name: 'Doma bez opreme',
    summary:
      'Jedan trening za cijelo tijelo, treba samo pod i stolica. Dva do tri puta tjedno, s danom odmora između. Kad gornju granicu ponavljanja odradiš u svim serijama, idi teže: sporije spuštanje, pauza dolje ili teža varijanta.',
    daysPerWeek: 3,
    rotation: ['doma_cijelo'],
    days: [
      {
        key: 'doma_cijelo',
        name: 'Cijelo tijelo',
        focus: ['chest', 'quads', 'glutes', 'triceps', 'back', 'abs'],
        exercises: [
          ex('Push-Up', 'chest', 3, 8, 15, 2, 0),
          ex('Bodyweight Squat', 'quads', 3, 12, 20, 2, 0),
          ex('Chair Dip', 'triceps', 3, 8, 15, 2, 0),
          ex('Glute Bridge', 'glutes', 3, 12, 20, 2, 0),
          ex('Walking Lunge', 'quads', 2, 10, 16, 2, 0),
          ex('Superman', 'back', 3, 10, 15, 2, 0),
          ex('Dead Bug', 'abs', 3, 8, 12, 2, 0),
        ],
      },
    ],
  },
  jurin: {
    id: 'jurin',
    name: 'Jurin program',
    summary:
      'Četiri dana za rast: dva gornja, noge i ruke. Kad u svim serijama dođeš do gornje granice ponavljanja, digni kilažu za najmanji korak i kreni opet od donje.',
    daysPerWeek: 4,
    rotation: ['jurin_upper_1', 'jurin_lower', 'jurin_upper_2', 'jurin_ruke'],
    days: [
      {
        key: 'jurin_upper_1',
        name: 'Upper 1',
        focus: ['chest', 'back', 'shoulders'],
        exercises: [
          ex('Smith Machine Incline Press', 'chest', 4, 8, 12),
          ex('Lat Pulldown', 'back', 4, 8, 12, 1),
          ex('Machine Chest Press', 'chest', 3, 8, 12, 1),
          ex('Seated Cable Row', 'back', 3, 10, 12, 1),
          ex('Lateral Raise', 'shoulders', 4, 12, 15, 1, 1),
        ],
      },
      {
        key: 'jurin_lower',
        name: 'Lower',
        focus: ['quads', 'hamstrings', 'calves'],
        exercises: [
          ex('Leg Press', 'quads', 4, 8, 12, 2, 5),
          ex('Romanian Deadlift', 'hamstrings', 3, 8, 12),
          ex('Leg Extension', 'quads', 3, 10, 15, 1),
          ex('Leg Curl', 'hamstrings', 3, 10, 15, 1),
          ex('Standing Calf Raise', 'calves', 4, 12, 15, 1, 5),
        ],
      },
      {
        key: 'jurin_upper_2',
        name: 'Upper 2',
        focus: ['chest', 'back', 'shoulders'],
        exercises: [
          ex('Incline Dumbbell Press', 'chest', 3, 8, 12, 2, 2),
          ex('Close Grip Pulldown', 'back', 4, 8, 12, 1),
          ex('Machine Fly', 'chest', 3, 10, 15, 1),
          ex('Seated Cable Row', 'back', 3, 10, 12, 1),
          ex('Lateral Raise', 'shoulders', 3, 12, 15, 1, 1),
          ex('Face Pull', 'shoulders', 3, 12, 15, 1),
        ],
      },
      {
        key: 'jurin_ruke',
        name: 'Ruke',
        focus: ['biceps', 'triceps'],
        exercises: [
          ex('EZ Bar Curl', 'biceps', 3, 8, 12, 1),
          ex('Skull Crusher', 'triceps', 3, 8, 12),
          ex('Dumbbell Curl', 'biceps', 3, 10, 12, 1, 2),
          ex('Overhead Triceps Extension', 'triceps', 3, 10, 12, 1),
          ex('Cable Curl', 'biceps', 3, 12, 15, 1),
          ex('Triceps Pushdown', 'triceps', 3, 12, 15, 1),
          ex('Reverse Grip Triceps Pushdown', 'triceps', 3, 12, 15, 1),
        ],
      },
    ],
  },
  custom: {
    id: 'custom',
    name: 'Vlastiti',
    summary: 'Korisnik slaže dane i vježbe. Praćenje napora i progresije je isto kao u šablonima.',
    daysPerWeek: 3,
    rotation: [],
    days: [],
  },
};

export function programById(id: SplitId): Program {
  return PROGRAMS[id];
}

export function rotationForWeek(program: Program, trainingDays: number): ProgramDay[] {
  if (program.rotation.length === 0) return [];
  return Array.from({ length: trainingDays }, (_, i) => {
    const key = program.rotation[i % program.rotation.length];
    const day = program.days.find((d) => d.key === key);
    if (!day) throw new RangeError(`Rotation points at a missing day: ${key}`);
    return day;
  });
}

export function weeklyMuscleSets(program: Program, trainingDays: number): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const day of rotationForWeek(program, trainingDays)) {
    for (const exercise of day.exercises) {
      totals[exercise.muscle] = (totals[exercise.muscle] ?? 0) + exercise.sets;
    }
  }
  return totals;
}

// Landmarks are the commonly cited weekly working set ranges; the UI flags only what is outside them.
export const SET_LANDMARKS: Record<string, { min: number; productive: number; max: number }> = {
  chest: { min: 8, productive: 12, max: 22 },
  back: { min: 10, productive: 14, max: 25 },
  shoulders: { min: 8, productive: 12, max: 22 },
  biceps: { min: 4, productive: 8, max: 18 },
  triceps: { min: 4, productive: 8, max: 18 },
  quads: { min: 8, productive: 12, max: 22 },
  hamstrings: { min: 6, productive: 10, max: 20 },
  glutes: { min: 4, productive: 8, max: 16 },
  calves: { min: 6, productive: 10, max: 20 },
  abs: { min: 4, productive: 8, max: 16 },
};

export function volumeVerdict(muscle: string, sets: number): 'low' | 'ok' | 'high' {
  const landmark = SET_LANDMARKS[muscle];
  if (!landmark) return 'ok';
  if (sets < landmark.min) return 'low';
  if (sets > landmark.max) return 'high';
  return 'ok';
}

/** Hrvatski nazivi misicnih skupina za prikaz. Imena vjezbi ostaju engleska. */
export const MISICI: Record<Muscle, string> = {
  chest: 'prsa',
  back: 'leđa',
  shoulders: 'ramena',
  biceps: 'biceps',
  triceps: 'triceps',
  quads: 'prednja loža',
  hamstrings: 'stražnja loža',
  glutes: 'gluteusi',
  calves: 'listovi',
  abs: 'trbuh',
};

export const MISICI_EN: Record<Muscle, string> = {
  chest: 'chest',
  back: 'back',
  shoulders: 'shoulders',
  biceps: 'biceps',
  triceps: 'triceps',
  quads: 'quads',
  hamstrings: 'hamstrings',
  glutes: 'glutes',
  calves: 'calves',
  abs: 'abs',
};

/** Skupine koje postoje samo u bazi vjezbi, ne i u gotovim programima. */
const MISICI_BAZE: Record<string, [string, string]> = {
  forearms: ['podlaktice', 'forearms'],
  neck: ['vrat', 'neck'],
  adductors: ['unutarnje bedro', 'adductors'],
};

export const nazivMisica = (m: string, j: 'hr' | 'en' = 'hr') =>
  (j === 'en' ? MISICI_EN : MISICI)[m as Muscle] ?? MISICI_BAZE[m]?.[j === 'en' ? 1 : 0] ?? m;

/** Engleski nazivi i opisi programa; dani koji su vec na engleskom ostaju. */
export const PROGRAMI_EN: Record<SplitId, { name?: string; summary: string; days?: Record<string, string> }> = {
  ppl: { summary: 'Six days in rotation: each muscle group twice a week if you train 6 days, once if you train 3.' },
  upper_lower: { summary: 'Four days, two upper and two lower sessions. The best return on time for most people.' },
  full_body: { summary: 'Three days, the whole body every time. For starting out and for people with little time.' },
  bro_split: { summary: 'Five days, one group per day. Classic gym split, many sets for one muscle group, each group once a week.' },
  arnold: { summary: "Six days: chest and back together, shoulders and arms together, legs. Arnold's golden split, high volume." },
  mentzer_hd: {
    summary: 'Few sets, all to failure, long rest. One working set per exercise, two to three rounds a week, each group every 4 to 7 days.',
  },
  doma: {
    name: 'Home, no equipment',
    summary:
      'One full body workout that needs only a floor and a chair. Two to three times a week, with a rest day in between. When you hit the top of the rep range in every set, make it harder: slower lowering, a pause at the bottom or a harder variation.',
    days: { doma_cijelo: 'Full body' },
  },
  jurin: {
    name: "Jure's program",
    summary:
      'Four days for growth: two upper days, legs and arms. When every set reaches the top of the rep range, add the smallest step of weight and start again from the bottom.',
    days: { jurin_ruke: 'Arms' },
  },
  custom: { name: 'Custom', summary: 'You build the days and exercises. Effort and progression are tracked the same way as in the templates.' },
};
