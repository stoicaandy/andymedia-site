# ANDYmedia PRO · Audit funcțional și evaluare grafică
12 decembrie 2026 · feature/inventory-business-management

## Domeniu și limite

Audit local pe codul din spațiul de lucru. Testele au folosit PostgreSQL în PGlite și adaptorul temporar de pe loopback. S-au verificat operațiuni și permisiuni prin SQL, randări PDF și pagini în Chrome. Testele de interfață acoperă încărcarea și lățimea paginilor, cu interacțiuni detaliate în editor. Nu constituie certificarea tuturor combinațiilor de roluri, dimensiuni sau stări. Nu s-au rulat migrări în producție, nu s-au trimis date la Sanity, nu s-au modificat documentele emise. Nu s-a făcut o comparație live cu producția. Nu se poate confirma identitatea tuturor datelor între medii.

## Constatări prioritare

1. **Marja afișată poate supraestima rezultatul.** În app/(business)/gestiune/productie/page.tsx, venitul este diminuat numai cu liniile din costurile proiectului. Remunerațiile, plățile și cheltuielile echipei sunt sumarizate separat. La 10.000 RON venit, 2.000 RON cost înregistrat și 1.000 RON remunerație neînregistrată în costuri, rezultatul afișat este 8.000 RON. După includerea remunerației ar fi 7.000 RON. Înainte de automatizare trebuie stabilită o legătură unică între cheltuială și poziția de cost, inclusiv anulări. O plată parțială stinge o obligație, iar însumarea ambelor dublează costul. Până atunci reconciliază costurile la închiderea proiectului.
2. **Publicarea editorială și sincronizarea de inventar pot avea rezultate diferite.** Acțiunea editorială are explicit starea nesincronizat. Verifică ultima sincronizare înainte de ofertare. La o eroare reia sincronizarea din Inventar și stocuri, apoi compară numărul de inventar, unitatea și cantitatea. Recomand un indicator persistent cu ultima reușită și diferențele nepreluate.
3. **Încadrarea din PRO este orientativă.** MediaField afișează un cadru 3:2 și două cursoare. La salvarea unei imagini deja existente, acțiunea reconstruiește hotspotul cu dimensiuni 0,1 × 0,1 și coordonate rotunjite, chiar și la o schimbare de text. Există risc de pierdere a preciziei unei încadrări personalizate din Studio. Păstrează hotspotul existent când încadrarea nu se schimbă și verifică în staging crop, hotspot și imaginea socială înainte de folosirea editorului pe conținut real. Previzualizarea verticală și orizontală ar ajuta pe mobil.
4. **Arhiva logistică afișează ultimele 50 de emiteri.** Funcția business_logistics_pdf permite citirea după UUID, dar lista are LIMIT 50. Înainte de utilizare intensivă sunt utile paginarea și căutarea după număr sau proiect. Duplicarea unui UUID nu a înlocuit octeții originali în regresia adăugată.
5. **Etichetele de probă testează grafica.** QR-urile demonstrative au un domeniu rezervat .invalid și identificatori sintetici. Etichetele operaționale conțin o adresă mai lungă, cu UUID, și pot avea module mai mici. Verificarea fizică trebuie repetată cu QR-uri din staging. Fotografiile de container acceptă maximum 12 fișiere individuale, fără instrument de reordonare în fișă. Ultima încărcare devine coperta.

## Matricea verificărilor

| Domeniu | Probă și rezultat | Limită rămasă |
|---|---|---|
| Inventar și patrimoniu | SQL a verificat sincronizarea repetată, conflictele, retragerea și reactivarea modelului și restricții de acces la bunuri. Pagina Patrimoniu s-a deschis. | Verifică activele IT și vehiculele reale doar după validarea proprietarului și a destinației. |
| Unități, loturi și containere | Loturi sintetice Retro și LED, separarea conținutului, blocarea depășirii capacității și păstrarea alocării inițiale după eșec. 36 × 0,5 m² = 18 m². Configurația de 12 m² folosește 24 de cabinete. | Limita de capacitate este un număr de unități. Greutatea și compatibilitatea fizică cer verificări proprii. |
| Disponibilitate și suprapuneri | SQL a respins rezervarea concurentă peste stoc și mutarea evenimentului în conflict. A rămas valabilă repartizarea anterioară. | De verificat concurența între două sesiuni PostgREST reale. |
| Clienți și furnizori | Client fictiv editat după emitere, instantaneul emiterii păstrat. Furnizor asociat unui cost estimat și real, avans înregistrat. | Verifică reconcilierea cu plățile echipei. |
| Personal și permisiuni | Tehnicianul a putut confirma propria alocare. Listele administrative, modificarea altui tehnician și identificarea neautorizată au fost refuzate. | Trei conturi de test distincte, revocarea accesului și politica Supabase Storage trebuie probate în staging. |
| Vehicule | Testate conflictul de rezervare, înlocuirea, respingerea unei cereri depășite și retragerea. | Verifică programul șoferului după schimbarea vehiculului. |
| Oferte și tarife | Regresia pe schema completă a validat 4.740 → 4.266 RON, avans, TVA sintetic, versiuni, PDF global și nouă pagini cu diacritice. | Confirmă separat profilul fiscal și valabilitatea comercială. |
| Proiecte și calendar | Refolosirea evenimentului sursă, schimbarea zilei, filtrarea și revocarea abonamentului au probe SQL. Ruta ICS serializată în UTC a fost inspectată. | Abonarea Apple, cache-ul, schimbarea orei și intervalul de actualizare nu au fost testate pe iOS. |
| Documente și arhivă | Testele ofertelor și documentelor logistice au păstrat originalul la recitire. Ruta tarifelor separă previzualizarea de emitere. | Test de restaurare și comparație de hash pe copia autorizată din staging. |
| Sanity și Supabase | Citirea inventarului folosește perspectiva publicată. PGlite a verificat repetarea sincronizării și conflictele. | Nicio scriere externă, niciun test live pentru webhook, Storage sau PostgREST. |
| Confidențialitate | RLS în PGlite pentru anon, admin, utilizator neautorizat și revocat. QR-ul operațional conține originea, ruta și UUID-ul. Datele comerciale nu sunt codificate în QR. | Retestare pe staging prin browser deconectat și conturi separate. Abonamentul ICS este confidențial. |

