// Lazni Supabase za BDD i lokalne snimke ekrana. Ne ide nikamo osim na 127.0.0.1.
// Drzi jedan racun u memoriji: auth, nekoliko tablica i RPC-ova koje Forma zove.
// POST /__stanje { profil: 'prazan' | 'pun', fitbit: boolean } vraca pocetno stanje.
// GET /__demo?u=http://localhost:3100 puni demo podatke, prijavi te i vodi u Formu.
import http from 'node:http';
import { demoPodaci } from './demo-podaci.mjs';

const PORT = Number(process.env.LAZNI_PORT ?? 54321);
const ID = '11111111-2222-3333-4444-555555555555';
const USER = {
  id: ID,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'ana@primjer.hr',
  user_metadata: { full_name: 'Ana Primjer', given_name: 'Ana' },
  app_metadata: { provider: 'google' },
  created_at: '2026-12-01T10:00:00Z',
};

const OFF_KOD = '3850000000015';
const OFF_PROIZVOD = {
  product_name: 'Jogurt 2,8 % m.m.',
  brands: 'Mljekara Primjer',
  quantity: '500 g',
  nutriments: { 'energy-kcal_100g': 61, proteins_100g: 3.4, carbohydrates_100g: 4.6, fat_100g: 2.8, calcium_100g: 0.12, sodium_100g: 0.04 },
};

// Dan u zoni preglednika iz testa (Europe/Berlin), ne u UTC-u CI runnera.
const dan = (n) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(Date.now() - n * 86_400_000),
  );

function aktivnost() {
  return Array.from({ length: 35 }, (_, i) => ({
    user_id: ID, datum: dan(34 - i), koraci: 4000 + ((i * 2371) % 9000), aktivne_kcal: 180 + ((i * 97) % 500),
    dist_m: 3000 + ((i * 811) % 7000), ukupno_kcal: 2300 + ((i * 53) % 600), tezina_kg: null,
    san_min: 380 + ((i * 37) % 160), san_duboki_min: 60 + (i % 30), san_rem_min: 90 + (i % 40), san_budan_min: 15 + (i % 20),
    puls_odmor: 54 + (i % 6), hrv_ms: 70 + ((i * 7) % 35), azm_min: 10 + ((i * 13) % 60), zona_sagor_min: 8 + (i % 40),
    zona_kardio_min: i % 9, zona_vrh_min: i % 4 === 0 ? 3 : 0, spo2_pct: 95.8, disanje_bpm: 14.2,
  }));
}

function uredaji() {
  return [1, 2, 4, 6].map((n, i) => ({
    id: `t${i}`, user_id: ID, vanjski_id: `x${i}`, datum: dan(n), pocetak: `${dan(n)}T16:1${i}:00Z`, kraj: `${dan(n)}T16:4${i}:00Z`,
    tip: i % 2 ? 'walking' : 'running', naziv: i % 2 ? 'Intenzivno hodanje' : 'Trčanje', trajanje_s: 1400 + i * 300,
    kcal: 129 + i * 60, dist_m: 800 + i * 1500, koraci: 1053 + i * 900, puls_prosj: 101 + i * 12,
    zona_lako_s: 600, zona_umereno_s: 400, zona_jako_s: 200 * i, zona_vrh_s: 0,
  }));
}

const PUN = { id: ID, name: 'Ana', sex: 'female', birth_year: 1996, height_cm: 168, weight_kg: 61, activity: 'light', regime: 'maintain', training_days: 3 };
const PRAZAN = { id: ID, name: 'Ana Primjer', sex: null, birth_year: null, height_cm: null, weight_kg: null, activity: null, regime: null, training_days: null };

let stanje;
function postavi({ profil = 'pun', fitbit = true } = {}) {
  stanje = {
    tablice: {
      profiles: [{ ...(profil === 'prazan' ? PRAZAN : PUN) }],
      aktivnost: fitbit ? aktivnost() : [],
      uredaji_treninzi: fitbit ? uredaji() : [],
      checkins: [], sessions: [], meals: [], proizvodi: [], moji_proizvodi: [],
    },
    fitbit,
    dani: {},
    promjene: [],
    obrisan: false,
    ai: [],
  };
}
postavi();

