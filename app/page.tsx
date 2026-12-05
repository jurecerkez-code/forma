import { targetsForDay, type BodyProfile } from '@/src/domain/regimes';
import { Pregled } from '@/lib/Pregled';

// Stand-in profile until auth and onboarding exist. Numbers come from the real engine.
const demo: BodyProfile = {
  sex: 'male',
  age: 28,
  heightCm: 180,
  weightKg: 80,
  activity: 'moderate',
};

const TRAINING_DAYS = 4;

const week: { day: string; training: boolean }[] = [
  { day: 'pon', training: true },
  { day: 'uto', training: false },
  { day: 'sri', training: true },
  { day: 'čet', training: false },
  { day: 'pet', training: true },
  { day: 'sub', training: false },
  { day: 'ned', training: true },
];

export default function Danas() {
  const training = targetsForDay(demo, 'cut', TRAINING_DAYS, 'training');
  const rest = targetsForDay(demo, 'cut', TRAINING_DAYS, 'rest');

  const days = week.map((d) => ({
    ...d,
    kcal: d.training ? training.kcal : rest.kcal,
  }));
  const average = Math.round(days.reduce((sum, d) => sum + d.kcal, 0) / days.length);
  const peak = Math.max(...days.map((d) => d.kcal));

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col px-6 py-10 sm:px-8 sm:py-14">
      <header className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <a href="/" className="text-xl font-semibold tracking-tight">
          Forma
        </a>
        <nav className="flex items-baseline gap-4 text-sm">
          <a href="/treniraj" className="text-muted underline">
            Trening
          </a>
          <a href="/kalendar" className="text-muted underline">
            Kalendar
          </a>
          <a href="/checkin" className="text-muted underline">
            Check-in
          </a>
          <a href="/hrana" className="text-muted underline">
            Hrana
          </a>
        </nav>
      </header>

      <Pregled />

      <section className="mt-12">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h1 className="text-3xl font-semibold tracking-tight">Danas, trening</h1>
          <span className="text-sm text-muted">cut, {TRAINING_DAYS} treninga tjedno</span>
        </div>

        <div className="mt-8 border-t border-line pt-7">
          <div className="flex items-baseline gap-3">
            <span data-testid="kcal-target" className="text-7xl font-semibold tracking-tighter">
              {training.kcal}
            </span>
            <span className="text-lg text-muted">kcal</span>
          </div>
          <p className="mt-2 text-sm text-muted">Cilj za dan treninga.</p>
        </div>

        <dl className="mt-8 grid grid-cols-3 gap-px border-t border-line pt-5">
          {[
            { label: 'Proteini', value: training.proteinG },
            { label: 'Ugljikohidrati', value: training.carbsG },
            { label: 'Masti', value: training.fatG },
          ].map((row) => (
            <div key={row.label}>
              <dt className="text-sm text-muted">{row.label}</dt>
              <dd className="mt-1 text-2xl font-semibold">
                {row.value}
                <span className="ml-1 text-sm font-normal text-muted">g</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-12">
        <h2 className="text-sm text-muted">Tjedan</h2>
        <div data-testid="week" className="mt-4 flex items-end gap-2 border-b border-line pb-4">
          {days.map((d) => (
            <div key={d.day} className="flex-1 text-center">
              <div className="mb-2 text-xs text-muted">{d.kcal}</div>
              <div
                className={
                  d.training
                    ? 'mx-auto w-full rounded-t-sm bg-ink'
                    : 'mx-auto w-full rounded-t-sm border border-line bg-card'
                }
                style={{ height: Math.round((d.kcal / peak) * 96) }}
              />
              <div className="mt-2 text-xs text-muted">{d.day}</div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted">
          Tjedan: <span className="text-ink">{average} kcal</span> prosječno. Dan treninga nosi više, dan odmora vraća
          razliku.
        </p>
      </section>

      <footer className="mt-auto pt-12 text-xs text-muted">
        Trening, hrana i mjere se spremaju na ovom uređaju. Prijava čuva isti log na računu, na svim uređajima.
      </footer>
    </main>
  );
}
