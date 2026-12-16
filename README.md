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
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/verzija-0.12-005ccc" alt="Verzija 0.12"></a>
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs" alt="Next.js 16">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/Supabase-Postgres-3ecf8e?logo=supabase&logoColor=white" alt="Supabase Postgres">
</p>

<p align="center">
  <a href="https://forma-five-beryl.vercel.app"><b>Otvori Formu</b></a> ·
  <a href="#pokreni-s-demo-podacima">Pokreni demo</a> ·
  <a href="#verzije">Verzije</a> ·
  <a href="#što-ima">Što ima</a> ·
  <a href="#čega-nema">Čega nema</a> ·
  <a href="#dokumentacija">Dokumentacija</a>
</p>

Forma je osobna aplikacija za trening, hranu i san. Upišeš serije i obroke, Fitbit donese san i puls, a Forma izračuna ciljeve, predloži kilažu za sljedeći trening i na kraju mjeseca pokaže što se pomaklo. Radi i bez mreže, na hrvatskom i engleskom. Svatko vidi samo svoje podatke.

<sub>In English: Forma is a personal training, food and sleep tracker that works offline. Run <code>npm ci && npm run demo</code> to try it with made up data, no keys needed.</sub>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/forma-dark.gif">
    <img src="docs/images/forma-light.gif" alt="Forma u pokretu: pregled dana, set s odmorom, obrok upisan rečenicom i napredak po vježbi" width="300">
  </picture>
  <br><sub>Dan, trening, obrok upisan rečenicom i mjesečni napredak. Podaci su izmišljeni.</sub>
</p>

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
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/hrana-dark.png"><img src="docs/images/hrana-light.png" alt="Hrana: makronutrijenti prema cilju, popis pojedenog i gumb Dodaj hranu" width="260"></picture>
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

## Verzije

Od prvog izračuna 5.12.2026. do aplikacije koju CI provjerava na računalu, Androidu i iPhoneu. Što je točno donijela svaka verzija piše u [CHANGELOG.md](CHANGELOG.md), a broj u tablici otvara kod točno kakav je tada bio.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/razvoj-dark.svg">
    <img src="docs/images/razvoj-light.svg" alt="Broj automatskih testova po verziji, od 87 u verziji 0.1 do 338 u verziji 0.12" width="100%">
  </picture>
</p>

| Verzija | Datum | Najvažnije |
|---|---|---|
| **[0.12](https://github.com/jurecerkez-code/forma/tree/b218201)** Hrana pri ruci | 16.12.2026. | pojedeno odmah ispod cilja, dodavanje hrane uvijek na dodir |
| **[0.11](https://github.com/jurecerkez-code/forma/tree/b06fec3)** Točnije i na iPhoneu | 16.12.2026. | set bez brojki ne prolazi, obrisana hrana se može vratiti, testovi na tri uređaja |
| **[0.10](https://github.com/jurecerkez-code/forma/tree/46446f3)** Izvještaj i 876 vježbi | 15.12.2026. | mjesečni napredak po vježbi, što ispraviti, slaganje vlastitog programa iz baze |
| **[0.9](https://github.com/jurecerkez-code/forma/tree/447fd69)** Dva jezika i vlastita jela | 13.12.2026. | hrvatski i engleski, obrok opisan rečenicom |
| **[0.8](https://github.com/jurecerkez-code/forma/tree/b3b82d8)** Brža hrana i navike | 13.12.2026. | komadi i mililitri, prošli dani, voda, program za doma |
| **[0.7](https://github.com/jurecerkez-code/forma/tree/d3b1ac7)** Novi izgled | 07.12.2026. | redizajn u iOS smjeru, svijetla i tamna tema |
| **[0.6](https://github.com/jurecerkez-code/forma/tree/82ddbb1)** Privatno i točno | 07.12.2026. | barkod kamerom, vitamini i minerali, bez dijeljenja podataka |
| **[0.5](https://github.com/jurecerkez-code/forma/tree/dc8593b)** Bez mreže | 06.12.2026. | trening radi bez interneta, sat treninga |
| **[0.4](https://github.com/jurecerkez-code/forma/tree/701b714)** Fitbit i AI | 05.12.2026. | san, puls i zone s Fitbita, pristup za AI alate |
| **[0.3](https://github.com/jurecerkez-code/forma/tree/d2c0b4c)** Račun | 05.12.2026. | sinkronizacija, profil i ciljevi |
| **[0.2](https://github.com/jurecerkez-code/forma/tree/b51c8f7)** Prvi ekrani | 05.12.2026. | trening, hrana, kalendar i check-in |
| **[0.1](https://github.com/jurecerkez-code/forma/tree/9d59473)** Motor | 05.12.2026. | kalorije, programi i progresija, još bez ekrana |

## Što ima

| Dio | Stanje | Od | Što uključuje |
|---|:---:|:---:|---|
| Trening | ✅ | 0.2 | osam gotovih programa, vlastiti iz baze od 876 vježbi s animacijom, progresija, rekordi |
| Hrana | ✅ | 0.2 | 3.096 namirnica, barkod, vlastita jela, opis obroka rečenicom, 36 nutrijenata |
| Fitbit | ✅ | 0.4 | san, HRV, puls, zone, koraci i treninzi preko Google Healtha |
| AI pristup | ✅ | 0.4 | REST i MCP, samo čitanje |
| Rad bez mreže | ✅ | 0.5 | trening, hrana, check-in i slike vježbi |
| Privatnost | ✅ | 0.6 | bez dijeljenja, preuzimanje svih podataka i brisanje računa |
| Hrvatski i engleski | 🟡 | 0.9 | svi ekrani i namirnice, a upute za vježbe samo na engleskom |
| Izvještaj | ✅ | 0.10 | tjedan i mjesec, napredak po vježbi, što ispraviti, PDF |

## Čega nema

| | Što | Zašto ili kada |
|:---:|---|---|
| 🔜 | Galaxy Watch, Apple Watch, Garmin, Whoop i Oura | sljedeći veći korak, svaki sat traži svoju vezu |
| 🟡 | Trajna veza s Fitbitom | dok je Google aplikacija u testnom statusu, vezu treba obnoviti svakih 7 dana |
| 🟡 | Potvrda na pravom iPhoneu | CI koristi WebKit, isti motor kao Safari, ali ne i pravi uređaj |
| 🚫 | Dijeljenje s drugim ljudima | uklonjeno u 0.6, svatko vidi samo svoje |
| 🚫 | AI koji mijenja zapise | AI može samo čitati |
| 🚫 | Pretplata i oglasi | Forma nije komercijalna |

<sub>✅ gotovo &nbsp; 🟡 djelomično &nbsp; 🔜 slijedi &nbsp; 🚫 namjerno nema</sub>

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
| [Verzije](CHANGELOG.md) | što je donijela svaka verzija |
| [Kako je napravljeno](docs/kako-je-napravljeno.md) | redoslijed, odluke i greške |
| [Prvotni plan](PLAN.md) | što je bilo zamišljeno prije prve linije koda |

<p align="center"><sub>Napravio <a href="https://github.com/jurecerkez-code">Jure Čerkez</a>. Namirnice: ANSES CIQUAL 2020 (CC BY 4.0). Proizvodi: Open Food Facts. Slike vježbi: free-exercise-db. Provjera dizajna: Sloplint (MIT).</sub></p>
