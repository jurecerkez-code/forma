import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Database, Download, Eye, KeyRound, Mail, ScanBarcode, ShieldCheck, Sparkles, Watch } from 'lucide-react';
import { Kartica, Zaglavlje, type Kategorija } from '@/lib/ui';
import { prijevod } from '@/lib/i18n/server';
import { pruzatelj } from '@/lib/ai';

// Javna stranica, bez prijave: Google je trazi za ekran pristanka, a vidi je svatko prije registracije.
// Sve ovdje mora odgovarati kodu; kad se promijeni sto Forma sprema, mijenja se i ovaj tekst, na oba jezika.

const KONTAKT = 'jure.cerkez@gmail.com';

const GOOGLE_DOZVOLE = (
  <a href="https://myaccount.google.com/permissions" className="text-acc underline" rel="noopener noreferrer" target="_blank">
    myaccount.google.com/permissions
  </a>
);

const MAIL = (
  <a href={`mailto:${KONTAKT}`} className="text-acc underline">
    {KONTAKT}
  </a>
);

type Karta = { id: string; naslov: string; ikona: typeof Database; kategorija?: Kategorija; sadrzaj: ReactNode };

const lista = (stavke: ReactNode[]) => (
  <ul className="list-disc space-y-1.5 pl-5 text-[0.9375rem]">
    {stavke.map((s, i) => (
      <li key={i}>{s}</li>
    ))}
  </ul>
);
const tekst = (t: ReactNode) => <p className="text-[0.9375rem]">{t}</p>;

const OPIS_AI: Record<'hr' | 'en', string[]> = {
  hr: [
    'Kad opišeš obrok rečenicom, Forma ga prepoznaje na uređaju. Ništa ne izlazi s mobitela.',
    'Samo kad sam dodirneš „Pitaj AI“, tekst tog opisa ide preko Formina servera MODEL_HR, koji ga pretvori u popis namirnica i količina. Ne šalje se tvoje ime, email ni drugi podaci, i Forma taj tekst ne sprema.',
    'Kalorije i nutrijente uvijek računa Forma iz svoje baze, ne model.',
  ],
  en: [
    'When you describe a meal in a sentence, Forma recognises it on your device. Nothing leaves your phone.',
    'Only when you tap “Ask AI” yourself does the text of that description go through the Forma server MODEL_EN, which turns it into a list of foods and amounts. Your name, email and other data are not sent, and Forma does not store that text.',
    'Calories and nutrients are always calculated by Forma from its own database, not by the model.',
  ],
};

