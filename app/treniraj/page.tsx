import type { Metadata } from 'next';
import { PROGRAMI_EN, PROGRAMS } from '@/src/domain/programs';
import { prijevod } from '@/lib/i18n/server';
import { mediaFor } from '@/lib/exercises';
import { Sesija, type Dan, type Program } from './Sesija';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await prijevod()).t.trening.naslovStranice };
}

export default async function Treniraj() {
  const { j } = await prijevod();
  const en = (id: keyof typeof PROGRAMI_EN) => (j === 'en' ? PROGRAMI_EN[id] : null);
  const programi: Program[] = Object.values(PROGRAMS).map((p) => ({
    id: p.id,
    name: en(p.id)?.name ?? p.name,
    summary: en(p.id)?.summary ?? p.summary,
    daysPerWeek: p.daysPerWeek,
    days: p.days.map<Dan>((d) => ({
      key: d.key,
      name: en(p.id)?.days?.[d.key] ?? d.name,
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
