# ANDYmedia PRO · Instalare și exploatare

## Instalare

Deschide [ANDYmedia PRO](https://www.andymedia.ro/gestiune) pe dispozitivul propriu, într-o fereastră obișnuită. În cont, ghidul se află în Setări → Integrări. Opțiunea de instalare se află și după formularul de autentificare.

| Dispozitiv | Pași |
| --- | --- |
| iPhone și iPad | Safari → Partajare → Adaugă pe ecranul principal. Activează deschiderea ca aplicație web dacă opțiunea este disponibilă și alege Adaugă. |
| Android | Chrome → meniul cu trei puncte → Adaugă pe ecranul de pornire → Instalează. |
| Windows 10 și 11 | În Edge sau Chrome, folosește pictograma de instalare din bara de adrese sau meniul Aplicații / Instalare. |
| macOS | Safari → Fișier → Adaugă în Dock. Chrome și Edge oferă instalarea din bara de adrese sau din meniu. |

Autentifică-te în aplicația instalată. Dacă sesiunea expiră, conectează-te din nou. Rolul din Supabase determină accesul. Salvează fișa înainte de actualizare. Poți amâna reîncărcarea paginii.

## Lucrul în depozit

- În Scanare QR, permite accesul la cameră. Dacă accesul este refuzat, caută numărul individual în registru. Verifică unitatea sau containerul înainte de a înregistra o mișcare. Oprește camera sau revino la scanare după consultarea fișei.
- Confirmă cantitatea numărată fizic în Etichete QR. Se individualizează numai bucățile neînregistrate, în limita stocului de catalog. Pentru serii și împachetare folosește Logistica. Eticheta standard este de 60 × 30 mm. Tipărește la 100% și verifică prima etichetă cu telefonul.
- O unitate împrumutată, pierdută, defectă, în service sau în așteptarea unei piese reduce stocul disponibil. Marcheaz-o disponibilă doar după verificare. Predarea în custodie către echipă rămâne o operațiune separată.
- LED P3.9 Nova utilizează modelul de catalog 36 cu stoc în m². Calculul pe model folosește 36 de cabinete de 500 × 1000 mm și 6 flightcase-uri a câte 6 cabinete. Disponibilitatea pentru interval folosește maximul rezervărilor proprii simultane. Estimarea de transport nu creează loturi, unități sau coduri QR. Verifică intervalul și logistica înainte de rezervare.
- La evenimente, include în intervalul de rezervare transportul, montajul și demontajul. Verifică avertismentele dacă programul se schimbă. Reconfirmă stocul înainte de încărcare.
- În Tarife, verifică individual unitățile incerte și versiunile istorice. Aprobarea în grup verifică ultima versiune și aplică toată selecția într-o singură tranzacție. Pentru propunerile de echipamente fără durată se afișează și se aplică 24 h la confirmare. Tarifele sunt private. Publicarea editorială în Sanity rămâne explicită.
- În profilul unui partener verifică fotografia, textul, contactul și linkurile. Preferred este independent de exclusivitate. Când câmpul nu există, afișarea păstrează regula de ordine anterioară până la editare. Salvează ciorna înainte de a închide aplicația.

## Date și securitate

Manifestul și worker-ul folosesc ruta canonică `/gestiune`. Cache Storage conține doar pictogramele publice 192 și 512. Interfața privată, API-urile, documentele și sesiunile folosesc rețeaua. Fără conexiune, păstrează fișa deschisă și verifică salvarea după reconectare. Nu există sincronizare comercială offline.

Notificările Web Push rămân dezactivate. Setările verifică suportul fără cerere de permisiune. O lansare ulterioară necesită VAPID, stocarea privată a abonamentelor per utilizator și dispozitiv, consimțământ, dezabonare și verificarea rolului la livrare. Notificările de pe ecranul blocat trebuie să evite datele comerciale.

Supabase păstrează datele operaționale și rolurile. Sanity furnizează conținutul public, cu identificatorii editoriali existenți și sursele locale de rezervă. Site-ul public nu citește tarifele private. Nu sincroniza automat prin reimport. Pentru invitații sau recuperarea prin cod, verifică în Supabase Authentication furnizorul SMTP, expeditorul și șabloanele. Este necesară o probă de livrare către o adresă autorizată.

## Backup și revenire

La 28 decembrie 2026 s-au verificat arhiva Git și copia logică criptată a 45 de tabele din public și business_private. Copia DPAPI depinde de profilul Windows original. Auth, secretele, fișierele Storage și Sanity necesită copii separate. Lista de backupuri a furnizorului nu a returnat copii la audit. După o verificare manuală, setează pe server `ANDYMEDIA_BACKUP_VERIFIED_AT` în format ISO 8601. După șapte zile panoul semnalează o nouă verificare. Un memento nu confirmă existența copiilor.

1. Pentru o regresie web, promovează în Vercel deploymentul stabil aferent commitului `0a0f1d8` și verifică domeniul, loginul și PDF-urile protejate. Tagul local de referință este `restore/pro-20261228-0a0f1d8`. Folosește un commit de revenire pentru a păstra istoricul Git.
2. Migrarea `20261228003100_pro_operations.sql` păstrează fluxurile anterioare. Lasă modificările compatibile în baza de date la revenirea aplicației. Pentru o problemă la nivel de date, oprește scrierile afectate și salvează starea curentă înainte de intervenție.
3. Verifică amprentele arhivelor. Decriptează separat prin ProtectedData.Unprotect cu domeniul CurrentUser, în mediul securizat. Reconstituie schema de la commitul de referință într-un proiect izolat, rezolvă separat referințele către Auth, încarcă datele în ordinea relațiilor și compară rândurile. Corectează punctual numai diferențele confirmate printr-o migrare nouă. Nu importa o copie peste producție.
4. Redeschide aplicația conectată la internet. Worker-ul nu servește o copie a interfeței private. Dacă versiunea de revenire nu publică un worker, elimină în browser doar înregistrarea cu scope-ul /gestiune și cache-urile andymedia-pro-icons-* la nevoie.

## Verificări reproductibile

Rulează `npm run test:audit`, `node scripts/test-business-sql.mjs`, `node --import tsx scripts/test-business-quotes.mts`, `node --import tsx --test scripts/test-editorial-media.mts` și `node --import tsx scripts/preview-andymedia.mjs --test-api`. Ultima comandă verifică rolurile printr-un adaptor local cu PGlite și conturi sintetice. Pentru interfața izolată folosește `npm run preview:pro`. Verifică TypeScript, ESLint, build-ul de producție și instalabilitatea în profil normal de browser. Testele fizice includ imprimarea la scară, camera și instalarea pe fiecare sistem țintă.
