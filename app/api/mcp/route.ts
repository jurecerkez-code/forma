import { danaZaDatum, tokenIz, sloziDan, ucitaj, type Podaci } from '@/lib/api/podaci';
import { danasU } from '@/src/domain/dates';
import { sastaviSazetak } from '@/lib/api/sazetak';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PROTOKOL = '2025-06-18';

type Alat = {
  name: string;
  description: string;
  inputSchema: { type: 'object'; properties: Record<string, unknown>; additionalProperties: false; required?: string[] };
};

const DANA = {
  type: 'integer',
  description: 'Koliko dana unatrag citati. 1 do 730, pad 30.',
  minimum: 1,
  maximum: 730,
};

const ALATI: Alat[] = [
  {
    name: 'forma_sazetak',
    description:
      'Sažetak Forme: prosječni kalorije i makronutrijenti, odstupanje od cilja, broj treninga, ukupni volumen, ' +
      'najbolje vježbe po procijenjenom 1RM i kretanje težine. Počni ovdje.',
    inputSchema: { type: 'object', properties: { dana: DANA }, additionalProperties: false },
  },
  {
    name: 'forma_dan',
    description:
      'Jedan dan do detalja: obroci, zbroj kalorija i makra, treninzi sa svim serijama, mjerenje, ' +
      'Fitbit kardio sesije i san, HRV, zone i SpO2 tog dana.',
    inputSchema: {
      type: 'object',
      properties: { datum: { type: 'string', description: 'YYYY-MM-DD. Pad: danas.' } },
      additionalProperties: false,
    },
  },
  {
    name: 'forma_treninzi',
    description: 'Svi treninzi u razdoblju: program, dan, volumen, serije i setovi po vježbi.',
    inputSchema: { type: 'object', properties: { dana: DANA }, additionalProperties: false },
  },
  {
    name: 'forma_prehrana',
    description: 'Svi obroci u razdoblju s kalorijama i makronutrijentima, redom po datumu.',
    inputSchema: { type: 'object', properties: { dana: DANA }, additionalProperties: false },
  },
  {
    name: 'forma_tezina',
    description: 'Mjerenja težine i opsega u razdoblju, s promjenom i tjednim prosjekom.',
    inputSchema: { type: 'object', properties: { dana: DANA }, additionalProperties: false },
  },
  {
    name: 'forma_aktivnost',
    description:
      'Koraci, aktivne i ukupne kalorije, prijeđena udaljenost, san, HRV, puls u miru, SpO2, disanje ' +
      'i zone po danu iz Google Healtha (Fitbit).',
    inputSchema: { type: 'object', properties: { dana: DANA }, additionalProperties: false },
  },
  {
    name: 'forma_oporavak',
    description:
      'San, HRV, puls u miru, SpO2 i izračunata spremnost po danu. Prosjeci i osnova HRV-a za cijelo razdoblje.',
    inputSchema: { type: 'object', properties: { dana: DANA }, additionalProperties: false },
  },
  {
    name: 'forma_kardio',
    description:
      'Fitbit sesije: trajanje, kalorije, puls i minute po zonama, s prosjekom po tipu treninga, ' +
      'najdužom i zadnjom sesijom.',
    inputSchema: { type: 'object', properties: { dana: DANA }, additionalProperties: false },
  },
  {
    name: 'forma_profil',
    description: 'Profil: visina, godina, režim, broj treninga tjedno, izračunati ciljevi za trening i odmor.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

const ZAGLAVLJA = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id',
  'access-control-allow-methods': 'POST, GET, DELETE, OPTIONS',
  'cache-control': 'no-store',
};

const json = (tijelo: unknown, status = 200) => new Response(JSON.stringify(tijelo), { status, headers: ZAGLAVLJA });

const rpcGreska = (id: unknown, code: number, message: string) =>
  json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

function tekst(podatak: unknown) {
  return { content: [{ type: 'text', text: JSON.stringify(podatak, null, 2) }], isError: false };
}

function danaIzArgs(args: Record<string, unknown>, pad = 30) {
  const n = Number(args?.dana);
  if (!Number.isFinite(n)) return pad;
  return Math.max(1, Math.min(730, Math.round(n)));
}

function datumIzArgs(args: Record<string, unknown>) {
  return typeof args?.datum === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.datum) ? args.datum : danasU();
}

