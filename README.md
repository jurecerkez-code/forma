<div align="center">
  <img src="docs/images/hero.png" alt="Forma: kalorije, makro i mikro nutrijenti, treninzi i progressive overload, tri režima, šest šablona treninga" width="100%">
</div>

<p align="center">
  <a href="https://github.com/jurecerkez-code/forma/actions/workflows/ci.yml"><img src="https://github.com/jurecerkez-code/forma/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/testovi-91%20prolaze-2f5d46" alt="91 testova">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/nutrijenata-36-b4471f" alt="36 nutrijenata">
  <img src="https://img.shields.io/badge/licenca-privatno-6f6a5e" alt="Privatno">
</p>

<h3 align="center">Kalorije, makro i mikro nutrijenti, treninzi i napredak po mjesecima. Za mene, Tinu i rodbinu.</h3>

<p align="center">
  Domena prvo, UI na nju. Motor je gotov i pokriven testovima, prvi ekran stoji na njemu.
  <br>
  <a href="#što-danas-radi">Što radi</a> ·
  <a href="PLAN.md">Plan</a> ·
  <a href="docs/design-rules.md">Pravila dizajna</a> ·
  <a href="#brzi-start">Brzi start</a>
</p>

<p align="center">
  <b>Živo:</b> <a href="https://forma-five-beryl.vercel.app">forma-five-beryl.vercel.app</a>
</p>

<div align="center">
  <img src="docs/images/danas.png" alt="Ekran danas: cilj za dan treninga, makro i tjedan" width="360">
</div>

---

## Sadržaj

