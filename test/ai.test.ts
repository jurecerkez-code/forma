import { afterEach, describe, expect, it, vi } from 'vitest';
import { aiDostupan, procitajObrok, pruzatelj, smijeAi } from '../lib/ai';

const ODGOVOR = { naziv: null, stavke: [{ namirnica_hr: 'bademi', namirnica_en: 'almonds', kolicina: 25, jedinica: 'g' }] };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('AI za opis obroka', () => {
  it('bez kljuca nema AI-ja; Nebius ima prednost pred Anthropicom', () => {
    vi.stubEnv('NEBIUS_API_KEY', '');
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    expect(pruzatelj()).toBeNull();
    expect(aiDostupan('a@b.hr')).toBe(false);
    vi.stubEnv('ANTHROPIC_API_KEY', 'x');
    expect(pruzatelj()).toBe('anthropic');
    vi.stubEnv('NEBIUS_API_KEY', 'y');
    expect(pruzatelj()).toBe('nebius');
  });

  it('AI_KORISNICI ogranicava na popis emailova', () => {
    vi.stubEnv('AI_KORISNICI', 'Jure@Primjer.hr, mama@primjer.hr');
    expect(smijeAi('jure@primjer.hr')).toBe(true);
    expect(smijeAi('netko@drugi.hr')).toBe(false);
    expect(smijeAi(null)).toBe(false);
  });

  it('Nebius: salje samo tekst, kljuc u zaglavlju, cita poziv funkcije', async () => {
    vi.stubEnv('NEBIUS_API_KEY', 'tajna');
    vi.stubEnv('NEBIUS_URL', 'https://nebius.test/v1/');
    const f = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () =>
      Response.json({ choices: [{ message: { tool_calls: [{ function: { name: 'zapisi_obrok', arguments: JSON.stringify(ODGOVOR) } }] } }] }),
    );
    vi.stubGlobal('fetch', f);
    expect(await procitajObrok('šaka badema')).toEqual(ODGOVOR);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://nebius.test/v1/chat/completions');
    expect((init?.headers as Record<string, string>).authorization).toBe('Bearer tajna');
    const tijelo = JSON.parse(String(init?.body)) as { messages: { role: string; content: string }[] };
    expect(tijelo.messages.filter((m) => m.role === 'user')).toEqual([{ role: 'user', content: 'šaka badema' }]);
    expect(String(init?.body)).not.toContain('tajna');
  });

  it('Nebius: kad model ne primi imenovani alat, drugi pokusaj; JSON u tekstu je rezerva', async () => {
    vi.stubEnv('NEBIUS_API_KEY', 'tajna');
    const f = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 400 }))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: `Evo: ${JSON.stringify(ODGOVOR)}` } }] }));
    vi.stubGlobal('fetch', f);
    expect(await procitajObrok('šaka badema')).toEqual(ODGOVOR);
    expect(JSON.parse(String(f.mock.calls[1][1].body)).tool_choice).toBe('required');
  });

  it('Anthropic: cita tool_use', async () => {
    vi.stubEnv('NEBIUS_API_KEY', '');
    vi.stubEnv('ANTHROPIC_API_KEY', 'k');
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ content: [{ type: 'tool_use', name: 'zapisi_obrok', input: ODGOVOR }] })));
    expect(await procitajObrok('x y')).toEqual(ODGOVOR);
  });

  it('greska pruzatelja ne otkriva kljuc', async () => {
    vi.stubEnv('NEBIUS_API_KEY', 'tajna');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 401 })));
    await expect(procitajObrok('x')).rejects.toThrow(/^nebius 401$/);
  });
});
