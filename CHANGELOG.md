# Verzije

Što je koja verzija donijela, od najnovije prema prvoj. Forma je počela 5.12.2026.

Brojevi do 0.10 dodijeljeni su naknadno, 16.12.2026., prema povijesti commitova. Commit kojim je svaka verzija završila zapisan je u [docs/verzije.json](docs/verzije.json), a broj testova izmjeren je pokretanjem testova na njemu.

## 0.12 Hrana pri ruci (16.12.2026.)

**Promijenjeno**

- Pojedeno je opet odmah ispod cilja dana.
- Dodaj hranu je gumb koji je uvijek na ekranu i otvara ploču za upis. Započet upis ostaje i kad se ploča zatvori.
- Upiši obrok na Danas otvara upis izravno.

## 0.11 Točnije i na iPhoneu (16.12.2026.)

**Dodano**

- Obrisana namirnica može se vratiti jednim dodirom.
- Svi scenariji idu na računalu, Androidu i iPhoneu (WebKit), a pristupačnost se provjerava na svakom ekranu u obje teme.
- Mirni prijelazi za vježbu, odmor, izbornik i promjenu ekrana.

**Popravljeno**

- Set bez kilaže i ponavljanja više se ne može označiti gotovim. Prije ga je izvještaj tiho preskočio.
- Odjava i brisanje računa više ne ostaju visjeti u WebKitu, motoru na kojem radi Safari.
- Nakon samo jednog otvaranja stranica je bez mreže mogla ostati bez gumba koji rade.
- Izbornik Više radi i tipkovnicom.

**Promijenjeno**

- Dodaj je iznad Pojedenog, gumbi su veći i svi brojevi imaju oznaku tisućica.

## 0.10 Izvještaj i 876 vježbi (15.12.2026.)

**Dodano**

- Mjesečni izvještaj s napretkom po vježbi: raste, stoji ili pada, najbolji set na početku i sada.
- Što ispraviti: najviše tri stavke iz treninga, hrane, proteina i sna.
- Baza od 876 vježbi s pretragom na hrvatskom i engleskom, i slaganje vlastitog programa iz nje.
- Jurin program: Upper 1, Lower, Upper 2 i Ruke.
- Demo s izmišljenim podacima, jednom naredbom i bez računa.

**Popravljeno**

- Slike vlastitog programa pouzdano se spremaju za rad bez mreže.

## 0.9 Dva jezika i vlastita jela (13.12.2026.)

**Dodano**

- Hrvatski i engleski na svim ekranima. Jezik se bira pri prijavi i pamti na računu.
- Hrvatski nazivi za cijelu bazu namirnica i pretraga na oba jezika.
- Vlastita jela koja se dodaju jednim dodirom.
- Opis obroka rečenicom, tipkanjem ili diktatom, i bez mreže.
- Pitaj AI za ono što pravila ne prepoznaju. Šalje se samo tekst obroka.

## 0.8 Brža hrana i navike (13.12.2026.)

**Dodano**

- Unos po komadu i u mililitrima, i tablica s proteinima, ugljikohidratima i mastima.
- Upis hrane za prošle dane.
- Voda, proteini, koraci i san kao navike na Danas.
- Program Doma bez opreme.
- Brisanje treninga.

**Promijenjeno**

- Danas sam povuče svježe podatke s Fitbita kad se otvori.

## 0.7 Novi izgled (07.12.2026.)

**Dodano**

- Redizajn u smjeru iOS aplikacija: jedan sustav komponenti, svijetla i tamna tema.
- Tri prstena na Danas i krivulje zadnjih 7 dana.
- Javna stranica o privatnosti.

**Popravljeno**

- Prijava više ne može preusmjeriti na tuđu adresu, a odvezivanje Fitbita opoziva i Google pristup.

## 0.6 Privatno i točno (07.12.2026.)

**Dodano**

- Skener barkoda kamerom i baza od 3.096 namirnica s vitaminima i mineralima.
- Prijedlog kilaže za sljedeći trening, odmor između setova i dan programa po redu.
- Dobrodošlica u tri koraka za novi račun.
- Preuzimanje svih podataka i brisanje računa.

**Popravljeno**

- Zapisi se više ne gube: sinkronizacija ide po promjenama, a brisanje stiže i na druge uređaje.

**Maknuto**

- Dijeljenje podataka s drugim ljudima.

## 0.5 Bez mreže (06.12.2026.)

**Dodano**

- Trening i slike vježbi rade bez mreže.
- Sat treninga koji krene s prvom kvačicom.
- Prvi tjedni i mjesečni pregled.
- Ikona i dodavanje na početni zaslon.

## 0.4 Fitbit i AI (05.12.2026.)

**Dodano**

- Fitbit preko Google Healtha: san, HRV, puls, zone, koraci i treninzi.
- Spremnost izračunata iz sna, HRV-a, pulsa i tereta.
- AI pristup kroz REST i MCP s osobnim ključem, samo za čitanje.

## 0.3 Račun (05.12.2026.)

**Dodano**

- Sinkronizacija s računom, s redom čekanja za zapise bez mreže.
- Profil i ciljevi iz vlastitih brojeva.
- Vlastiti program i povijest po vježbi.
- Pravila u bazi koja čuvaju pristup podacima.

## 0.2 Prvi ekrani (05.12.2026.)

**Dodano**

- Danas, Trening, Hrana, Kalendar i Check-in s mjerama i slikama.
- 37 vježbi s prikazom izvođenja.
- Google prijava, baza i objava na Vercelu.

## 0.1 Motor (05.12.2026.)

**Dodano**

- Izračun kalorija i makronutrijenata za tri režima, zasebno za dan treninga i dan odmora.
- Šest programa treninga i pravila progresije.
- 87 testova prije prvog ekrana.
