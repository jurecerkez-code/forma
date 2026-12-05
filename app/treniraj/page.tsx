import { PROGRAMS } from '@/src/domain/programs';
import { mediaFor } from '@/lib/exercises';
import { Sesija, type Dan } from './Sesija';

export const metadata = { title: 'Trening · Forma' };

export default function Treniraj() {
  const program = PROGRAMS.ppl;

  const dani: Dan[] = program.days.map((d) => ({
    key: d.key,
    name: d.name,
    focus: d.focus,
    exercises: d.exercises.map((e) => ({
      name: e.name,
      muscle: e.muscle,
      sets: e.sets,
      repsMin: e.repsMin,
      repsMax: e.repsMax,
      rirTarget: e.rirTarget,
      incrementKg: e.incrementKg,
      media: mediaFor(e.name),
    })),
  }));

  return <Sesija program={program.name} dani={dani} />;
}
