# Pregătirea mediului izolat ANDYmedia PRO

## Conservarea editorială

Producția Sanity rămâne sursa documentelor publicate. Demo-ul implicit pornește din datele din proiect. Pentru o previzualizare cu documentele reale, captează doar perspectiva publicată și pornește o copie locală editabilă. Alege un fișier nou în directorul temporar privat de fiecare dată.

```powershell
$env:ANDYMEDIA_EDITORIAL_SNAPSHOT = Join-Path $env:TEMP ('andymedia-editorial-' + [guid]::NewGuid() + '.json')
node scripts/editorial-preservation.mjs capture $env:ANDYMEDIA_EDITORIAL_SNAPSHOT
npm.cmd run preview:pro
```

Scriptul face un GET anonim către proiectul Sanity existent și verifică ID-urile, referințele și amprenta fișierului. Lansatorul copiază documentele în propriul fișier temporar. Tabelele comerciale din demo au date sintetice, iar studio-ul local pornește fără credențialele Sanity. Imaginile publicate existente păstrează referințele și sunt citite din CDN-ul Sanity. Tipurile absente în captură, precum partenerii istorici din repo și catalogul de echipamente, pot folosi conținutul demonstrativ sau datele deja prezente în cod. Pregătește pentru verificare separată eventualele modificări din Profil care provin dintr-un alt site, proiect sau deploy. În captura publică verificată nu există un document Sanity de tip Profil.

### Backup, comparație și revenire

