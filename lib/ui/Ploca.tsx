'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Ploča koja se digne odozdo, kao iOS sheet. Sadržaj ostaje u stablu i kad je
 * zatvorena, pa započet upis ne nestane. Fokus, Escape i povratak fokusa na gumb
 * vodi sam preglednik (<dialog>).
 */
export function Ploca({
  otvoreno,
  onZatvori,
  naslov,
  opis,
  zatvori,
  children,
}: {
  otvoreno: boolean;
  onZatvori: () => void;
  naslov: string;
  opis?: string;
  /** Natpis gumba za zatvaranje. */
  zatvori: string;
  children: ReactNode;
}) {
  const okvir = useRef<HTMLDialogElement>(null);
  const vrh = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const d = okvir.current;
    if (!d) return;
    if (otvoreno && !d.open) {
      d.showModal();
      // Fokus na naslov: citac ekrana kaze gdje je, a Zatvori ne dobije okvir na dodir.
      vrh.current?.focus();
    }
    if (!otvoreno && d.open) d.close();
  }, [otvoreno]);

  return (
    <dialog
      ref={okvir}
      aria-labelledby="ploca-naslov"
      className="ploca bez-ispisa"
      onCancel={(e) => {
        // Samo ploca, ne i odustajanje od izbora datoteke ili slicno unutra.
        if (e.target !== okvir.current) return;
        e.preventDefault();
        onZatvori();
      }}
      onClick={(e) => {
        // Dodir izvan ploce je dodir na sam <dialog>; sadrzaj ga cijelog prekriva.
        if (e.target === okvir.current) onZatvori();
      }}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line bg-card px-4 py-1.5">
          <div className="min-w-0">
            <h2 id="ploca-naslov" ref={vrh} tabIndex={-1} className="truncate outline-none text-[1.1875rem] font-bold">
              {naslov}
            </h2>
            {opis ? <p className="text-[0.8125rem] text-muted">{opis}</p> : null}
          </div>
          <button type="button" onClick={onZatvori} className="veza shrink-0 font-semibold">
            {zatvori}
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  );
}
