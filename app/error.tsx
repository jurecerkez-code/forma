'use client';

export default function Greska({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="stranica max-w-md justify-center">
      <h1 className="naslov">Ova stranica se nije učitala</h1>
      <p className="mt-3 text-base text-muted">
        Podaci ti nisu izgubljeni. Osvježi stranicu ili se vrati na Danas i nastavi gdje si stao.
      </p>
      <div className="mt-6 flex items-baseline gap-4">
        <button
          onClick={reset}
          type="button"
          className="gumb-glavni"
        >
          Pokušaj ponovno
        </button>
        <a href="/" className="veza text-sm text-muted">
          Idi na Danas
        </a>
      </div>
    </main>
  );
}
