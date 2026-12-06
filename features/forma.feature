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

  Scenario: Dijeljenja s drugim ljudima više nema
    Given sam prijavljen s punim profilom
    When otvorim "/ljudi"
    Then sam na "/nalog"
    And na stranici ne piše "Dijeljenje"

  Scenario: Odjava briše zapise s uređaja
    Given sam prijavljen s punim profilom
    And na uređaju postoji zapis hrane
    When se odjavim na Nalogu
    Then sam na "/login"
    And na uređaju nema Forminih zapisa

  Scenario: Trening radi bez mreže, s dvije slike po vježbi
    Given sam prijavljen s punim profilom
    And Forma je jednom otvorena s mrežom
    When ostanem bez mreže i otvorim "/treniraj"
    And otvorim prvu vježbu
    Then vidim obje slike izvođenja

  Scenario: Vlastiti program ostaje na računu i nakon odjave
    Given sam prijavljen s punim profilom
    When složim vlastiti program s danom "Noge doma" i spremim ga
    And se odjavim na Nalogu
    And se ponovno prijavim
    And otvorim "/treniraj/vlastiti"
    Then vidim dan "Noge doma"
