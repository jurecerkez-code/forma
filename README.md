# Forma

Osobni dnevnik hrane i treninga za troje ljudi. Klon Kahunasa bez trenerskog SaaS sloja.

Plan, šema baze i faze izrade: `PLAN.md`.

## Stanje

Gotova je logika, bez UI-a:

- `src/domain/tdee.ts` kalorijski motor, Mifflin-St Jeor i Katch-McArdle, aktivnost 1.2 do 1.9, makro split s pravilom da protein popusti kad ugljikohidrati ne stanu.
- `src/domain/regimes.ts` tri šablona (cut, maintain, gain_muscle) i razlika dan treninga / dan odmora, uz korisnikov vlastiti plan kroz iste formule.
- `src/domain/food.ts` skaliranje namirnica po gramima, recepti, dnevni zbroj, postotak referentnog unosa.
- `src/domain/training.ts` parsiranje zapisa vježbe (`3x8-12 @ 60`), e1RM po Epleyu, volumen sesije.
- `src/domain/metrics.ts` trend težine, readiness iz HRV-a, pulsa i sna, adherencija, nizovi navika.
- `src/domain/programs.ts` šest šablona treninga (PPL, Upper/Lower, Full Body, Bro Split, Arnold, Mentzer Heavy Duty) plus vlastiti, s tjednim volumenom po mišiću.
- `src/domain/progression.ts` dvostruka progresija, RIR autoregulacija, mjesečna provjera napretka, prijedlog deloada.
- `src/domain/nutrients.ts` 36 nutrijenata s EU referentnim vrijednostima (Regulation 1169/2011, Annex XIII).

## Testovi

```
npm install
npm test
```

87 testova, svi prolaze. Typecheck: `npx tsc -p tsconfig.json --noEmit`.

Referentni slučajevi u testovima:

| Profil | kcal | P | C | F |
|---|---|---|---|---|
| muški 28 g, 180 cm, 80 kg, moderate, manjak 5% | 2636 | 176 | 264 | 97 |
| ženski 27 g, 168 cm, 62 kg, light, održavanje | 1889 | 136 | 189 | 65 |
| muški s 15% masti, Katch-McArdle | 2708 | 176 | 271 | 102 |

## Sljedeće

1. Supabase dev projekt i Vercel preview.
2. Baza namirnica iz USDA.
3. UI po pravilima iz `docs/design-rules.md`, sa `tools/sloplint.mjs` kao gateom.
