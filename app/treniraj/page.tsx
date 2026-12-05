import { PROGRAMS } from '@/src/domain/programs';
import { mediaFor } from '@/lib/exercises';
import { Sesija, type Dan, type Program } from './Sesija';

export const metadata = { title: 'Trening · Forma' };

export default function Treniraj() {
  const programi: Program[] = Object.values(PROGRAMS).map((p) => ({
    id: p.id,
    name: p.name,
    summary: p.summary,
    daysPerWeek: p.daysPerWeek,
    days: p.days.map<Dan>((d) => ({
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
    })),
  }));

  return <Sesija programi={programi} />;
}