## Interfață și fotografii

Chrome desktop cu lățimi de 1440, 820 și 390 px, înălțime 900 px. Panou, Logistică, Loturi LED, Patrimoniu, Proiecte, Echipe, Oferte, Unități, Etichete, Documente logistice, Lista de tarife, Noutăți și Portofoliu au răspuns HTTP 200, cu titlurile așteptate și fără depășirea lățimii documentului. Această măsurătoare nu detectează toate trunchierile din componente.

La 390 px am selectat un JPEG, am verificat previzualizarea, am mutat cursoarele la 51% și 49% și am salvat câte o ciornă în fiecare modul al mediului temporar. O citire nouă a confirmat separarea listelor. Nu s-a publicat nimic. Optimizarea din sanity/media-upload.ts folosește canvas, iar sanity/images.ts transmite crop și hotspot către constructorul Sanity. Ciornele locale nu probează conversia HEIC pe Safari sau livrarea CDN.

## Evaluarea generatoarelor și direcțiile propuse

Motorul PDFKit din lib/business/pdf/render.ts folosește Noto Sans, antet, măsurarea textului, tabele paginate și formatarea sumelor. Antetul alb configurat este decupat de generatorul existent pentru a separa sigla de profilul emitentului. Etichetele operaționale au un generator distinct cu QR vectorial. Demonstrațiile independente includ anteturile originale integral, cu datele înscrise în ele. Nu certifică actualitatea acelor date. Au fost utilizate denumiri din catalogul local și cantități, condiții, prețuri și beneficiari de probă. Fișa de încărcare ilustrează o selecție de transport.

- **A · Precizie** folosește antet alb, linii discrete și alternanțe de gri. Recomandată pentru imprimare frecventă. Verifică dacă griurile rămân perceptibile pe imprimanta ta.
- **B · Scenă** folosește antet negru și total vizibil imediat în ofertă. Este cea mai puternică la prezentare pe ecran și consumă mai mult toner.
- **C · Registru** separă coloanele și evidențiază codurile. Varianta A4 orizontală grupează 49 de poziții pe o pagină față de două în A și B. Verifică lizibilitatea coloanelor pe telefon și hârtie.

Pentru comparație deschide demonstratii-ANDYmedia/Comparatie.html. Fiecare miniatură deschide PDF-ul complet. S-au randat 17 pagini în 15 fișiere. S-au verificat vizual primele pagini și decodat automat toate cele 24 de QR-uri. Nu s-au înlocuit generatoarele. După aprobare, aplicarea va folosi componente comune pentru antet, subsol, spațiere, tabele, totaluri și paginare, cu teste pentru textele lungi și fără regenerarea documentelor emise.

Regenerare locală cu node scripts/demo-documents.mjs și node scripts/check-demo-documents.mjs din rădăcina proiectului. Sunt necesare catalogul de test local, anteturile originale din Desktop sau ANDYMEDIA_DEMO_BRAND și dependențele instalate. Copiază folderul generat integral pentru a păstra legăturile. Folderul și arhiva sunt excluse din Git.

## Verificări personale înainte de aprobare

Folosește PDF-urile locale pentru grafică și un mediu HTTPS de test autorizat pentru operațiuni. Adresa localhost a laptopului nu funcționează de pe telefon.

- [ ] **Laptop** · compară ofertele la 100%, verifică anteturile, datele firmei și totalurile, caută diacriticele în PDF. În staging emite o ofertă fictivă, schimbă tariful, redeschide originalul și verifică rezervarea concurentă.
- [ ] **iPhone** · fotografiază în HEIC, selectează din galerie, setează ALT și focalizarea, salvează o ciornă și verifică secțiunea opusă. Scanează două QR-uri de staging deconectat, apoi ca tehnician alocat și nealocat. Verifică abonarea în Apple Calendar, mutarea și revocarea.
- [ ] **iPad** · folosește Safari în ambele orientări, deschide tastatura, verifică modificarea conținutului unui flightcase, revenirea în listă și previzualizarea ofertei complexe. Verifică butoanele de confirmare și încadrarea fotografiilor.
- [ ] **Imprimantă** · imprimă întâi câte o coală A4 la 100%, fără ajustare, color și în tonuri de gri. Măsoară reperul de 50 mm și etichetele de 80 × 35 mm. Compară antetul, lizibilitatea, contrastul și consumul de toner. Verifică scanarea după aplicarea pe o suprafață de probă și în lumină slabă. În demonstrație verifică textul QR, fără navigare.