function postaviDemo() {
  const d = demoPodaci(dan(0), ID);
  postavi();
  stanje.tablice = { ...stanje.tablice, profiles: [d.profil], aktivnost: d.aktivnost, uredaji_treninzi: d.uredaji };
  stanje.promjene = d.promjene;
}

/** Ista sesija koju bi napravila prava prijava, potpisana nicim: vrijedi samo ovdje. */
function kolacicSesije() {
  const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const jwt = `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({ sub: ID, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.demo`;
  return `base64-${b64u({ access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: USER })}`;
}

// Ono sto gurni_dan spremi, u obliku koji vraca forma.promjene.
function uSadrzaj(vrsta, p) {
  if (vrsta === 'hrana') return Array.isArray(p) ? p : [];
  if (vrsta === 'checkin') {
    const prazno = !p || (!p.kg && !p.struk && !p.ruka && !p.noga && !(p.foto ?? []).length);
    return prazno ? null : p;
  }
  const izlaz = {};
  for (const [dan, vjezbe] of Object.entries(p ?? {})) {
    for (const [ime, setovi] of Object.entries(vjezbe ?? {})) {
      const gotovi = (setovi ?? []).map((s, i) => ({ set_no: i + 1, kg: s.kg, reps: s.reps, gotov: s.gotov })).filter((s) => s.gotov);
      if (gotovi.length) ((izlaz[dan] ??= {})[ime] = gotovi);
    }
  }
  return izlaz;
}