1. Confirmă proiectul, datasetul, tipurile în lucru, eventualele referințe între dataseturi, sursa Profilului și locul disponibil pentru un dataset izolat. Folosește acces de citire la export. Autorizează separat orice creare de dataset sau resursă.
2. Fă un export complet Sanity în afara Git, cu asset-uri, ciorne și versiuni. Comanda oficială este `sanity datasets export production <cale-privată-arhivă> --project h1hfty3l`. Păstrează arhiva nemodificată, raportul exportului și SHA-256. Nu folosi `--no-assets` sau `--no-drafts` pentru backup. Captura anonimă JSON este un set pentru previzualizare, nu un substitut pentru arhivă. [Export Sanity](https://www.sanity.io/docs/content-lake/exporting-data)
3. Când există un dataset izolat aprobat, restaurează arhiva într-o destinație goală, cu webhooks separate. Verifică numărul de documente pe tip și stare, fișierele media, referințele, slug-urile, canonicele și câteva pagini din fiecare rubrică. Păstrează ruta anterioară și ID-ul original al fiecărui document. [Import Sanity](https://www.sanity.io/docs/content-lake/importing-data)
4. Pentru o probă fără scrieri, rulează `node scripts/editorial-preservation.mjs compare <bază.json> <producție-fresh.json> <copie-locală.json>`. Formatele JSON și NDJSON sunt acceptate. Raportul separă delta din producție, modificările locale și conflictele de ID sau slug. Orice coliziune, referință lipsă sau arhivare trebuie analizată. Materialele demo nu intră în planul de scriere.
5. Înainte de o publicare aprobată, repetă exportul și comparația pentru a include modificările între timp. Aplică eventualele schimbări editoriale selectiv, cu revizia de bază verificată. Rezolvă conflictele individual, păstrând documentele publicate și asset-urile existente. Verificarea de revenire presupune restaurare testată într-un dataset izolat și redeploy-ul versiunii frontend aprobate anterior. Pentru producție, restaurarea punctuală se face numai după compararea cu un export proaspăt, ca să protejeze publicările apărute ulterior.

## Supabase și configurare

- Folosește un proiect Supabase separat pentru test, cu înregistrarea publică dezactivată. Creează un administrator de test și un utilizator fără rol. Adaugă doar administratorul în `public.business_admins`.
- Aplică migrările din `supabase/migrations` în ordine. Ele acoperă inventarul și achizițiile, tarifele, clienții, ofertarea, producția, unitățile, documentele și resursele private. Rezervările de unități folosesc rezervarea comercială deja aprobată pentru model. Unitățile de bază identifică piese deja contabilizate. Numai achizițiile marcate suplimentare cresc cantitatea deținută în evidența privată.
- Verifică RLS pe toate tabelele private și privilegiile funcțiilor RPC. Politicile Storage limitează bucketul privat `andymedia-private` la administratori. În test, verifică accesul anonim, utilizatorul fără rol și revocarea unui administrator. Stocarea documentelor și a fotografiilor private necesită atât backup de bază de date, cât și backup al obiectelor din Storage. Verifică restaurarea în proiectul izolat. [RLS Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Controlul accesului Storage](https://supabase.com/docs/guides/storage/security/access-control)
- În mediul de test setează `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` și `ANDYMEDIA_PRO_ORIGIN` cu originea HTTPS stabilă folosită de etichete. Pentru conținutul Sanity din test setează `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET=andymedia-pro-dev` și `EQUIPMENT_SYNC_DATASET=andymedia-pro-dev`. Un eventual `SANITY_API_READ_TOKEN` este numai de citire, server-side. `ANDYMEDIA_SANITY_EDITOR_TOKEN` este folosit doar în dezvoltare și numai pentru datasetul de test.
- Separă variabilele Vercel pe mediile Preview și Production. Variabilele de demo și căile către capturi locale aparțin exclusiv stației locale. Cheile administrative nu se pun în browser sau Git. Nicio configurație Vercel nu a fost aplicată.
- Pentru testare pe dispozitiv fizic este necesară o origine HTTPS de test aprobată, distinctă de producție. În Safari, deschide originea, autentifică-te, apoi alege Partajare și Adaugă pe ecranul principal. Deschide aplicația instalată și verifică scanarea, tastatura, portret și peisaj, imprimarea la 100%, distribuirea nativă și blocarea documentelor după deconectare. Manifestul local răspunde în mod standalone, iar aplicația nu stochează răspunsuri private offline într-un service worker.
- Confirmă înainte de activare capacitatea datasetului Sanity, costul potențial al transferurilor media și planul Supabase. Planul Free Supabase publică limite pentru proiecte active, stocare, trafic și pauză la inactivitate. Opțiunile de backup, consumul efectiv și eventualele planuri plătite trebuie verificate în cont. Nu a fost activat niciun cost. [Planuri Sanity](https://www.sanity.io/pricing) · [Planuri Supabase](https://supabase.com/pricing)

## Confirmarea unităților tarifare

Sunt 49 de poziții de inventar și 48 de propuneri tarifare. La #10 Midas M32C, sursa nu are tarif separat. Asocierea cu #11 DL32 trebuie confirmată. Cele 15 poziții de mai jos sunt semnalate pentru verificare. Mențiunile nu stabilesc unități aprobate și nu conțin valori tarifare.

| Nr. | Echipament | Ce trebuie confirmat |
| --- | --- | --- |
| 3 | d&b audiotechnik V7P | Bucată sau pereche. Amplificator exclus conform mențiunii. |
| 4 | d&b audiotechnik V10P | Bucată sau pereche. Amplificator exclus conform mențiunii. |
| 7 | d&b audiotechnik Y10P | Bucată sau pereche. Amplificator exclus conform mențiunii. |
| 8 | RCF HDL 20-A | Bucată sau pereche. |
| 10 | Midas M32C | Tarif separat sau pachet cu DL32. Poziția nu are tarif propriu în sursă. |
| 11 | Midas DL32 | Tarif separat sau pachet cu M32C, cu mențiunea rack 4U. |
| 13 | Audix AP Wireless | Bucată sau set. Mențiune de set cu patru în rack. |
| 17 | the t.bone Ovid CC 100 | Bucată sau set. Mențiune de set cu zece. |
| 24 | d&b audiotechnik Y7P | Bucată sau pereche. Amplificator exclus conform mențiunii. |
| 30 | 10R Pointe 280W | Bucată sau pereche. |
| 31 | 7R Sharpy | Bucată sau pereche. |
| 32 | 36 × 18W RGBWA Zoom | Unitatea facturată și conversia. Mențiune de case cu patru bucăți. |
| 33 | 18 × 18W RGBWA | Unitatea facturată și conversia. Mențiune de case cu nouă bucăți. |
| 34 | SHEHDS RGB Flash | Unitatea facturată și conversia. Mențiune de case cu șase bucăți. |
| 35 | RETRO 6 × 50W COB LED | Unitatea facturată și conversia. Mențiune de case cu patru bucăți. |

Mai sunt de confirmat regimul TVA, condițiile generale și suplimentare, perioada de valabilitate, durata și unitățile celor șapte servicii, conversiile de stoc și lista finală a tarifelor. Importul se repetă întâi într-un mediu izolat, ca ciorne, păstrând istoricul tarifar. Activarea reală și orice publicare cer decizie separată. PDF-ul istoric rămâne disponibil conform instrucțiunii curente.

## Verificarea locală a gestiunii operaționale

1. Pornește `npm.cmd run preview:pro` și deschide `http://127.0.0.1:3155/gestiune`. Conturile sintetice sunt `admin@example.test` și `tech@example.test`, ambele cu parola demo `Only synthetic local test`. Baza privată de probă se reconstruiește la repornire.
2. În **Logistică**, înregistrează un lot, apoi generează etichetele din rezultatul lotului sau din registru. Pentru proba LED folosește un model sintetic, 36 unități, șase flightcase-uri a câte șase, apoi asociază achiziția unui lot cu cabinete de 500 × 1000 mm. Completează numai specificații cunoscute. Creează un proiect de probă și rezervă configurația de 4 × 3 m.
3. În **Echipe și parc auto**, folosește tehnicianul demonstrativ, creează un vehicul fictiv, repartizează tehnicianul la proiect și acordă separat dreptul de logistică. Deconectează administratorul, intră ca tehnician, confirmă participarea și verifică programul și codurile echipamentelor alocate. Generează un abonament ICS de test și revocă-l după verificare. URL-ul de abonament trebuie tratat ca o parolă.
4. Pentru dispozitive fizice, pune aplicația de staging pe o origine HTTPS aprobată. În Safari, deschide ANDYmedia PRO și folosește **Partajează → Adaugă pe ecranul principal**. Pornește aplicația din pictogramă și verifică ambele roluri, camera și descărcarea PDF. Adaugă abonamentul în aplicația nativă de calendar, verifică modificarea unei programări sintetice și revocă URL-ul. Adresa loopback de pe calculator nu este accesibilă de pe iPhone. Pentru print, folosește scala 100%, măsoară prima coală, scanează fiecare tip de etichetă și confirmă că deschide fișa autorizată corectă.
5. Web Push pe iPhone și iPad necesită iOS/iPadOS 16.4 sau ulterior, aplicație adăugată pe ecranul principal și solicitarea permisiunii printr-o acțiune explicită. Implementarea viitoare necesită HTTPS, service worker și gestionarea abonamentelor și revocărilor. Funcția curentă afișează notificările în aplicație. [Documentație WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)

Pentru baza reală sunt necesare numele și rolurile persoanelor, documentele și datele confirmate ale vehiculelor, specificațiile și fișierele controlate ale loturilor LED, proprietarii bunurilor și datele comerciale deja listate. Înainte de lansare, repetă migrările și restaurarea pe staging, confirmă limitele planurilor Sanity și Supabase din cont, validează permisiunile din API și verifică fizic etichetele, PDF-ul, camera și aplicația instalată. Costul mediului local rămâne zero. Costurile și limitele conturilor externe rămân de confirmat înainte de activare.

## Procedură actualizată la 12 decembrie 2026

Consultă [regulile financiare, reconcilierea, sincronizarea și arhiva](ANDYMEDIA-PRO-REMEDIERI-2026-12-12.md) și [pregătirea stagingului privat](staging/README.md). Pentru test local folosește instanța temporară. Pentru dispozitive folosește numai proiectele și configurația izolată. Reia testele după modificări în Auth, Storage, politici sau reguli financiare. Separă sumele efective de plăți și verifică liniile istorice înainte de a interpreta profitul realizat. La schimbarea standardului grafic păstrează originalele și verifică amprentele fișierelor.
