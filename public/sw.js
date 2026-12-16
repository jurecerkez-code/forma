// Servisni radnik: app radi i bez mreže.
// Pri instalaciji se spremi samo ljuska (/ i /treniraj), a ostale stranice i
// slike vježbi se tove u pozadini nakon aktivacije. Tako je app spremna za
// offline u sekundi, a ne nakon osamdeset zahtjeva.

// Nova verzija brise stare spremljene stranice pri aktivaciji.
const VERZIJA = 'forma-v10';

const LJUSKA = ['/', '/treniraj', '/manifest.webmanifest'];

const OSTALO = ['/hrana', '/kardio', '/kalendar', '/checkin', '/izvjestaj', '/profil', '/treniraj/vlastiti'];

// Stranica bez svojih skripti i stilova bez mreze je samo slika: gumbi ne rade.
// Pri prvom otvaranju ucitaju se prije ovog radnika, pa ih treba spremiti uz stranicu.
async function spremiDijelove(cache, html) {
  const putanje = [...new Set(html.match(/\/_next\/static\/[\w./~%-]+\.(?:js|css)/g) ?? [])];
  await Promise.all(
    putanje.map(async (p) => {
      try {
        if (await cache.match(p)) return;
        const odgovor = await fetch(p);
        if (odgovor.ok) await cache.put(p, odgovor);
      } catch {
        // Dolazi pri sljedecem posjetu.
      }
    }),
  );
}

async function spremi(cache, putanja) {
  try {
    const odgovor = await fetch(putanja, { cache: 'reload' });
    // Preusmjerenje znaci da korisnik nije prijavljen; prijavu ne spremamo pod tudju adresu.
    if (!odgovor.ok || odgovor.redirected) return;
    await cache.put(putanja, odgovor.clone());
    if (odgovor.headers.get('content-type')?.includes('text/html')) await spremiDijelove(cache, await odgovor.text());
  } catch {
    // Bez mreže, dolazi pri sljedećem posjetu.
  }
}

async function ugrijOstalo() {
  const cache = await caches.open(VERZIJA);
  await Promise.all(OSTALO.map((putanja) => spremi(cache, putanja)));
  // Baza namirnica i vjezbi, da pretraga radi i bez mreze.
  await Promise.all(['/podaci/namirnice.json', '/podaci/vjezbe.json'].map((putanja) => spremi(cache, putanja)));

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

// Slike vjezbi iz vlastitog programa nisu na popisu za grijanje; bez ovoga bi ih
// nova verzija obrisala i trening bez mreze ostao bi bez slika.
async function prenesiSlike(stare) {
  const nova = await caches.open(VERZIJA);
  for (const ime of stare) {
    const stara = await caches.open(ime);
    for (const zahtjev of await stara.keys()) {
      if (!new URL(zahtjev.url).pathname.startsWith('/vjezbe/') || zahtjev.url.endsWith('.json')) continue;
      if (await nova.match(zahtjev)) continue;
      const odgovor = await stara.match(zahtjev);
      if (odgovor) await nova.put(zahtjev, odgovor);
    }
  }
}

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const stare = (await caches.keys()).filter((k) => k !== VERZIJA);
      await prenesiSlike(stare);
      await Promise.all(stare.map((k) => caches.delete(k)));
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

// Slike vlastitog programa, samo one kojih jos nema.
async function spremiSlike(putanje) {
  const cache = await caches.open(VERZIJA);
  await Promise.all(
    putanje.filter((p) => typeof p === 'string' && p.startsWith('/vjezbe/')).map(async (p) => {
      if (!(await cache.match(p))) await spremi(cache, p);
    }),
  );
}

// Odjava iz aplikacije moze zatraziti brisanje svega spremljenog.
self.addEventListener('message', (e) => {
  if (Array.isArray(e.data?.slike)) e.waitUntil(spremiSlike(e.data.slike));
  if (e.data === 'obrisi') {
    e.waitUntil(caches.keys().then((k) => Promise.all(k.map((x) => caches.delete(x)))));
  }
});
