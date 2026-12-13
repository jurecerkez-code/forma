import type { Jezik } from '@/src/domain/jezik';

// Svi tekstovi sucelja po jeziku. Engleski mora imati svaki kljuc koji ima
// hrvatski (test/jezik.test.ts), pa prijevod ne moze tiho izostati.

const hr = {
  nav: {
    glavna: 'Glavna',
    danas: 'Danas',
    trening: 'Trening',
    hrana: 'Hrana',
    checkin: 'Check-in',
    kardio: 'Kardio',
    kalendar: 'Kalendar',
    izvjestaj: 'Izvještaj',
    profil: 'Profil',
    vise: 'Više',
  },
  sinkronizacija: {
    nijeSpremljen: (n: number) => (n === 1 ? '1 dan nije spremljen' : `${n} dana nije spremljeno`),
    saljem: (n: number) => `šaljem ${n}`,
    bezMrezeCeka: (n: number) => `bez mreže, čeka ${n}`,
    bezMreze: 'bez mreže',
    spremljeno: 'spremljeno',
    samoNaUredaju: 'samo na uređaju',
  },
  odjava: {
    odjava: 'Odjava',
    odjavljujem: 'Odjavljujem',
    cekaNaRacun: (n: number) => (n === 1 ? '1 dan još nije na računu.' : `${n} dana još nisu na računu.`),
    briseSUredaja: 'Odjava ih briše s ovog uređaja.',
    ostani: 'Ostani prijavljen',
    svejedno: 'Odjavi se svejedno',
  },
  jezik: {
    naslov: 'Jezik',
    oznaka: 'Jezik aplikacije',
    hr: 'Hrvatski',
    en: 'English',
    opis: 'Pamti se na računu, pa vrijedi na svakom uređaju.',
    spremljeno: 'Jezik je promijenjen.',
  },
  prijava: {
    naslovStranice: 'Prijava · Forma',
    uvod: 'Hrana, trening i oporavak na jednom mjestu. Tvoje podatke vidiš samo ti.',
    hranaNaslov: 'Hrana',
    hranaOpis: 'Skeniraš barkod ili nađeš namirnicu, vidiš kalorije, makro i vitamine.',
    treningNaslov: 'Trening',
    treningOpis: 'Program po danima, prijedlog težine i odmor između setova. Radi bez mreže.',
    oporavakNaslov: 'Oporavak',
    oporavakOpis: 'S Fitbitom spremnost iz sna, HRV-a i pulsa, plus kardio zone.',
    obrisano: 'Račun i svi podaci su obrisani.',
    google: 'Nastavi s Google računom',
    nijeKrenula: (g: string) => `Prijava nije krenula: ${g}. Pokušaj ponovno.`,
    googleRadi: 'Otvaram Google',
    napomena: 'Od Googlea uzimamo samo ime i e-mail. Ništa se ne objavljuje i nitko drugi ne vidi tvoje podatke.',
    privatnost: 'Privatnost',
  },
};

export type Poruke = typeof hr;

const en: Poruke = {
  nav: {
    glavna: 'Main',
    danas: 'Today',
    trening: 'Training',
    hrana: 'Food',
    checkin: 'Check-in',
    kardio: 'Cardio',
    kalendar: 'Calendar',
    izvjestaj: 'Report',
    profil: 'Profile',
    vise: 'More',
  },
  sinkronizacija: {
    nijeSpremljen: (n) => (n === 1 ? '1 day not saved' : `${n} days not saved`),
    saljem: (n) => `sending ${n}`,
    bezMrezeCeka: (n) => `offline, ${n} waiting`,
    bezMreze: 'offline',
    spremljeno: 'saved',
    samoNaUredaju: 'on this device only',
  },
  odjava: {
    odjava: 'Sign out',
    odjavljujem: 'Signing out',
    cekaNaRacun: (n) => (n === 1 ? '1 day is not on your account yet.' : `${n} days are not on your account yet.`),
    briseSUredaja: 'Signing out deletes them from this device.',
    ostani: 'Stay signed in',
    svejedno: 'Sign out anyway',
  },
  jezik: {
    naslov: 'Language',
    oznaka: 'App language',
    hr: 'Hrvatski',
    en: 'English',
    opis: 'Saved to your account, so it applies on every device.',
    spremljeno: 'Language changed.',
  },
  prijava: {
    naslovStranice: 'Sign in · Forma',
    uvod: 'Food, training and recovery in one place. Only you can see your data.',
    hranaNaslov: 'Food',
    hranaOpis: 'Scan a barcode or find a food and see calories, macros and vitamins.',
    treningNaslov: 'Training',
    treningOpis: 'A program by day, a suggested weight and rest between sets. Works offline.',
    oporavakNaslov: 'Recovery',
    oporavakOpis: 'With Fitbit: readiness from sleep, HRV and pulse, plus cardio zones.',
    obrisano: 'Your account and all data have been deleted.',
    google: 'Continue with your Google account',
    nijeKrenula: (g) => `Sign in did not start: ${g}. Try again.`,
    googleRadi: 'Opening Google',
    napomena: 'From Google we take only your name and email. Nothing is published and nobody else sees your data.',
    privatnost: 'Privacy',
  },
};

export function poruke(j: Jezik): Poruke {
  return j === 'en' ? en : hr;
}
