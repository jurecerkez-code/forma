Feature: Forma radi od prijave do odjave
  Kao korisnik Forme
  želim da prijava, profil, zapis i odjava rade zajedno
  da su brojevi moji i da ostaju samo moji.

  Scenario: Novi račun prolazi tri koraka i dolazi na Danas
    Given sam prijavljen s praznim profilom
    When otvorim "/"
    Then sam na "/dobrodosli"
    When upišem tijelo: žensko, 30 godina, 168 cm, 61 kg
    And odaberem cilj "Održavanje" i 3 treninga tjedno
    And spremim profil
    Then vidim ciljeve za dan treninga i odmora
    When otvorim "/"
    Then naslov kaže "Bok, Ana"

  Scenario: Obrok upisan na Hrani vidi se na Danas i ide na račun
    Given sam prijavljen s punim profilom
    When na Hrani ručno upišem "Jogurt" od 150 kcal
    And otvorim "/"
    Then Danas pokazuje 150 pojedenih kcal
    And današnja hrana je poslana na račun

  Scenario: Slučajno pokrenut trening može se obrisati
    Given sam prijavljen s punim profilom
    When na Treningu slučajno pokrenem i završim trening
    And obrišem taj trening
    Then trening nije zapisan ni nakon ponovnog otvaranja

  Scenario: Hrana se može upisati i za prošli dan
    Given sam prijavljen s punim profilom
    When na Hrani se vratim na jučer i ručno upišem "Sarma" od 400 kcal
    Then jučerašnja hrana je poslana na račun

  Scenario: Namirnica iz baze nosi vitamine i minerale
    Given sam prijavljen s punim profilom
    When na Hrani potražim "zobene" i dodam 60 g prvog rezultata
    Then u Pojedenom piše "60 g"
    And vidim vitamine i minerale dana
    And današnja hrana na računu ima grame i nutrijente

  Scenario: Hrana se upisuje po komadu i u mililitrima, s tablicom i zbrojem
    Given sam prijavljen s punim profilom
    When na Hrani dodam "Jaje, sirovo" kao "srednje jaje (51 g)" u količini "1"
    And na Hrani dodam "Banana" kao "velika banana (136 g)" u količini "1"
    And na Hrani dodam "Mlijeko, polumasno" kao "ml" u količini "250"
    Then u Pojedenom piše "1 srednje jaje (51 g)"
    And u Pojedenom piše "1 velika banana (136 g)"
    And u Pojedenom piše "250 ml"
    And u tablici Pojedeno ukupno piše 314 kcal

  Scenario: Proizvod s barkodom nađe se u Open Food Factsu
    Given sam prijavljen s punim profilom
    When na Hrani otvorim skener i upišem barkod "3850000000015"
    Then piše "Pronađeno: Mljekara Primjer Jogurt 2,8 % m.m."
    When dodam 150 g
    Then u Pojedenom piše "Mljekara Primjer Jogurt"

  Scenario: Proizvod kojeg nema u bazi upiše se s deklaracije
    Given sam prijavljen s punim profilom
    When na Hrani otvorim skener i upišem barkod "4006381333931"
    And s deklaracije upišem "Domaći ajvar" od 90 kcal
    And dodam 50 g
    Then u Pojedenom piše "Domaći ajvar"
    And na računu je moj proizvod "4006381333931"

  Scenario: Dijeljenja s drugim ljudima više nema
    Given sam prijavljen s punim profilom
    When otvorim "/ljudi"
    Then sam na "/profil"
    And na stranici ne piše "Dijeljenje"

  Scenario: Odjava briše zapise s uređaja
    Given sam prijavljen s punim profilom
    And na uređaju postoji zapis hrane
    When se odjavim na Profilu
    Then sam na "/login"
    And na uređaju nema Forminih zapisa

  Scenario: Svi podaci se mogu preuzeti, a račun obrisati
    Given sam prijavljen s punim profilom
    When preuzmem sve podatke s Profila
    Then datoteka ima moj profil
    When na Profilu obrišem račun upisom "obrisi"
    Then sam na "/login"
    And piše "Račun i svi podaci su obrisani."
    And račun je obrisan na serveru
    And na uređaju nema Forminih zapisa

  Scenario: Trening nudi sljedeći dan i težinu, kvačica pokreće odmor
    Given sam prijavljen s punim profilom
    And jučer sam odradio Push A s Bench Pressom 3 x 60 kg x 8
    When otvorim "/treniraj"
    Then odabran je dan "Pull A"
    When odaberem dan "Push A" i otvorim "Bench Press"
    Then prijedlog za danas je "62,5 kg"
    When označim prvi set gotovim
    Then prvi set ima 62,5 kg i 6 ponavljanja
    And teče odmor između setova

  Scenario: Kvačica na praznom setu traži brojke, pa set ne može biti gotov bez podataka
    Given sam prijavljen s punim profilom
    When otvorim "/treniraj"
    And odaberem dan "Push A" i otvorim "Bench Press"
    And dodirnem kvačicu seta 1
    Then set 1 nije gotov i piše "Set 1: prvo upiši kilažu i ponavljanja. Bez utega upiši 0."
    When u set 1 upišem 60 kg i 8 ponavljanja
    And dodirnem kvačicu seta 1
    And dodirnem kvačicu seta 2
    Then set 2 je gotov sa 60 kg i 8 ponavljanja
    When obrišem ponavljanja seta 2
    Then set 2 nije gotov i piše "Set 2: prvo upiši ponavljanja."

  Scenario: Slučajno obrisana namirnica vrati se na isto mjesto
    Given sam prijavljen s punim profilom
    When na Hrani ručno upišem "Jogurt" od 150 kcal
    And na Hrani ručno upišem "Sarma" od 1400 kcal
    And obrišem "Jogurt" iz Pojedenog
    Then u Pojedenom su redom "Sarma"
    When dodirnem Vrati
    Then u Pojedenom su redom "Jogurt, Sarma"
    And na računu su danas redom "Jogurt, Sarma"
    And ukupno za dan piše "1.550"

  Scenario: Pojedeno je odmah ispod cilja, a dodavanje uvijek pri ruci
    Given sam prijavljen s punim profilom
    When na Hrani ručno upišem "Jogurt" od 150 kcal
    Then Pojedeno je odmah ispod cilja
    And gumb Dodaj hranu je na ekranu i na vrhu i na dnu stranice

  Scenario: S Danas se ide ravno na upis, a započet opis ne nestane
    Given sam prijavljen s punim profilom
    When na Danas dodirnem Upiši obrok
    Then otvorena je ploča za upis hrane
    When počnem opis "dva jaja" pa zatvorim i opet otvorim ploču
    Then opis je i dalje "dva jaja"

  @telefon @tipkovnica
  Scenario: Izbornik Više radi i tipkovnicom
    Given sam prijavljen s punim profilom
    When otvorim "/"
    And tipkovnicom otvorim izbornik Više
    Then fokus je na "Kardio"
    When pritisnem Escape
    Then izbornik Više je zatvoren i fokus je na njegovom gumbu

  @telefon
  Scenario: Iz izbornika Više dođe se do izvještaja
    Given sam prijavljen s punim profilom
    When otvorim "/"
    And u izborniku Više dodirnem "Izvještaj"
    Then sam na "/izvjestaj"

  Scenario: Svi ekrani su pristupačni u svijetloj i tamnoj temi
    Given sam prijavljen s punim profilom
    When na Hrani ručno upišem "Jogurt" od 150 kcal
    Then svi ekrani prolaze WCAG 2.2 AA
    And gumbi na Hrani imaju najmanje 44 px

  @https
  Scenario: Jezik se bira već na prijavi
    When na prijavi izaberem engleski
    Then prijava je na engleskom

  @https
  Scenario: Jezik se mijenja u Profilu i pamti na računu
    Given sam prijavljen s punim profilom
    When u Profilu izaberem engleski
    Then jezik je spremljen na računu i izbornik je na engleskom

  Scenario: Trening doma bez opreme ima slike za svaku vježbu
    Given sam prijavljen s punim profilom
    When na Treningu izaberem program "Doma bez opreme"
    Then program ima 7 vježbi i prva je "Push-Up"
    When otvorim prvu vježbu
    Then vidim obje slike izvođenja

  Scenario: Jurin program ima četiri dana i slike za nove vježbe
    Given sam prijavljen s punim profilom
    When na Treningu izaberem program "Jurin program"
    Then program ima 5 vježbi i prva je "Smith Machine Incline Press"
    When otvorim prvu vježbu
    Then vidim obje slike izvođenja

  Scenario: Mjesečni izvještaj pokazuje napredak po vježbi i što ispraviti
    Given sam prijavljen s punim profilom
    And prošli mjesec sam četiri puta odradio noge iz Jurinog programa
    When otvorim "/izvjestaj?mjesec=prosli"
    Then u napretku za "Romanian Deadlift" piše "Raste" i "Na početku 60 kg x 10, sada 65 kg x 10"
    And u napretku za "Leg Press" piše "Stoji" i "Najteže 100 kg"
    And pod Što ispraviti piše "Leg Press: sve serije su bile na vrhu raspona"

  Scenario: Voda se dodaje na Danas i ide na račun
    Given sam prijavljen s punim profilom
    When na Danas dodam dvije čaše vode
    Then voda je poslana na račun kao dio hrane

  Scenario: Trening radi bez mreže, s dvije slike po vježbi
    Given sam prijavljen s punim profilom
    And Forma je jednom otvorena s mrežom
    When ostanem bez mreže i otvorim "/treniraj"
    And otvorim prvu vježbu
    Then vidim obje slike izvođenja

  Scenario: Vlastiti program ostaje na računu i nakon odjave
    Given sam prijavljen s punim profilom
    When složim vlastiti program s danom "Noge doma" i spremim ga
    And se odjavim na Profilu
    And se ponovno prijavim
    And otvorim "/treniraj/vlastiti"
    Then vidim dan "Noge doma"

  Scenario: Vlastiti trening se složi iz baze vježbi i ima slike i bez mreže
    Given sam prijavljen s punim profilom
    When u vlastiti program iz baze dodam "Arnold Dumbbell Press" tražeći "arnold" i "Push-Up" tražeći "sklek"
    And na Treningu izaberem program "Vlastiti"
    Then program ima 2 vježbi i prva je "Arnold Dumbbell Press"
    And slike vježbe "Arnold_Dumbbell_Press" su spremljene na uređaj
    When ostanem bez mreže i otvorim "/treniraj"
    And otvorim prvu vježbu
    Then vidim obje slike izvođenja

  Scenario: Vlastiti program može krenuti od gotovog
    Given sam prijavljen s punim profilom
    When kopiram gotov program "Jurin program" u vlastiti
    Then vlastiti program ima 4 dana i vježbu "Reverse Grip Triceps Pushdown"

  Scenario: Obrok opisan rečenicom prepozna se i spremi kao jelo
    Given sam prijavljen s punim profilom
    When na Hrani opišem "napravio sam smuti od 50g zobenih i 1 srednje banane i 300ml mlijeka i 2 datulje"
    Then prepoznato je 4 namirnice, prva "Zobene pahuljice"
    When spremim jelo i dodam
    Then u Pojedenom piše "Smuti"
    And u Mojim jelima je "Smuti"
    And jelo "Smuti" je na računu s 4 sastojka

  Scenario: Što pravila ne znaju, AI pročita na zahtjev i dobije samo tekst
    Given sam prijavljen s punim profilom
    When na Hrani opišem "jogurt i šaka badema"
    And dodirnem Pitaj AI
    Then prepoznato je 2 namirnice, prva "Jogurt, prirodni"
    And AI je dobio samo tekst obroka
    When dodam sve u dan
    Then u Pojedenom piše "Bademi"

  Scenario: Jelo se složi od namirnica i doda jednim dodirom
    Given sam prijavljen s punim profilom
    When u Mojim jelima složim "Zobena kaša" od "Zobene pahuljice" 60 g i "Banana" 118 g
    And na Hrani dodam jelo "Zobena kaša"
    Then u Pojedenom piše "Zobena kaša"
