# Pravila dizajna

Izvor: Nutlope/hallmark (MIT) i miqdadbadjuber/anti-slop. Puna pravila su instalirana kao Hermes skillovi `hallmark`, `antislop-ui`, `antislop-layoutmobile`, `antislop-copywriting`. Ovaj fajl je ono što se provjerava u Formi.

## Tvrdi pod, nema izuzeća

1. Svaka boja i svaki font idu kroz token na `:root`. Nijedna boja ni `font-family` van token bloka.
2. Nikad `transition: all`. Nikad animacija `width`, `height`, `top`, `left`.
3. `overflow-x: clip` na `html` i `body`.
4. Svaki interaktivni element ima `:focus-visible`, vidljiv odmah.
5. Svaka animacija ima `prefers-reduced-motion: reduce` fallback.
6. Bez izmišljenih metrika, recenzija i brojeva korisnika. Samo stvarni podaci iz baze.
7. Bez emoji ikona, bez ljubičasto-plavog gradijenta, bez kartice u kartici.
8. Bez male labelice iznad naslova i bez razmaknutih velikih slova za labele, tabove i navigaciju.
9. Bez dekorativnih status točkica i strelica zalijepljenih na tekst.
10. Jedan akcent, jedna paleta: tri boje plus neutralne.
11. Radijusi mali i dosljedni, 4, 8, 12. Ne 24 na svemu.
12. Sjene jedva vidljive ili nikakve. Bez glow-a.
13. Mreže sa slikama koriste `minmax(0, 1fr)`, naslovi imaju `overflow-wrap: break-word`.

## Mobile prvo

14. Tap target najmanje 44 x 44 px.
15. Safe area padding za notch i home bar.
16. Visine u `dvh`, nikad `vh`.
17. Fluid tipografija kroz `clamp()`, ne fiksni px.
18. Breakpoint gdje sadržaj pukne, ne 375, 414, 768 zato što su telefoni.
19. Bez `100vh` heroja. Sekcije rastu po sadržaju.
20. Svijetla neutralna tema. Bez dark modea preko cijelog ekrana bez razloga.

## Sadržaj

21. Hrvatski za sve labele i rečenice, engleski za imena vježbi i kod.
22. Nigdje "Elevate your", "Take control of", "Your journey starts". Piše se ono što ekran radi.
23. Brojevi, ne pridjevi. "2636 kcal" je bolje od "personalizirani plan".
24. Datumi `dd.mm.yyyy`. Decimalni zarez u prikazu, točka u bazi.
25. Bez em i en crtica. Rečenica, pa nova rečenica.
26. Prazno stanje kaže što dalje, jednom rečenicom.
27. Greška kaže što se dogodilo i što učiniti. Bez isprike, bez "Oops".

## Gate prije svakog PR-a s UI-om

```
node tools/sloplint.mjs src/app --stage page
```

Svaki `FAIL` se popravlja. Svaki `REFLEX` se popravlja ili odbacuje s razlogom u opisu PR-a.

Ručno prije mergea:

- 375 px i 1440 px širina, oba izgledaju namjerno
- tipkovnica prolazi kroz cijeli ekran
- Lighthouse mobile: performance 90 ili više, accessibility 95 ili više

`tools/sloplint.mjs` je kopija iz hallmark repoa, MIT licenca, Copyright (c) 2026 Hallmark contributors.