const SADRZAJ: Record<'hr' | 'en', { naslov: string; opis: string; karte: Karta[] }> = {
  hr: {
    naslov: 'Privatnost',
    opis: 'Što Forma sprema, gdje, tko to vidi i kako sve obrišeš. Vrijedi od 7. 12. 2026.',
    karte: [
      {
        id: 'p-sto',
        naslov: 'Što se sprema',
        ikona: Database,
        sadrzaj: lista([
          'Iz Google prijave: ime i email adresa.',
          'Što sam upišeš: spol, godina rođenja, visina, težina, razina aktivnosti i cilj; obroci; treninzi i serije; check-ini s mjerama i slikama; vlastiti program; vlastita jela; proizvodi koje prepišeš s deklaracije; jezik aplikacije.',
          'Na uređaju se čuva kopija zapisa da aplikacija radi bez mreže. Odjava je briše.',
        ]),
      },
      {
        id: 'p-fitbit',
        naslov: 'Fitbit i Google Health',
        ikona: Watch,
        kategorija: 'srce',
        sadrzaj: (
          <>
            {tekst(
              'Samo ako sam povežeš Fitbit. Forma tada preko Google Health API-ja, samo za čitanje, jednom dnevno povlači korake, aktivne i ukupne kalorije, udaljenost, težinu ako je bilježiš u Google Healthu, san po fazama, puls u miru, HRV, kisik u krvi, disanje, kardio zone i treninge. Spremaju se i pristupni ključevi za tu vezu, da povlačenje radi bez ponovne prijave.',
            )}
            <p className="mt-3 text-[0.9375rem] text-muted">
              Podaci iz Google API-ja koriste se samo za prikaz tebi u Formi i za izračune koje vidiš, u skladu s Google
              API Services User Data Policy, uključujući zahtjeve Limited Use. Ne prodaju se, ne služe za oglase i ne
              prenose se drugima.
            </p>
          </>
        ),
      },
      {
        id: 'p-tko',
        naslov: 'Tko to vidi',
        ikona: Eye,
        sadrzaj: lista([
          'Samo ti. Forma nema dijeljenja među korisnicima; baza svakome daje samo njegove redove.',
          'Slike check-ina su u privatnom spremniku, dostupne samo tvom računu.',
          'Nema oglasa, nema prodaje podataka i nema alata za praćenje ponašanja.',
        ]),
      },
      {
        id: 'p-gdje',
        naslov: 'Gdje su podaci',
        ikona: ShieldCheck,
        sadrzaj: tekst('Baza, prijava i slike su na Supabaseu, u regiji Frankfurt (EU). Aplikacija se poslužuje s Vercela.'),
      },
      {
        id: 'p-vanjsko',
        naslov: 'Vanjske usluge',
        ikona: ScanBarcode,
        kategorija: 'hrana',
        sadrzaj: tekst(
          'Kad skeniraš barkod, Forma s poslužitelja pita Open Food Facts za taj broj. Šalje se samo broj barkoda, ne tvoji podaci. Pretraga namirnica radi na uređaju.',
        ),
      },
      {
        id: 'p-opis',
        naslov: 'Opis obroka i AI',
        ikona: Sparkles,
        kategorija: 'hrana',
        // Sadrzaj dolazi iz OPIS_AI, prema postavljenom pruzatelju.
        sadrzaj: null,
      },
      {
        id: 'p-ai',
        naslov: 'AI ključ',
        ikona: KeyRound,
        sadrzaj: tekst(
          'Ako u Profilu napraviš ključ, tvoj AI može čitati tvoje podatke iz Forme. Samo čita, ništa ne mijenja. Ključ opozivaš u Profilu.',
        ),
      },
      {
        id: 'p-prava',
        naslov: 'Preuzimanje i brisanje',
        ikona: Download,
        sadrzaj: lista([
          'Profil, Preuzmi sve podatke: sve što Forma čuva o tebi, u jednoj JSON datoteci.',
          'Profil, Obriši račun: briše račun i sve podatke na računu i na uređaju, i opoziva Google pristup. Ne može se vratiti.',
          <>
            Profil, Odveži Fitbit: veza prestaje i Google pristup se opoziva; povučeni podaci ostaju dok ih ne obrišeš.
            Pristup možeš ukloniti i na {GOOGLE_DOZVOLE}.
          </>,
        ]),
      },
      {
        id: 'p-kontakt',
        naslov: 'Kontakt',
        ikona: Mail,
        sadrzaj: tekst(<>Pitanja o podacima: {MAIL}</>),
      },
    ],
  },
  en: {
    naslov: 'Privacy',
    opis: 'What Forma stores, where, who sees it and how you delete it all. Valid from 7 December 2026.',
    karte: [
      {
        id: 'p-sto',
        naslov: 'What is stored',
        ikona: Database,
        sadrzaj: lista([
          'From Google sign-in: your name and email address.',
          'What you enter yourself: sex, year of birth, height, weight, activity level and goal; meals; workouts and sets; check-ins with measurements and photos; your custom program; your dishes; products you copy from a label; the app language.',
          'A copy of your logs is kept on your device so the app works offline. Signing out deletes it.',
        ]),
      },
      {
        id: 'p-fitbit',
        naslov: 'Fitbit and Google Health',
        ikona: Watch,
        kategorija: 'srce',
        sadrzaj: (
          <>
            {tekst(
              'Only if you connect Fitbit yourself. Forma then reads, once a day and read-only through the Google Health API: steps, active and total calories, distance, weight if you log it in Google Health, sleep stages, resting heart rate, HRV, blood oxygen, breathing rate, heart rate zones and workouts. The access tokens for that connection are stored too, so pulling works without signing in again.',
            )}
            <p className="mt-3 text-[0.9375rem] text-muted">
              Forma&apos;s use of information received from Google APIs adheres to the Google API Services User Data
              Policy, including the Limited Use requirements. The data is used only to show it to you in Forma and for
              the calculations you see. It is not sold, not used for advertising and not passed on to anyone.
            </p>
          </>
        ),
      },
      {
        id: 'p-tko',
        naslov: 'Who sees it',
        ikona: Eye,
        sadrzaj: lista([
          'Only you. Forma has no sharing between users; the database gives everyone only their own rows.',
          'Check-in photos are in private storage, available only to your account.',
          'No ads, no selling of data and no behaviour tracking tools.',
        ]),
      },
      {
        id: 'p-gdje',
        naslov: 'Where the data is',
        ikona: ShieldCheck,
        sadrzaj: tekst('The database, sign-in and photos are on Supabase, in the Frankfurt region (EU). The app is served by Vercel.'),
      },
      {
        id: 'p-vanjsko',
        naslov: 'Outside services',
        ikona: ScanBarcode,
        kategorija: 'hrana',
        sadrzaj: tekst(
          'When you scan a barcode, the Forma server asks Open Food Facts about that number. Only the barcode number is sent, none of your data. Food search runs on your device.',
        ),
      },
      {
        id: 'p-opis',
        naslov: 'Meal descriptions and AI',
        ikona: Sparkles,
        kategorija: 'hrana',
        // Sadrzaj dolazi iz OPIS_AI, prema postavljenom pruzatelju.
        sadrzaj: null,
      },
      {
        id: 'p-ai',
        naslov: 'AI key',
        ikona: KeyRound,
        sadrzaj: tekst(
          'If you create a key in Profile, your AI can read your data from Forma. It only reads, it changes nothing. You revoke the key in Profile.',
        ),
      },
      {
        id: 'p-prava',
        naslov: 'Download and deletion',
        ikona: Download,
        sadrzaj: lista([
          'Profile, Download all data: everything Forma keeps about you, in one JSON file.',
          'Profile, Delete account: deletes the account and all data on the account and on the device, and revokes Google access. It cannot be undone.',
          <>
            Profile, Disconnect Fitbit: the connection stops and Google access is revoked; the data already pulled stays
            until you delete it. You can also remove access at {GOOGLE_DOZVOLE}.
          </>,
        ]),
      },
      {
        id: 'p-kontakt',
        naslov: 'Contact',
        ikona: Mail,
        sadrzaj: tekst(<>Questions about your data: {MAIL}</>),
      },
    ],
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const { j } = await prijevod();
  return { title: `${SADRZAJ[j].naslov} · Forma` };
}

// Kome ide tekst kod "Pitaj AI", prema tome koji je kljuc postavljen na serveru.
const MODEL = {
  nebius: {
    hr: 'otvorenom jezičnom modelu na Nebius Token Factory (Nebius, Nizozemska, podatkovni centri u EU)',
    en: 'to an open language model on Nebius Token Factory (Nebius, the Netherlands, data centres in the EU)',
    hrDodatak: 'Nebius taj tekst ne koristi za treniranje modela, a s uključenim Zero Data Retention ga ne čuva nakon obrade.',
    enDodatak: 'Nebius does not use that text to train models, and with Zero Data Retention enabled it does not keep it after processing.',
  },
  anthropic: { hr: 'modelu Claude tvrtke Anthropic', en: "to Anthropic's Claude model", hrDodatak: '', enDodatak: '' },
};

export default async function Privatnost() {
  const { j } = await prijevod();
  const model = MODEL[pruzatelj() ?? 'nebius'];
  const zamijeni = (n: ReactNode): ReactNode =>
    typeof n === 'string' ? n.replace('MODEL_HR', model.hr).replace('MODEL_EN', model.en) : n;
  const dodatak = j === 'hr' ? model.hrDodatak : model.enDodatak;
  const s = {
    ...SADRZAJ[j],
    karte: SADRZAJ[j].karte.map((k) =>
      k.id === 'p-opis' ? { ...k, sadrzaj: lista([...OPIS_AI[j].map(zamijeni), ...(dodatak ? [dodatak] : [])]) } : k,
    ),
  };
  return (
    <main className="stranica max-w-2xl">
      <Zaglavlje naslov={s.naslov} opis={s.opis} />

      {s.karte.map((k) => (
        <Kartica key={k.id} id={k.id} naslov={k.naslov} kategorija={k.kategorija} ikona={k.ikona}>
          {k.sadrzaj}
        </Kartica>
      ))}

      {j === 'hr' ? (
        <section aria-labelledby="p-en" className="kartica" lang="en">
          <h2 id="p-en" className="text-[0.9375rem] font-semibold">
            Privacy policy, English summary
          </h2>
          <div className="mt-2 space-y-2 text-[0.9375rem] text-muted">
            <p>
              Forma stores your Google name and email, the body, food, training and check-in data you enter (including
              check-in photos in private storage), and, only if you connect Fitbit, read-only data from the Google
              Health API: steps, active and total calories, distance, weight if logged in Google Health, sleep stages,
              resting heart rate, HRV, blood oxygen, breathing rate, heart rate zones and workouts, plus the access
              tokens for that connection.
            </p>
            <p>
              Your data is visible only to you. It is not shared between users, not sold and not used for advertising.
              Forma&apos;s use of information received from Google APIs adheres to the Google API Services User Data
              Policy, including the Limited Use requirements. Data is hosted on Supabase in Frankfurt (EU); the app is
              served by Vercel. Barcode lookups send only the barcode number to Open Food Facts. Only when you tap
              &quot;Pitaj AI&quot; is the text of a meal description sent {model.en}, without your name or email.
            </p>
            <p>
              In Profil you can download all your data as JSON, disconnect Fitbit, or delete your account.
              Disconnecting revokes Google access; deleting the account removes all data and revokes Google access.
              Contact: {KONTAKT}.
            </p>
          </div>
        </section>
      ) : null}
    </main>
  );
}
