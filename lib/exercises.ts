import raw from '../data/exercises.json';

export type Media = { id: string; equipment: string; images: string[]; cues: string[] };
export type ExerciseMedia = { name: string; id: string; equipment: string; images: string[]; cues: string[] };

const byName = new Map((raw as ExerciseMedia[]).map((e) => [e.name, e]));

export function mediaFor(name: string): ExerciseMedia | null {
  return byName.get(name) ?? null;
}
