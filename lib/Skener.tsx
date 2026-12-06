'use client';

import { useEffect, useRef, useState } from 'react';
import { valjanBarkod } from '@/src/domain/off';

type Detektor = { detect(izvor: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type IzvorniDetektor = {
  new (o: { formats: string[] }): Detektor;
  getSupportedFormats(): Promise<string[]>;
};

const FORMATI = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
// Kamera nema prvi kadar; prazan poster da iPhone ne pokaze ikonu playera dok se pali.
const PRAZAN_KADAR = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

// Android Chrome ima BarcodeDetector u pregledniku. Safari na iPhoneu nema, pa
// tamo kod cita zxing (WebAssembly) koji se ucitava tek kad zatreba, s ove domene.
async function napraviDetektor(): Promise<Detektor> {
  const Izvorni = (globalThis as { BarcodeDetector?: IzvorniDetektor }).BarcodeDetector;
  if (Izvorni) {
    try {
      const podrzani = await Izvorni.getSupportedFormats();
      const formati = FORMATI.filter((f) => podrzani.includes(f));
      if (formati.length) return new Izvorni({ formats: formati });
    } catch {
      // Neki preglednici imaju klasu, a ne i citac; ide zxing.
    }
  }
  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill');
  prepareZXingModule({
    overrides: {
      locateFile: (put: string, prefiks: string) => (put.endsWith('.wasm') ? '/zxing/zxing_reader.wasm' : prefiks + put),
    },
  });
  return new BarcodeDetector({ formats: FORMATI as never[] });
}

function porukaGreske(e: unknown): string {
  const ime = (e as { name?: string })?.name;
  if (ime === 'NotAllowedError' || ime === 'SecurityError') {
    return 'Kamera nije dopuštena. Dopusti kameru za ovu stranicu u postavkama preglednika i pokušaj ponovno.';
  }
  if (ime === 'NotFoundError' || ime === 'OverconstrainedError') return 'Ovaj uređaj nema kameru koju preglednik može koristiti.';
  if (ime === 'NotReadableError') return 'Kameru trenutno koristi druga aplikacija. Zatvori je i pokušaj ponovno.';
  return 'Kamera se nije upalila. Pokušaj ponovno ili upiši broj ispod barkoda.';
}

/**
 * Skener barkoda kamerom. Pali straznju kameru, cita EAN i UPC kodove i
 * javlja prvi valjani. Rucni unos je tu samo kad kamera ne radi.
 */
export function Skener({ onKod, onZatvori }: { onKod: (kod: string) => void; onZatvori: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [stanje, setStanje] = useState<'pali' | 'trazi' | 'greska'>('pali');
  const [greska, setGreska] = useState('');
  const [rucno, setRucno] = useState(false);
  const [broj, setBroj] = useState('');
  const zatvori = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    zatvori.current?.focus();
    let ziv = true;
    let tok: MediaStream | null = null;
    let sat: ReturnType<typeof setTimeout> | undefined;
    let prosli = '';

    const stani = () => {
      ziv = false;
      if (sat) clearTimeout(sat);
      tok?.getTracks().forEach((t) => t.stop());
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setGreska(window.isSecureContext ? 'Preglednik ne daje pristup kameri.' : 'Kamera radi samo preko sigurne veze (https).');
        setStanje('greska');
        return;
      }
      try {
        const [t, detektor] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          }),
          napraviDetektor(),
        ]);
        tok = t;
        if (!ziv || !video.current) {
          stani();
          return;
        }
        video.current.srcObject = t;
        await video.current.play().catch(() => undefined);
        setStanje('trazi');

        const citaj = async () => {
          if (!ziv) return;
          const v = video.current;
          if (v && v.readyState >= 2) {
            try {
              const nadeno = await detektor.detect(v);
              const kod = nadeno.map((b) => b.rawValue.replace(/\D/g, '')).find((k) => /^\d{8,14}$/.test(k));
              // Kontrolna znamenka ili isti kod dvaput zaredom: krivo procitan kod ne prolazi.
              if (kod && (valjanBarkod(kod) || kod === prosli)) {
                navigator.vibrate?.(60);
                stani();
                onKod(kod);
                return;
              }
              prosli = kod ?? '';
            } catch {
              // Pojedini kadar se ne da procitati; ide sljedeci.
            }
          }
          sat = setTimeout(citaj, 120);
        };
        void citaj();
      } catch (e) {
        if (!ziv) return;
        setGreska(porukaGreske(e));
        setStanje('greska');
      }
    })();

    return stani;
    // onKod se namjerno ne prati: skener se pali jednom po otvaranju.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const kod = broj.replace(/\D/g, '');

  return (
    <div className="mt-3 rounded-sm border border-edge p-3" role="group" aria-label="Skener barkoda">
      <div className="relative overflow-hidden rounded-sm bg-black" style={{ aspectRatio: '4 / 3' }}>
        <video ref={video} playsInline muted poster={PRAZAN_KADAR} aria-hidden="true" className="h-full w-full object-cover" />
        {stanje === 'trazi' ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-[12%] top-1/2 h-1/3 -translate-y-1/2 rounded-sm border-2 border-white/80" />
        ) : null}
      </div>

      <p role="status" className="mt-2 text-sm">
        {stanje === 'pali'
          ? 'Palim kameru.'
          : stanje === 'trazi'
            ? 'Usmjeri kameru na barkod, 10 do 20 cm od pakiranja. Prepoznaje se sam.'
            : greska}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button ref={zatvori} type="button" onClick={onZatvori} className="gumb-sporedni">
          Zatvori kameru
        </button>
        <button type="button" onClick={() => setRucno(!rucno)} aria-expanded={rucno} className="veza text-sm text-muted">
          Ne čita? Upiši broj
        </button>
      </div>

      {rucno ? (
        <form
          className="mt-3 flex items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (/^\d{6,14}$/.test(kod)) onKod(kod);
          }}
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="skener-broj" className="oznaka">
              Broj ispod barkoda
            </label>
            <input
              id="skener-broj"
              value={broj}
              onChange={(e) => setBroj(e.target.value)}
              inputMode="numeric"
              autoComplete="off"
              className="polje mt-1"
            />
          </div>
          <button type="submit" disabled={!/^\d{6,14}$/.test(kod)} className="gumb-sporedni">
            Traži
          </button>
        </form>
      ) : null}
    </div>
  );
}
