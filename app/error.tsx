'use client';

export default function Greska({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Nešto je puklo</h1>
      <p className="mt-3 text-base text-muted">
        Podaci ti nisu izgubljeni. Osvježi stranicu ili se vrati na Danas i nastavi gdje si stao.
      </p>
      <div className="mt-6 flex items-baseline gap-4">
        <button
          onClick={reset}
          className="rounded-sm bg-ink px-5 py-3 text-base font-medium text-paper"
        >
          Pokušaj ponovno
        </button>
        <a href="/" className="text-sm text-muted underline">
          Danas
        </a>
      </div>
    </main>
  );
}
