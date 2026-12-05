// Servisni radnik: app radi i bez mreže.
// Navigacije idu mrežom kad je ima, a iz cachea kad je nema. Static i slike
// vježbi su cache-first jer se ne mijenjaju.

const VERZIJA = 'forma-v1';

const JEZGRO = [
  '/',
  '/treniraj',
  '/hrana',
  '/kardio',
  '/kalendar',
  '/checkin',
  '/izvjestaj',
  '/nalog',
  '/manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(VERZIJA);
      await Promise.all(
        JEZGRO.map(async (putanja) => {
          try {
            const odgovor = await fetch(putanja, { cache: 'reload' });
            if (odgovor.ok) await cache.put(putanja, odgovor.clone());
          } catch {
            // Bez mreže pri instalaciji, stranica se cachea pri prvom posjetu.
          }
        }),
      );

      // Slike vježbi: bez ovoga offline stranica ima slomljene ikone jer se
      // prvi posjet dogodi prije nego radnik preuzme stranicu.
      try {
        const odgovor = await fetch('/vjezbe/popis.json', { cache: 'reload' });
        if (odgovor.ok) {
          const putanje = await odgovor.json();
          await cache.put('/vjezbe/popis.json', new Response(JSON.stringify(putanje)));
          await Promise.all(
            putanje.map(async (putanja) => {
              if (await cache.match(putanja)) return;
              try {
                const slika = await fetch(putanja, { cache: 'reload' });
                if (slika.ok) await cache.put(putanja, slika.clone());
              } catch {
                // Slika se dovuče pri sljedećem posjetu.
              }
            }),
          );
        }
      } catch {
        // Bez popisa se app i dalje koristi, samo slike traže mrežu.
      }

      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const kljucevi = await caches.keys();
      await Promise.all(kljucevi.filter((k) => k !== VERZIJA).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (e) => {
  const zahtjev = e.request;
  if (zahtjev.method !== 'GET') return;

  const url = new URL(zahtjev.url);
  if (url.origin !== self.location.origin) return;

  if (zahtjev.mode === 'navigate') {
    e.respondWith(
      (async () => {
        try {
          const odgovor = await fetch(zahtjev);
          if (odgovor.ok) {
            const cache = await caches.open(VERZIJA);
            await cache.put(zahtjev, odgovor.clone());
          }
          return odgovor;
        } catch {
          const cache = await caches.open(VERZIJA);
          const spreman = await cache.match(zahtjev);
          if (spreman) return spreman;
          const naslovna = await cache.match('/');
          return naslovna ?? new Response('Bez mreže i bez spremljene stranice.', { status: 503 });
        }
      })(),
    );
    return;
  }

  const statika =
    url.pathname.startsWith('/_next/static') || url.pathname.startsWith('/vjezbe') || url.pathname.startsWith('/ikone');

  if (statika) {
    e.respondWith(
      (async () => {
        const cache = await caches.open(VERZIJA);
        const spreman = await cache.match(zahtjev);
        if (spreman) return spreman;
        const odgovor = await fetch(zahtjev);
        if (odgovor.ok) await cache.put(zahtjev, odgovor.clone());
        return odgovor;
      })(),
    );
  }
});
