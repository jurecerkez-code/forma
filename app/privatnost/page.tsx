import type { Metadata } from 'next';
import { Database, Download, Eye, KeyRound, Mail, ScanBarcode, ShieldCheck, Watch } from 'lucide-react';
import { Kartica, Zaglavlje } from '@/lib/ui';

export const metadata: Metadata = { title: 'Privatnost · Forma' };

// Javna stranica, bez prijave: Google je trazi za ekran pristanka, a vidi je svatko prije registracije.
// Sve ovdje mora odgovarati kodu; kad se promijeni sto Forma sprema, mijenja se i ovaj tekst.

const KONTAKT = 'jure.cerkez@gmail.com';

export default function Privatnost() {
  return (
    <main className="stranica max-w-2xl">
      <Zaglavlje naslov="Privatnost" opis="Što Forma sprema, gdje, tko to vidi i kako sve obrišeš. Vrijedi od 7. 12. 2026." />

      <Kartica id="p-sto" naslov="Što se sprema" ikona={Database}>
        <ul className="list-disc space-y-1.5 pl-5 text-[0.9375rem]">
          <li>Iz Google prijave: ime i email adresa.</li>
          <li>
            Što sam upišeš: spol, godina rođenja, visina, težina, razina aktivnosti i cilj; obroci; treninzi i serije;
            check-ini s mjerama i slikama; vlastiti program; proizvodi koje prepišeš s deklaracije.
          </li>
          <li>Na uređaju se čuva kopija zapisa da aplikacija radi bez mreže. Odjava je briše.</li>
        </ul>
      </Kartica>

      <Kartica id="p-fitbit" naslov="Fitbit i Google Health" kategorija="srce" ikona={Watch}>
        <p className="text-[0.9375rem]">
          Samo ako sam povežeš Fitbit. Forma tada preko Google Health API-ja, samo za čitanje, jednom dnevno povlači
          korake, aktivne i ukupne kalorije, udaljenost, težinu ako je bilježiš u Google Healthu, san po fazama, puls u
          miru, HRV, kisik u krvi, disanje, kardio zone i treninge.
          Spremaju se i pristupni ključevi za tu vezu, da povlačenje radi bez ponovne prijave.
        </p>
        <p className="mt-3 text-[0.9375rem] text-muted">
          Podaci iz Google API-ja koriste se samo za prikaz tebi u Formi i za izračune koje vidiš, u skladu s Google API
          Services User Data Policy, uključujući zahtjeve Limited Use. Ne prodaju se, ne služe za oglase i ne prenose se
          drugima.
        </p>
      </Kartica>

      <Kartica id="p-tko" naslov="Tko to vidi" ikona={Eye}>
        <ul className="list-disc space-y-1.5 pl-5 text-[0.9375rem]">
          <li>Samo ti. Forma nema dijeljenja među korisnicima; baza svakome daje samo njegove redove.</li>
          <li>Slike check-ina su u privatnom spremniku, dostupne samo tvom računu.</li>
          <li>Nema oglasa, nema prodaje podataka i nema alata za praćenje ponašanja.</li>
        </ul>
      </Kartica>

      <Kartica id="p-gdje" naslov="Gdje su podaci" ikona={ShieldCheck}>
        <p className="text-[0.9375rem]">
          Baza, prijava i slike su na Supabaseu, u regiji Frankfurt (EU). Aplikacija se poslužuje s Vercela.
        </p>
      </Kartica>

      <Kartica id="p-vanjsko" naslov="Vanjske usluge" kategorija="hrana" ikona={ScanBarcode}>
        <p className="text-[0.9375rem]">
          Kad skeniraš barkod, Forma s poslužitelja pita Open Food Facts za taj broj. Šalje se samo broj barkoda, ne
          tvoji podaci. Pretraga namirnica radi na uređaju.
        </p>
      </Kartica>

      <Kartica id="p-ai" naslov="AI ključ" ikona={KeyRound}>
        <p className="text-[0.9375rem]">
          Ako u Profilu napraviš ključ, tvoj AI može čitati tvoje podatke iz Forme. Samo čita, ništa ne mijenja. Ključ
          opozivaš u Profilu.
        </p>
      </Kartica>

      <Kartica id="p-prava" naslov="Preuzimanje i brisanje" ikona={Download}>
        <ul className="list-disc space-y-1.5 pl-5 text-[0.9375rem]">
          <li>Profil, Preuzmi sve podatke: sve što Forma čuva o tebi, u jednoj JSON datoteci.</li>
          <li>
            Profil, Obriši račun: briše račun i sve podatke na računu i na uređaju, i opoziva Google pristup. Ne može
            se vratiti.
          </li>
          <li>
            Profil, Odveži Fitbit: veza prestaje i Google pristup se opoziva; povučeni podaci ostaju dok ih ne
            obrišeš. Pristup možeš ukloniti i na{' '}
            <a href="https://myaccount.google.com/permissions" className="text-acc underline" rel="noopener noreferrer" target="_blank">
              myaccount.google.com/permissions
            </a>
            .
          </li>
        </ul>
      </Kartica>

      <Kartica id="p-kontakt" naslov="Kontakt" ikona={Mail}>
        <p className="text-[0.9375rem]">
          Pitanja o podacima:{' '}
          <a href={`mailto:${KONTAKT}`} className="text-acc underline">
            {KONTAKT}
          </a>
        </p>
      </Kartica>

      <section aria-labelledby="p-en" className="kartica" lang="en">
        <h2 id="p-en" className="text-[0.9375rem] font-semibold">
          Privacy policy, English summary
        </h2>
        <div className="mt-2 space-y-2 text-[0.9375rem] text-muted">
          <p>
            Forma stores your Google name and email, the body, food, training and check-in data you enter (including
            check-in photos in private storage), and, only if you connect Fitbit, read-only data from the Google Health
            API: steps, active and total calories, distance, weight if logged in Google Health, sleep stages, resting heart rate, HRV, blood oxygen, breathing rate, heart
            rate zones and workouts, plus the access tokens for that connection.
          </p>
          <p>
            Your data is visible only to you. It is not shared between users, not sold and not used for advertising.
            Forma&apos;s use of information received from Google APIs adheres to the Google API Services User Data
            Policy, including the Limited Use requirements. Data is hosted on Supabase in Frankfurt (EU); the app is
            served by Vercel. Barcode lookups send only the barcode number to Open Food Facts.
          </p>
          <p>
            In Profil you can download all your data as JSON, disconnect Fitbit, or delete your account.
            Disconnecting revokes Google access; deleting the account removes
            all data and revokes Google access. Contact: {KONTAKT}.
          </p>
        </div>
      </section>
    </main>
  );
}
