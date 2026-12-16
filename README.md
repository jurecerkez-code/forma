<p align="center">
  <a href="https://forma-five-beryl.vercel.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.png">
      <img src="docs/images/hero-light.png" alt="Forma na tri telefona: današnji trening, pregled dana i napredak po vježbi" width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://github.com/jurecerkez-code/forma/actions/workflows/ci.yml"><img src="https://github.com/jurecerkez-code/forma/actions/workflows/ci.yml/badge.svg" alt="Stanje CI-ja"></a>
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs" alt="Next.js 16">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/Supabase-Postgres-3ecf8e?logo=supabase&logoColor=white" alt="Supabase Postgres">
</p>

<p align="center">
  <a href="https://forma-five-beryl.vercel.app"><b>Otvori Formu</b></a> ·
  <a href="#pokreni-s-demo-podacima">Pokreni demo</a> ·
  <a href="#kako-radi">Kako radi</a> ·
  <a href="#stanje">Stanje</a> ·
  <a href="#dokumentacija">Dokumentacija</a>
</p>

Forma je osobna aplikacija za trening, hranu i san. Upišeš serije i obroke, Fitbit donese san i puls, a Forma izračuna ciljeve, predloži kilažu za sljedeći trening i na kraju mjeseca pokaže što se pomaklo. Radi i bez mreže, na hrvatskom i engleskom. Svatko vidi samo svoje podatke.

<sub>In English: Forma is a personal training, food and sleep tracker that works offline. Run <code>npm ci && npm run demo</code> to try it with made up data, no keys needed.</sub>

## Ekrani

<table>
  <tr>
    <td align="center" width="33%">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/danas-dark.png"><img src="docs/images/danas-light.png" alt="Danas: spremnost, san, opterećenje i hrana prema cilju" width="260"></picture>
      <br><b>Danas</b><br><sub>Spremnost, san i hrana prema cilju dana</sub>
    </td>
    <td align="center" width="33%">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/trening-dark.png"><img src="docs/images/trening-light.png" alt="Trening: dan programa s vježbama i zadnjom kilažom" width="260"></picture>
      <br><b>Trening</b><br><sub>Sljedeći dan programa, slike vježbi, prijedlog kilaže</sub>
    </td>
    <td align="center" width="33%">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/hrana-dark.png"><img src="docs/images/hrana-light.png" alt="Hrana: makronutrijenti prema cilju i upis obroka opisom ili barkodom" width="260"></picture>
      <br><b>Hrana</b><br><sub>3.096 namirnica, barkod i opis obroka rečenicom</sub>
    </td>
  </tr>
</table>

### Mjesečni izvještaj

<table>
  <tr>
    <td width="260"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/izvjestaj-dark.png"><img src="docs/images/izvjestaj-light.png" alt="Izvještaj: što ispraviti i brojevi mjeseca" width="250"></picture></td>
    <td width="260"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/napredak-dark.png"><img src="docs/images/napredak-light.png" alt="Progressive overload po vježbi s postotkom napretka" width="250"></picture></td>
    <td>
      <b>Što ispraviti.</b> Najviše tri stavke: premalo treninga, hrane, proteina ili sna, ili kilaža koju je vrijeme dignuti.<br><br>
      <b>Progressive overload.</b> Za svaku vježbu najbolji set na početku i sada, najveća kilaža i ukupni obujam.<br><br>
      <b>Bez nagađanja.</b> Ako zapisa nema dovoljno, to i piše.<br><br>
      Sprema se kao PDF.
    </td>
  </tr>
</table>

## Pokreni s demo podacima