function rpc(ime, tijelo) {
  if (ime === 'veza_stanje') return stanje.fitbit ? { povezano: true, zadnji_sync: new Date().toISOString(), zadnja_greska: null, osvjezi_istjece: null } : null;
  if (ime === 'api_kljucevi_lista') return [];
  if (ime === 'obrisi_racun') {
    stanje.obrisan = true;
    return null;
  }
  if (ime === 'gurni_dan') {
    const ts = new Date().toISOString();
    stanje.dani[`${tijelo.p_vrsta}:${tijelo.p_datum}`] = tijelo.p_podaci;
    stanje.promjene = stanje.promjene.filter((d) => !(d.vrsta === tijelo.p_vrsta && d.datum === tijelo.p_datum));
    stanje.promjene.push({ vrsta: tijelo.p_vrsta, datum: tijelo.p_datum, ts, sadrzaj: uSadrzaj(tijelo.p_vrsta, tijelo.p_podaci) });
    return ts;
  }
  if (ime === 'promjene') {
    const od = tijelo.p_ts ?? '';
    return stanje.promjene.filter((d) => d.ts > od).sort((a, b) => (a.ts < b.ts ? -1 : 1)).slice(0, tijelo.p_limit ?? 200);
  }
  return null;
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const json = (v, s = 200) => {
        res.writeHead(s, { 'content-type': 'application/json' });
        res.end(JSON.stringify(v));
      };
      const tijelo = body ? JSON.parse(body) : {};

      if (url.pathname === '/__demo') {
        const cilj = new URL(url.searchParams.get('u') ?? 'http://localhost:3100');
        if (!['localhost', '127.0.0.1'].includes(cilj.hostname)) return json({ message: 'samo lokalno' }, 400);
        postaviDemo();
        res.writeHead(302, { location: cilj.href, 'set-cookie': `sb-127-auth-token=${kolacicSesije()}; Path=/; SameSite=Lax` });
        return res.end();
      }
      if (url.pathname === '/__stanje') { postavi(tijelo); return json({ ok: true }); }
      if (url.pathname === '/__dani') return json(stanje.dani);
      if (url.pathname === '/__tablice') return json(stanje.tablice);
      if (url.pathname === '/__obrisan') return json(stanje.obrisan);
      if (url.pathname === '/__ai') return json(stanje.ai);
      // Lazni Nebius (OpenAI-kompatibilan): isti odgovor kao poziv funkcije.
      if (url.pathname === '/nebius/v1/chat/completions') {
        stanje.ai.push(tijelo);
        return json({
          choices: [
            {
              message: {
                role: 'assistant',
                content: null,
                tool_calls: [
                  {
                    type: 'function',
                    function: {
                      name: 'zapisi_obrok',
                      arguments: JSON.stringify({
                        naziv: null,
                        stavke: [
                          { namirnica_hr: 'jogurt prirodni', namirnica_en: 'plain yogurt', kolicina: 180, jedinica: 'g', velicina: null, procjena: true },
                          { namirnica_hr: 'bademi', namirnica_en: 'almonds', kolicina: 25, jedinica: 'g', velicina: null, procjena: true },
                        ],
                      }),
                    },
                  },
                ],
              },
            },
          ],
        });
      }
      // Lazni model: pamti sto mu je poslano i vrati jogurt i saku badema.
      if (url.pathname === '/ai/v1/messages') {
        stanje.ai.push(tijelo);
        return json({
          content: [
            {
              type: 'tool_use',
              name: 'zapisi_obrok',
              input: {
                naziv: null,
                stavke: [
                  { namirnica_hr: 'jogurt prirodni', namirnica_en: 'plain yogurt', kolicina: 180, jedinica: 'g', velicina: null, procjena: true },
                  { namirnica_hr: 'bademi', namirnica_en: 'almonds', kolicina: 25, jedinica: 'g', velicina: null, procjena: true },
                ],
              },
            },
          ],
        });
      }
      // Lazni Open Food Facts: jedan poznat proizvod, sve ostalo nije u bazi.
      if (url.pathname.startsWith('/off/api/v2/product/')) {
        const kod = url.pathname.split('/').pop().replace('.json', '');
        if (kod !== OFF_KOD) return json({ status: 0, status_verbose: 'product not found' }, 404);
        return json({ status: 1, product: OFF_PROIZVOD });
      }
      if (url.pathname === '/auth/v1/user') return json(USER);
      if (url.pathname.startsWith('/auth/v1/')) return json({});
      if (url.pathname.startsWith('/rest/v1/rpc/')) return json(rpc(url.pathname.split('/').pop(), tijelo));

      if (url.pathname.startsWith('/rest/v1/')) {
        const t = url.pathname.split('/').pop();
        if (req.method === 'POST' || req.method === 'PATCH') {
          const redovi = Array.isArray(tijelo) ? tijelo : [tijelo];
          if (t === 'profiles') stanje.tablice.profiles = [{ ...stanje.tablice.profiles[0], ...redovi[0] }];
          if (t === 'moji_proizvodi') {
            for (const r of redovi) {
              stanje.tablice.moji_proizvodi = [...stanje.tablice.moji_proizvodi.filter((x) => x.barkod !== r.barkod), r];
            }
          }
          return json(redovi, 201);
        }
        let rows = stanje.tablice[t] ?? [];
        for (const [k, v] of url.searchParams) {
          if (v.startsWith('gte.')) rows = rows.filter((r) => String(r[k]) >= v.slice(4));
          if (v.startsWith('eq.')) rows = rows.filter((r) => String(r[k]) === v.slice(3));
        }
        const order = url.searchParams.get('order');
        if (order) {
          const [c, dir] = order.split('.');
          rows = [...rows].sort((a, b) => (a[c] < b[c] ? -1 : 1) * (dir === 'desc' ? -1 : 1));
        }
        const limit = Number(url.searchParams.get('limit'));
        if (limit) rows = rows.slice(0, limit);
        if ((req.headers.accept ?? '').includes('vnd.pgrst.object')) return rows[0] ? json(rows[0]) : json({ message: 'nema' }, 406);
        return json(rows);
      }
      if (url.pathname.startsWith('/storage/v1/')) return json([]);
      json({ message: 'nepoznato' }, 404);
    });
  })
  .listen(PORT, '127.0.0.1', () => console.log(`lazni supabase na ${PORT}`));

