// "Pitaj AI" kod opisa obroka. Model samo razumije recenicu i vraca popis
// namirnica i kolicina; nutrijente uvijek daje Formina baza. Salje se samo tekst
// obroka, bez imena, emaila i ikakvih drugih podataka. Kljucevi su samo na serveru.

import { AI_ALAT, AI_UPUTA } from '../src/domain/opis';

export type Pruzatelj = 'nebius' | 'anthropic';

/** Koji je pruzatelj postavljen: Nebius ima prednost, pa Anthropic; bez kljuca nijedan. */
export function pruzatelj(): Pruzatelj | null {
  if (process.env.NEBIUS_API_KEY) return 'nebius';
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  return null;
}

/**
 * AI placa vlasnik kljuca, pa ga AI_KORISNICI (emailovi odvojeni zarezom) moze
 * ograniciti na obitelj. Bez te varijable smije svaki prijavljeni korisnik.
 */
export function smijeAi(email: string | null | undefined): boolean {
  const popis = (process.env.AI_KORISNICI ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return !popis.length || (!!email && popis.includes(email.toLowerCase()));
}

/** Je li "Pitaj AI" ukljucen za ovog korisnika: kljuc postoji i korisnik smije. */
export function aiDostupan(email: string | null | undefined): boolean {
  return !!pruzatelj() && smijeAi(email);
}

export class AiGreska extends Error {}

const ROK_MS = 25_000;

/** Nebius Token Factory: OpenAI-kompatibilan API, poziv alata s imenom. */
async function nebius(tekst: string): Promise<unknown> {
  const url = (process.env.NEBIUS_URL ?? 'https://api.tokenfactory.nebius.com/v1').replace(/\/$/, '');
  const model = process.env.NEBIUS_MODEL ?? 'Qwen/Qwen3.8-27B';
  const alat = { type: 'function', function: { name: AI_ALAT.name, description: AI_ALAT.description, parameters: AI_ALAT.input_schema } };
  const zahtjev = (izbor: unknown) =>
    fetch(`${url}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.NEBIUS_API_KEY}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 2000,
        messages: [
          { role: 'system', content: `${AI_UPUTA} Odgovori samo pozivom alata ${AI_ALAT.name}.` },
          { role: 'user', content: tekst },
        ],
        tools: [alat],
        tool_choice: izbor,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(ROK_MS),
    });

  // Neki modeli ne primaju imenovani izbor alata; tada drugi pokusaj s "required".
  let odgovor = await zahtjev({ type: 'function', function: { name: AI_ALAT.name } });
  if (odgovor.status === 400) odgovor = await zahtjev('required');
  if (!odgovor.ok) throw new AiGreska(`nebius ${odgovor.status}`);

  const d = (await odgovor.json()) as {
    choices?: { message?: { content?: string | null; tool_calls?: { function?: { name?: string; arguments?: string } }[] } }[];
  };
  const poruka = d.choices?.[0]?.message;
  const poziv = poruka?.tool_calls?.find((c) => c.function?.name === AI_ALAT.name)?.function?.arguments;
  // Rezerva: model vrati JSON u tekstu umjesto poziva alata.
  const json = poziv ?? poruka?.content?.match(/\{[\s\S]*\}/)?.[0];
  if (!json) throw new AiGreska('nebius bez odgovora');
  try {
    return JSON.parse(json);
  } catch {
    throw new AiGreska('nebius krivi JSON');
  }
}

/** Anthropic Messages API, s prisilnim pozivom alata. */
async function anthropic(tekst: string): Promise<unknown> {
  const url = (process.env.ANTHROPIC_URL ?? 'https://api.anthropic.com').replace(/\/$/, '');
  const odgovor = await fetch(`${url}/v1/messages`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY ?? '',
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL ?? 'claude-haiku-5-5',
      max_tokens: 1200,
      system: AI_UPUTA,
      tools: [AI_ALAT],
      tool_choice: { type: 'tool', name: AI_ALAT.name },
      messages: [{ role: 'user', content: tekst }],
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(ROK_MS),
  });
  if (!odgovor.ok) throw new AiGreska(`anthropic ${odgovor.status}`);
  const d = (await odgovor.json()) as { content?: { type: string; name?: string; input?: unknown }[] };
  const alat = d.content?.find((c) => c.type === 'tool_use' && c.name === AI_ALAT.name);
  if (!alat) throw new AiGreska('anthropic bez alata');
  return alat.input;
}

/** Opis obroka u sirovi odgovor modela (provjerava ga stavkeIzAi na uredjaju). */
export async function procitajObrok(tekst: string): Promise<unknown> {
  const p = pruzatelj();
  if (p === 'nebius') return nebius(tekst);
  if (p === 'anthropic') return anthropic(tekst);
  throw new AiGreska('nije postavljeno');
}