Treba samo [Node 22](https://nodejs.org). Bez računa, ključeva i baze.

```bash
git clone https://github.com/jurecerkez-code/forma.git
cd forma
npm ci
npm run demo
```

Nakon minute dobiješ adresu koja te odmah prijavi kao Marka, izmišljenog korisnika s 13 tjedana treninga, hrane i sna. Sve nestane kad ugasiš naredbu. Slike iznad snimljene su iz istog demoa.

Za vlastiti račun i bazu vidi [docs/pokretanje.md](docs/pokretanje.md).

## Kako radi

```mermaid
flowchart LR
    T["📱 Telefon<br/>zapis radi i bez mreže"] <-->|"red čekanja"| V["▲ Vercel<br/>Next.js"]
    V <--> S[("🐘 Supabase<br/>RLS: svatko svoje")]
    F["⌚ Fitbit<br/>Google Health"] -->|"svaki dan"| V
    M["🧮 src/domain<br/>svi izračuni"] --- T
    M --- V
```

- **Računa na jednom mjestu.** Kalorije, progresija i izvještaj su čist TypeScript u `src/domain`, bez ekrana i bez baze, pa se sve može testirati.
- **Prvo uređaj, pa račun.** Zapis je odmah spremljen na telefonu, a na račun ide kad ima mreže.
- **Privatnost je u bazi.** Pravila u Postgresu ne daju nikome tuđe redove. CI to provjeri na svakom pushu.

## Stanje

| Dio | Stanje | Što uključuje |
|---|:---:|---|
| Trening | ✅ | osam gotovih programa, vlastiti iz baze od 876 vježbi s animacijom, progresija, rekordi |
| Hrana | ✅ | baza namirnica, barkod, vlastita jela, 36 nutrijenata |
| Izvještaj | ✅ | tjedan i mjesec, napredak po vježbi, što ispraviti, PDF |
| Fitbit | ✅ | san, HRV, puls, zone, koraci i treninzi preko Google Healtha |
| Rad bez mreže | ✅ | trening, hrana, check-in i slike vježbi |
| Privatnost | ✅ | bez dijeljenja, preuzimanje svih podataka i brisanje računa |
| Hrvatski i engleski | ✅ | upute za vježbe su samo na engleskom |
| AI pristup | ✅ | REST i MCP, samo čitanje |
| Drugi satovi | 🔜 | Galaxy Watch, Apple Watch, Garmin, Whoop, Oura |

## Što se provjerava

Svaki push na `main` prolazi sve ovo prije nego što je zelen. Iste naredbe rade i lokalno.

| Naredba | Što provjeri |
|---|---|
| `npm run typecheck` | tipove |
| `npm test` | izračune i pravila, bez mreže i baze |
| `npm run bdd` | cijelu aplikaciju od prijave do odjave, na računalu, Androidu i iPhoneu (WebKit), i pristupačnost svih ekrana |
| `npm run design:check` | boje, kontrast i veličinu gumba |
| `npm run build` | produkcijski build |

CI uz to pusti sve migracije na prazan Postgres i provjeri da jedan korisnik ne vidi drugoga.

## Gdje je što

```
app/                  ekrani i API
lib/                  sinkronizacija, prijevodi, Supabase, Google Health
lib/ui/               gumbi, kartice, prstenovi: svi ekrani koriste iste
src/domain/           izračuni i pravila
supabase/migrations/  baza, jedini izvor istine
features/             scenariji za cijelu aplikaciju
test/                 testovi izračuna
tools/                demo, slike za README, provjera dizajna
```

## Dokumentacija

| Dokument | Što je unutra |
|---|---|
| [Pokretanje](docs/pokretanje.md) | vlastita baza, varijable, Google prijava, Fitbit |
| [Kako se računa](docs/izracun.md) | kalorije, režimi, programi, progresija, izvještaj |
| [Arhitektura](docs/arhitektura.md) | tijek podatka, baza, sigurnost, sinkronizacija |
| [AI pristup](docs/ai-pristup.md) | REST i MCP za Claude i druge alate |
| [Pravila dizajna](docs/design-rules.md) | što mora vrijediti za svaki ekran |
| [Kako je napravljeno](docs/kako-je-napravljeno.md) | redoslijed, odluke i greške |
| [Prvotni plan](PLAN.md) | što je bilo zamišljeno prije prve linije koda |

<p align="center"><sub>Napravio <a href="https://github.com/jurecerkez-code">Jure Čerkez</a>. Namirnice: ANSES CIQUAL 2020 (CC BY 4.0). Proizvodi: Open Food Facts. Slike vježbi: free-exercise-db. Provjera dizajna: Sloplint (MIT).</sub></p>