1. [Zašto](#zašto)
2. [Što danas radi](#što-danas-radi)
3. [Tri režima](#tri-režima)
4. [Šest šablona treninga](#šest-šablona-treninga)
5. [Kako se računa](#kako-se-računa)
6. [Progresija i deload](#progresija-i-deload)
7. [Nutrijenti](#nutrijenti)
8. [Brzi start](#brzi-start)
9. [Struktura repoa](#struktura-repoa)
10. [Gate za dizajn](#gate-za-dizajn)
11. [Što je sljedeće](#što-je-sljedeće)

---

## Zašto

Trener koji mi je vodio prehranu i trening košta mjesečno, a sve što radi svodi se na pet formula i jednu tablicu. Kahunas to naplaćuje kao proizvod. Forma je isti posao, bez pretplate i bez tuđeg mišljenja o tome što bih trebao raditi.

Dvije stvari me zanimaju: da brojevi budu točni i da se vide kroz vrijeme. Zato prvo gradim motor koji se može dokazati testovima, a ekran dolazi na vrh kad motor drži.

---

## Što danas radi

| Modul | Što radi | Fajl |
|---|---|---|
| Kalorije | Mifflin-St Jeor i Katch-McArdle, šest razina aktivnosti, ciljni tjedni tempo | `src/domain/tdee.ts` |
| Režimi | cut, maintain, gain_muscle, svaki s odvojenim danom treninga i odmora | `src/domain/regimes.ts` |
| Vlastiti plan | tvoj postotak cilja, tvoj protein po kg, tvoj udio ugljikohidrata | `src/domain/regimes.ts` |
| Hrana | namirnice, obroci, dnevni zbroj makra i mikra | `src/domain/food.ts` |
| Nutrijenti | 36 nutrijenata s EU referentnim vrijednostima | `src/domain/nutrients.ts` |
| Trening | vježbe, serije, RIR, e1RM, tonnage | `src/domain/training.ts` |
| Šabloni | PPL, Upper/Lower, Full Body, Bro Split, Arnold, Mentzer Heavy Duty, custom | `src/domain/programs.ts` |
| Progresija | dvostruka progresija, autoregulacija po RIR-u, mjesečna provjera, deload | `src/domain/progression.ts` |
| Metrike | trend težine, readiness iz HRV-a, pulsa i sna, adherencija, nizovi navika | `src/domain/metrics.ts` |

87 testova u 8 fajlova. Nijedan test ne dira mrežu, bazu ni sistemski sat. Datumi se ubacuju, ne čitaju.

---

## Tri režima

Šablon: muško, 28 godina, 180 cm, 80 kg, umjereno aktivan, 4 treninga tjedno. Ovo su stvarni brojevi iz koda, ne procjena.

| Režim | Dan | kcal | Protein | Ugljikohidrati | Masti |
|---|---|---|---|---|---|
| cut | trening | **2398** | 176 | 180 | 108 |
| cut | odmor | **1983** | 176 | 74 | 109 |
| maintain | trening | **2997** | 144 | 337 | 119 |
| maintain | odmor | **2479** | 144 | 217 | 115 |
| gain_muscle | trening | **3296** | 160 | 453 | 94 |
| gain_muscle | odmor | **2727** | 160 | 307 | 95 |

Dan treninga nosi 8% više kalorija, dan odmora vraća razliku. Tjedan ostaje na kalorijama režima: kod cuta to je 2220 kcal prosječno, i poklapa se do decimale.

Režim nosi i provjeru obećanja. Iz kalorija se računa očekivana promjena težine po tjednu i uspoređuje s pojasom režima. Ako šablon na tvoje tijelo ne drži ono što obećava, vidi se prije nego što ga odabereš.

Sva tri su šabloni. Ako želiš -0.3 kg tjedno, 2.4 g proteina po kg i 35% ugljikohidrata, to je vlastiti plan i računa se istim putem.

---

## Šest šablona treninga

| Šablon | Dana/tj | Rotacija | Ciljni RIR |
|---|---|---|---|
| Push / Pull / Legs | 6 | push, pull, legs, push B, pull B, legs B | 2 |
| Upper / Lower | 4 | upper A, lower A, upper B, lower B | 2 |
| Full Body | 3 | A, B, C | 2 |
| Bro Split | 5 | prsa, leđa, ramena, ruke, noge | 1 do 2 |
| Arnold Split | 6 | prsa+leđa, ramena+ruke, noge, pa B varijante | 2 |
| Mentzer Heavy Duty | 3 | prsa+leđa, noge, ramena+ruke | 0, sve do otkaza, 1 serija |
| Vlastiti | koliko hoćeš | slažeš sam | biraš |

Svi šabloni se mjere na isti način: tvrde serije po mišiću po tjednu, e1RM po vježbi, promjena po mjesecu. Mentzer nije poseban motor, samo najkraći raspored.

---

## Kako se računa

```mermaid
flowchart TD
    P["Profil: spol, godine, visina, težina, aktivnost, postotak masti"] --> TDEE["TDEE: Mifflin-St Jeor ili Katch-McArdle"]
    TDEE --> R["Režim: cut, maintain, gain_muscle"]
    R --> D["Dan: trening ili odmor"]
    D --> M["Makro: protein po kg, ugljikohidrati po udjelu, mast ostatak"]
    M --> C["Dnevni ciljevi, spremni za praćenje"]

    P2["Tjelesna težina po danu"] --> T["Trend i tjedni prosjek"]
    T --> ADJ["Korekcija kalorija za sljedeći tjedan"]

    S["Serija: težina, ponavljanja, RIR"] --> E["e1RM i tonnage"]
    E --> V["Tjedni volumen po mišiću"]
    E --> MO["Mjesečna provjera: raste, stoji, pada"]
    MO --> DL["Prijedlog deloada"]
```

Mast je uvijek ostatak kalorija nakon proteina i ugljikohidrata, nikad ispod 0.6 g/kg. Protein se ne diže iznad 2.6 g/kg jer iznad toga nema dokazanog efekta.

---

## Progresija i deload

Dvostruka progresija, bez magije:

1. Puni raspon ponavljanja na istoj težini.
2. Kad sve serije dođu do vrha raspona, dodaj korak (2.5 kg velika šipka, 5 kg mašina, 2 kg bučice) i vrati se na dno raspona.
3. Ako sve serije padnu ispod raspona do otkaza, skini 5% i vrati se na dno.
4. Ako je ostalo 3 ili više ponavljanja u rezervi, težina je premala, ide gore prije nego se raspon popuni.

Tijelo bez težine napreduje po ponavljanjima. Deload se predlaže kad su zadnja tri treninga blizu otkaza i e1RM stoji. To je jedina automatika, sve ostalo korisnik potvrđuje.

---

## Nutrijenti

36 nutrijenata: energija, makro, 13 vitamina, 11 minerala. Referentne vrijednosti iz Uredbe EU 1169/2011, dodatak XIII. Svaki nutrijent nosi USDA broj da se baza namirnica može puniti bez ručnog mapiranja.

Ciljevi su po danu i mogu se nadjačati po nutrijentu. Ako želiš 4000 IU vitamina D dnevno, to je tvoj broj, ne EU referenca.

---

## Brzi start

```bash
git clone https://github.com/jurecerkez-code/forma.git
cd forma
npm ci
npm test
npm run typecheck
npm run dev
```

Živo: https://forma-five-beryl.vercel.app

Što se može kliknuti:

- `/` Danas: obujam treninga, težina i kalorije za današnji dan.
- `/treniraj` Trening: dan iz programa, vježbe sa slikama izvođenja, unos kg i ponavljanja po seriji, obujam se zbraja.
- `/kalendar` Kalendar: mjesec s oznakama za trening, check-in i hranu, detalj po danu.
- `/checkin` Check-in: težina, struk, ruka, noga i tri slike (prednja, strana, otraga).
- `/hrana` Hrana: obroci i zbroj prema cilju iz motora.
- `/login` Google prijava.

Zapis se drži u pregledu na uređaju (`localStorage`), a Google prijava ga kasnije veže na račun.

`npm run dev` diže ekran na `localhost:3000`. `npm run build` mora proći prije svakog commita, isto kao testovi.

Scenariji ponašanja su u `features/`, a vrte se nad pravim buildom:

```bash
npm run bdd
```

Shema baze je u `src/db/schema.ts` (Drizzle, sve tablice u semi `forma`), migracija se generira lokalno:

```bash
npm run db:generate
```

Slika za README se regenerira skriptom, ne rukom:

```bash
npm run hero
```

---

## Struktura repoa

```
forma/
├─ src/domain/          motor, bez UI-a i bez baze
│  ├─ tdee.ts           kalorije i aktivnost
│  ├─ regimes.ts        tri režima plus vlastiti plan
│  ├─ food.ts           namirnice i obroci
│  ├─ nutrients.ts      36 nutrijenata s EU referencama
│  ├─ training.ts       vježbe, serije, e1RM
│  ├─ programs.ts       šest šablona plus custom
│  ├─ progression.ts    dvostruka progresija, RIR, deload
│  ├─ metrics.ts        težina, readiness, adherencija
│  └─ dates.ts          tjedni i mjeseci, bez sistemskog sata
├─ test/                87 testova
├─ docs/
│  ├─ design-rules.md   pravila koja se provjeravaju prije svakog UI PR-a
│  └─ images/           hero i figure
├─ tools/
│  ├─ make-hero.mjs     generira hero iz HTML-a
│  └─ sloplint.mjs      gate za dizajn, MIT
└─ PLAN.md              plan i obrazloženja
```

---

## Gate za dizajn

UI se ne piše dok ne prođe pravila iz `docs/design-rules.md`. Kratko: tokeni za sve boje i fontove, tap target 44 px, focus vidljiv, bez ljubičastih gradijenata i bez izmišljenih metrika.

```bash
npm run design:check
```

`FAIL` se popravlja. `REFLEX` se popravlja ili odbacuje s razlogom u opisu PR-a.

---

## Što je sljedeće

- [x] Motor kalorija, tri režima, dan treninga i odmor
- [x] 36 nutrijenata s EU referencama
- [x] Šest šablona treninga i vlastiti raspored
- [x] Dvostruka progresija, RIR, mjesečna provjera, deload
- [x] Next.js 15, Tailwind 4, ekran danas s pravim brojevima iz motora
- [ ] Baza namirnica iz USDA
- [ ] Supabase projekt i prve tablice
- [ ] Onboarding profila, unos hrane, trening, izvještaj
- [ ] Sinkronizacija s Google Health za Fitbit Air
- [ ] Tjedni i mjesečni izvještaj kao PDF

---

<p align="center">
  <sub>Napravio Jure Čerkez. Motor je TypeScript bez frameworka, UI dolazi na Next.js. Sloplint je MIT, autori Hallmark.</sub>
</p>
