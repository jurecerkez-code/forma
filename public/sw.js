// Servisni radnik: app radi i bez mreže.
// Pri instalaciji se spremi samo ljuska (/ i /treniraj), a ostale stranice i
// slike vježbi se tove u pozadini nakon aktivacije. Tako je app spremna za
// offline u sekundi, a ne nakon osamdeset zahtjeva.

// Nova verzija brise stare spremljene stranice pri aktivaciji.
const VERZIJA = 'forma-v4';

const LJUSKA = ['/', '/treniraj', '/manifest.webmanifest'];

const OSTALO = ['/hrana', '/kardio', '/kalendar', '/checkin', '/izvjestaj', '/profil'];

async function spremi(cache, putanja) {
  try {
    const odgovor = await fetch(putanja, { cache: 'reload' });
    // Preusmjerenje znaci da korisnik nije prijavljen; prijavu ne spremamo pod tudju adresu.
    if (odgovor.ok && !odgovor.redirected) await cache.put(putanja, odgovor.clone());
  } catch {
    // Bez mreže, dolazi pri sljedećem posjetu.
  }
}

async function ugrijOstalo() {
  const cache = await caches.open(VERZIJA);
  await Promise.all(OSTALO.map((putanja) => spremi(cache, putanja)));
  // Baza namirnica, da pretraga hrane radi i bez mreze.
  await spremi(cache, '/podaci/namirnice.json');

  try {
    const odgovor = await fetch('/vjezbe/popis.json', { cache: 'reload' });
    if (!odgovor.ok) return;
    const putanje = await odgovor.json();
    await Promise.all(
      putanje.map(async (putanja) => {
        if (await cache.match(putanja)) return;
        await spremi(cache, putanja);
      }),
    );
  } catch {
    // Slike traže mrežu dok se ne dovuče popis.
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(VERZIJA);
      await Promise.all(LJUSKA.map((putanja) => spremi(cache, putanja)));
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
      // Grijanje ide u pozadini, aktivacija se ne čeka.
      e.waitUntil(ugrijOstalo());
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
          if (odgovor.ok && !odgovor.redirected && url.pathname !== '/login') {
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

  // /zxing je citac barkoda za iPhone; spremi se kad se skener prvi put upali.
  const statika =
    url.pathname.startsWith('/_next/static') ||
    url.pathname.startsWith('/vjezbe') ||
    url.pathname.startsWith('/ikone') ||
    url.pathname.startsWith('/podaci/') ||
    url.pathname.startsWith('/zxing/');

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

// Odjava iz aplikacije moze zatraziti brisanje svega spremljenog.
self.addEventListener('message', (e) => {
  if (e.data === 'obrisi') {
    e.waitUntil(caches.keys().then((k) => Promise.all(k.map((x) => caches.delete(x)))));
  }
});
