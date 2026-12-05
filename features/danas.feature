Feature: Ekran danas
  Kao Jure koji reže
  želim vidjeti cilj za dan treninga i cijeli tjedan
  da znam što jesti danas.

  Scenario: Cilj za dan treninga dolazi iz motora
    Given je demo profil i četiri treninga tjedno
    When otvorim ekran danas
    Then naslov kaže "Danas, trening"
    And veliki broj je 2398
    And makro red ima proteine, ugljikohidrate i masti
    And tjedan ima sedam stupaca

  Scenario: Tjedan pokazuje prosjek, ne samo današnji cilj
    When otvorim ekran danas
    Then je prosjek tjedna 2220
