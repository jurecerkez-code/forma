import { danaIz, tokenIz, ucitaj, type Podaci } from '@/lib/api/podaci';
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
    description: 'Jedan dan do detalja: obroci, zbroj kalorija i makra, treninzi sa svim serijama, mjerenje.',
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
    description: 'Koraci, aktivne kalorije i tezina po danu iz Google Healtha (Fitbit).',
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

function odgovorAlata(ime: string, args: Record<string, unknown>, p: Podaci) {
  switch (ime) {
    case 'forma_sazetak':
      return tekst(sastaviSazetak(p));
    case 'forma_dan': {
      const datum = typeof args?.datum === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.datum)
        ? args.datum
        : new Date().toISOString().slice(0, 10);
      const obroci = p.obroci.filter((o) => o.datum === datum);
      const treninzi = p.treninzi.filter((t) => t.datum === datum);
      const checkin = p.checkins.find((c) => c.datum === datum) ?? null;
      const zbroj = obroci.reduce(
        (s, o) => ({
          kcal: s.kcal + o.kcal,
          protein_g: s.protein_g + o.protein_g,
          ugljik_g: s.ugljik_g + o.ugljik_g,
          masti_g: s.masti_g + o.masti_g,
        }),
        { kcal: 0, protein_g: 0, ugljik_g: 0, masti_g: 0 },
      );
      return tekst({
        datum,
        obroci,
        zbroj: {
          kcal: Math.round(zbroj.kcal),
          protein_g: Math.round(zbroj.protein_g),
          ugljik_g: Math.round(zbroj.ugljik_g),
          masti_g: Math.round(zbroj.masti_g),
        },
        treninzi,
        checkin,
      });
    }
    case 'forma_treninzi':
      return tekst({ od: p.od, do: p.do, treninzi: p.treninzi });
    case 'forma_prehrana':
      return tekst({ od: p.od, do: p.do, obroci: p.obroci });
    case 'forma_tezina':
      return tekst({ od: p.od, do: p.do, checkins: p.checkins });
    case 'forma_aktivnost':
      return tekst({ od: p.od, do: p.do, aktivnost: p.aktivnost });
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

    const dana = ime === 'forma_profil' ? 7 : danaIzArgs(args);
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
