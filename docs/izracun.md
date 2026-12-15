# Kako se računa

Sve je u `src/domain`, bez ekrana i bez baze. Brojevi u tablicama provjeravaju se testom (`test/docs.test.ts`), pa ne mogu zaostati za kodom.

## Od profila do cilja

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

## Osam programa treninga

| Šablon | Dana/tj | Rotacija | Ciljni RIR |
|---|---|---|---|
| Push / Pull / Legs | 6 | push, pull, legs, push B, pull B, legs B | 2 |
| Upper / Lower | 4 | upper A, lower A, upper B, lower B | 2 |
| Full Body | 3 | A, B, C | 2 |
| Bro Split | 5 | prsa, leđa, ramena, ruke, noge | 1 do 2 |
| Arnold Split | 6 | prsa+leđa, ramena+ruke, noge, pa B varijante | 2 |
| Mentzer Heavy Duty | 3 | prsa+leđa, noge, ramena+ruke | 0, sve do otkaza, 1 serija |
| Doma bez opreme | 2 do 3 | jedan trening za cijelo tijelo, ponavlja se | 2 |
| Jurin program | 4 | upper 1, lower, upper 2, ruke | 1 do 2 |
| Vlastiti | koliko hoćeš | slažeš sam | biraš |

Svi šabloni se mjere na isti način: tvrde serije po mišiću po tjednu, e1RM po vježbi, promjena po mjesecu. Mentzer nije poseban motor, samo najkraći raspored. 52 vježbe dolaze s opisom i slikom izvođenja iz `data/exercises.json`. Vlastiti program se slaže iz baze od 876 vježbi (`public/podaci/vjezbe.json`), koju iz free-exercise-db gradi `scripts/baza_vjezbi.py`.

## Progresija i deload

Dvostruka progresija, bez magije:

1. Puni raspon ponavljanja na istoj težini.
2. Kad sve serije dođu do vrha raspona, dodaj korak (2.5 kg velika šipka, 5 kg mašina, 2 kg bučice) i vrati se na dno raspona.
3. Ako sve serije padnu ispod raspona do otkaza, skini 5% i vrati se na dno.
4. Ako je ostalo 3 ili više ponavljanja u rezervi, težina je premala, ide gore prije nego se raspon popuni.

Tijelo bez težine napreduje po ponavljanjima. Deload se predlaže kad su zadnja tri treninga blizu otkaza i e1RM stoji. To je jedina automatika, sve ostalo korisnik potvrđuje.

## Izvještaj

Isti izračun radi za tjedan i za mjesec (`src/domain/izvjestaj.ts` i `src/domain/napredak.ts`).

**Napredak po vježbi.** Treninzi u razdoblju se podijele na prvu i drugu polovicu. Iz svake se uzme set s najvećom procjenom maksimuma (Epley: `kg * (1 + ponavljanja / 30)`), a vježba bez utega se mjeri ponavljanjima. Zadnji trening do 35 dana prije razdoblja ulazi kao početna točka, pa i tjedan ima s čim usporediti.

| Stanje | Kad |
|---|---|
| Raste | pomak od bar 2 posto |
| Stoji | pomak manji od 2 posto |
| Pada | pad od bar 2 posto, uz najmanje tri treninga |
| Prerano | jedan trening, ili dva bez napretka |

**Što ispraviti.** Najviše tri stavke, ovim redom:

1. manje od 80 posto planiranih treninga
2. kalorije više od 8 posto ispod cilja, proteini ispod cilja bar 40 posto dana, a u mršavljenju i kalorije iznad cilja
3. san prosječno ispod 7 h, ili pola noći ispod 7 h
4. ista kilaža iako su sve serije već bile na vrhu raspona
5. težina koja ne prati režim
6. mršavljenje u kojem više od pola vježbi ne raste
7. vježbe koje padaju

Hrana i san se ocjenjuju tek kad su zapisani bar pola dana razdoblja. Tekući mjesec se mjeri do danas, a novi korisnik od prvog zapisa.

## Nutrijenti

36 nutrijenata: energija, makro, 13 vitamina, 11 minerala. Referentne vrijednosti iz Uredbe EU 1169/2011, dodatak XIII. Svaki nutrijent nosi USDA broj da se baza namirnica može puniti bez ručnog mapiranja.

Ciljevi su po danu i mogu se nadjačati po nutrijentu. Ako želiš 4000 IU vitamina D dnevno, to je tvoj broj, ne EU referenca.
