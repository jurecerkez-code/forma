# Pravila dizajna

Izvor: Nutlope/hallmark (MIT) i miqdadbadjuber/anti-slop. Puna pravila su instalirana kao Hermes skillovi `hallmark`, `antislop-ui`, `antislop-layoutmobile`, `antislop-copywriting`. Ovaj fajl je ono što se provjerava u Formi.

## Tvrdi pod, nema izuzeća

1. Svaka boja i svaki font idu kroz token na `:root`. Nijedna boja ni `font-family` van token bloka.
2. Nikad `transition: all`. Nikad animacija `width`, `height`, `top`, `left`.
3. `overflow-x: clip` na `html` i `body`.
4. Svaki interaktivni element ima `:focus-visible`, vidljiv odmah.
5. Svaka animacija ima `prefers-reduced-motion: reduce` fallback.
6. Bez izmišljenih metrika, recenzija i brojeva korisnika. Samo stvarni podaci iz baze.
7. Bez emoji ikona, bez ljubičasto-plavog gradijenta, bez kartice u kartici. Unutar kartice ide `.panel` (ispuna, bez okvira).
8. Bez male labelice iznad naslova i bez razmaknutih velikih slova za labele, tabove i navigaciju.
9. Bez dekorativnih status točkica i strelica zalijepljenih na tekst.
10. Jedna boja radnje (plava, `acc`). Boje kategorija (trening, hrana, san, srce, tijelo) samo za podatke i ikone tih kategorija, kao u Apple Healthu. Svaka kategorija ima živu boju za grafove i tamniju za tekst.
11. Radijusi po ulozi: 10 za polja i unutarnje ploče, 12 za kartice i gumbe, 16 za plutajuće ploče, kapsula za izbore.
12. Sjena samo na onome što pluta iznad sadržaja (traka odmora, izbornik Više, obavijest, gumb Dodaj hranu), i tada jedva vidljiva. Bez glow-a.
13. Mreže sa slikama koriste `minmax(0, 1fr)`, naslovi imaju `overflow-wrap: break-word`.

## Mobile prvo

14. Tap target najmanje 44 x 44 px.
15. Safe area padding za notch i home bar.
16. Visine u `dvh`, nikad `vh`.
17. Fluid tipografija kroz `clamp()`, ne fiksni px.
18. Breakpoint gdje sadržaj pukne, ne 375, 414, 768 zato što su telefoni.
19. Bez `100vh` heroja. Sekcije rastu po sadržaju.
20. Svijetlo i tamno prate postavku sustava, kao na iPhoneu. Obje teme prolaze WCAG 2.2 AA (axe u `npm run bdd` provjerava sve ekrane u obje teme).

## Prijelazi

- Miču se samo `opacity` i `transform`, na krivulji `--ease-mirno`, bez odskoka. Ulaz i izlaz idu istim putem, a izbornik raste iz svog gumba.
- `.pojava` za sadržaj koji se otvori, `.traka-odmora` i `.izbornik` za ono što pluta. Među ekranima je kratko pretapanje (`@view-transition`).
- Brisanje jedne stavke ide odmah, uz obavijest s "Vrati" (`toast` iz `sonner`). Pitanje prije brisanja ostaje za ono što se ne može vratiti: trening, dan, račun.
- Izvor: skill `apple-design` iz emilkowalski/skills (MIT).

## Sadržaj

21. Hrvatski za sve labele i rečenice, engleski za imena vježbi i kod.
22. Nigdje "Elevate your", "Take control of", "Your journey starts". Piše se ono što ekran radi.
23. Brojevi, ne pridjevi. "2636 kcal" je bolje od "personalizirani plan".
24. Datumi `dd.mm.yyyy`. Decimalni zarez u prikazu, točka u bazi.
25. Bez em i en crtica. Rečenica, pa nova rečenica.
26. Prazno stanje kaže što dalje, jednom rečenicom.
27. Greška kaže što se dogodilo i što učiniti. Bez isprike, bez "Oops".

## Komponente

Izgled je na jednom mjestu. Novi ekran se slaže od ovoga, a ne od jednokratnih klasa.

- `app/globals.css`: tokeni (svijetlo i tamno) i klase `.kartica`, `.panel`, `.popis`, `.red`, `.gumb-glavni`, `.gumb-sporedni`, `.gumb-opasni`, `.veza`, `.polje`, `.oznaka`, `.cip`, `.segment`, `.traka`, `.broj`, `.naslov`.
- `lib/ui`: React komponente nad tim klasama. `Gumb` i `GumbVeza` (varijante glavni, sporedni, opasni, tekst), `Kartica` (naslov u boji kategorije s ikonom), `Popis` i `Red`, `Podaci` i `Podatak`, `Brojka`, `Traka` i `Dijelovi`, `Prsten`, `Krivulja` (zadnjih 7 dana uz brojku), `Segment`, `Zaglavlje`, `IkonaPolje`, `BOJA` i `BOJA_ZONE`.
- `Ploca`: upis koji se digne odozdo (Dodaj hranu). Sadržaj ostaje i kad se zatvori, pa započeto ne nestane.
- `lib/Obavijesti.tsx`: obavijesti (Sonner). `lib/Nav.tsx`: izbornik Više na Radix Popoveru, koji vodi fokus i tipkovnicu.
- Ikone samo iz `lucide-react`. Varijante gumba kroz `class-variance-authority`, spajanje klasa kroz `cn` (clsx i tailwind-merge).
- Brojke u podacima idu kroz `.broj` (SF Pro Rounded na Appleovim uređajima).

## Gate prije svakog PR-a s UI-om

```
npm run design:check
```

Svaki `FAIL` se popravlja. Svaki `REFLEX` se popravlja ili odbacuje waiverom u `app/globals.css`, s razlogom. Jedini waiver je `7b`: čista bijela i crna su iOS sistemske boje (bijele kartice, crni tekst, crna pozadina u tamnom načinu zbog OLED-a).

Ručno prije mergea:

- 375 px i 1440 px širina, oba izgledaju namjerno
- tipkovnica prolazi kroz cijeli ekran
- Lighthouse mobile: performance 90 ili više, accessibility 95 ili više

`tools/sloplint.mjs` je kopija iz hallmark repoa, MIT licenca, Copyright (c) 2026 Hallmark contributors.
