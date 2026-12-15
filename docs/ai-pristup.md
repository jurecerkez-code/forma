# AI pristup

Tvoj AI čita Formu kroz ključ koji sam stvoriš u Profilu, sekcija AI pristup. Ključ se prikazuje jednom, u bazi stoji samo SHA-256 hash i prefiks. Sve rute su samo za čitanje.

MCP, za Claude i alate koji podržavaju konektore:

```
https://forma-five-beryl.vercel.app/api/mcp
Authorization: Bearer [kljuc]
```

Prijenos je Streamable HTTP, JSON-RPC 2.0, protokol `2025-06-18`. Alati: `forma_sazetak`, `forma_dan`, `forma_treninzi`, `forma_prehrana`, `forma_tezina`, `forma_aktivnost`, `forma_oporavak`, `forma_kardio`, `forma_profil`. `forma_dan` i `/api/v1/dan` dosežu bilo koji dan unazad 730 dana, a "danas" je dan u Berlinu.

REST, za sve ostalo:

```bash
curl -H "Authorization: Bearer [kljuc]" https://forma-five-beryl.vercel.app/api/v1/sazetak?dana=30
```

| Ruta | Što vraća |
| --- | --- |
| `/api/v1` | popis ruta i alata |
| `/api/v1/sazetak?dana=30` | sve sažeto: ciljevi iz motora, prehrana, treninzi, težina, aktivnost |
| `/api/v1/dan?datum=2026-12-05` | jedan dan |
| `/api/v1/povijest?dana=90` | sirovi redovi |
| `/api/v1/aktivnost?dana=30` | koraci, aktivne kalorije, težina |
| `/api/v1/profil` | profil i ciljevi |

Brojevi u sažetku izlaze iz motora (`src/domain`), ništa se ne upisuje rukom.