function odgovorAlata(ime: string, args: Record<string, unknown>, p: Podaci) {
  switch (ime) {
    case 'forma_sazetak':
      return tekst(sastaviSazetak(p));
    case 'forma_dan':
      return tekst(sloziDan(p, datumIzArgs(args)));
    case 'forma_treninzi':
      return tekst({ od: p.od, do: p.do, treninzi: p.treninzi });
    case 'forma_prehrana':
      return tekst({ od: p.od, do: p.do, obroci: p.obroci });
    case 'forma_tezina':
      return tekst({ od: p.od, do: p.do, checkins: p.checkins });
    case 'forma_aktivnost':
      return tekst({ od: p.od, do: p.do, aktivnost: p.aktivnost });
    case 'forma_oporavak': {
      const s = sastaviSazetak(p);
      const dani = (p.aktivnost ?? [])
        .filter((a) => [a.san_min, a.hrv_ms, a.puls_odmor, a.spo2_pct, a.disanje_bpm].some((v) => v != null))
        .map((a) => {
          const san = a.san_min ?? 0;
          const budan = a.san_budan_min ?? 0;
          return {
            datum: a.datum,
            san_min: a.san_min,
            san_duboki_min: a.san_duboki_min,
            san_rem_min: a.san_rem_min,
            san_budan_min: a.san_budan_min,
            efikasnost_san_pct: san > 0 ? Math.round((san / (san + budan)) * 1000) / 10 : null,
            puls_odmor: a.puls_odmor,
            hrv_ms: a.hrv_ms,
            spo2_pct: a.spo2_pct,
            disanje_bpm: a.disanje_bpm,
          };
        });
      return tekst({ od: p.od, do: p.do, oporavak: s.oporavak, dani });
    }
    case 'forma_kardio': {
      const s = sastaviSazetak(p);
      return tekst({ od: p.od, do: p.do, sazetak: s.kardio, sesije: p.kardio ?? [] });
    }
    case 'forma_profil': {
      const s = sastaviSazetak(p);
      return tekst({ profil: s.profil, ciljevi: s.ciljevi });
    }
    default:
      return null;
  }
}

export async function POST(zahtjev: Request) {
  const token = tokenIz(zahtjev);
  if (!token) return rpcGreska(null, -32001, 'Nedostaje kljuc. Posalji zaglavlje Authorization: Bearer <kljuc>.');

  let poruka: { jsonrpc?: string; id?: unknown; method?: string; params?: Record<string, unknown> };
  try {
    poruka = await zahtjev.json();
  } catch {
    return rpcGreska(null, -32700, 'JSON nije citljiv.');
  }

  const { id, method, params } = poruka ?? {};

  if (method === 'initialize') {
    return json({
      jsonrpc: '2.0',
      id: id ?? null,
      result: {
        protocolVersion: PROTOKOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'forma', version: '1.0.0' },
        instructions:
          'Forma je dnevnik hrane, treninga i mjerenja. Vrati stvarne brojeve iz alata, ne izmisljaj ih. ' +
          'Fitbit podaci s uredaja su u forma_aktivnost (koraci, san, HRV, zone, SpO2), forma_oporavak ' +
          '(san, HRV, puls u miru, spremnost) i forma_kardio (sesije treninga po zonama); forma_dan ih ' +
          'vraca za trazeni dan. ' +
          'Ako alat vrati prazno, reci da za to razdoblje nema zapisa.',
      },
    });
  }

  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    return new Response(null, { status: 202, headers: ZAGLAVLJA });
  }

  if (method === 'ping') return json({ jsonrpc: '2.0', id: id ?? null, result: {} });

  if (method === 'tools/list') {
    return json({ jsonrpc: '2.0', id: id ?? null, result: { tools: ALATI } });
  }

  if (method === 'prompts/list') {
    return json({ jsonrpc: '2.0', id: id ?? null, result: { prompts: [] } });
  }

  if (method === 'resources/list') {
    return json({ jsonrpc: '2.0', id: id ?? null, result: { resources: [] } });
  }

  if (method === 'tools/call') {
    const ime = String(params?.name ?? '');
    const args = (params?.arguments as Record<string, unknown>) ?? {};
    if (!ALATI.some((a) => a.name === ime)) return rpcGreska(id, -32602, `Nepoznat alat: ${ime}`);

    let dana = ime === 'forma_profil' ? 7 : danaIzArgs(args);
    if (ime === 'forma_dan') {
      const potrebno = danaZaDatum(datumIzArgs(args));
      if (potrebno === null) return rpcGreska(id, -32602, 'Datum mora biti stvaran dan, ne u buducnosti i ne stariji od 730 dana.');
      dana = potrebno;
    }
    let podaci: Podaci | null;
    try {
      podaci = await ucitaj(token, dana);
    } catch {
      return rpcGreska(id, -32603, 'Baza nije odgovorila.');
    }
    if (!podaci) return rpcGreska(id, -32001, 'Kljuc nije valjan ili je opozvan.');

    const rezultat = odgovorAlata(ime, args, podaci);
    if (!rezultat) return rpcGreska(id, -32602, `Alat nije podrzan: ${ime}`);
    return json({ jsonrpc: '2.0', id: id ?? null, result: rezultat });
  }

  return rpcGreska(id, -32601, `Nepoznata metoda: ${method ?? 'bez metode'}`);
}

export async function GET() {
  return new Response(null, { status: 405, headers: { ...ZAGLAVLJA, allow: 'POST, DELETE, OPTIONS' } });
}

export async function DELETE() {
  return new Response(null, { status: 204, headers: ZAGLAVLJA });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: ZAGLAVLJA });
}
