# ANDYmedia PRO · Raport de remediere din 12 decembrie 2026

Ramura `feature/inventory-business-management`. Implementări locale după [auditul inițial](ANDYMEDIA-PRO-AUDIT-2026-12-12.md). Migrările 022–025 sunt pregătite în supabase/migrations și au fost aplicate doar în PostgreSQL temporar prin PGlite. Nicio modificare în producție. Nu s-au trimis mesaje sau invitații externe.

## Profitabilitatea unui proiect

În Proiecte, deschide fișa, apoi Buget și remunerații și Costuri și subcontractări. Toate calculele folosesc bani întregi. Modelul măsoară rezultatul pe costuri directe, fără alocarea cheltuielilor generale ale firmei.

| Indicator | Regulă |
|---|---|
| Venit estimat | Buget explicit. În lipsă se folosește valoarea proiectului. La prima schimbare de venit se păstrează valoarea precedentă dacă nu există buget. |
| Venit confirmat | Venitul comercial pentru un proiect confirmat sau închis. Pentru o solicitare neconfirmată este zero. |
| Cost estimat | Estimările pozițiilor directe și remunerațiile inițiale ale alocărilor active. |
| Cost efectiv | Linii directe cu valoare efectivă, remunerații confirmate ori efectuate, compensații stabilite la anulare și cheltuieli de echipă. La închidere sunt incluse și alocările în așteptare care nu au fost anulate sau refuzate. |
| Profit estimat | Venit estimat minus cost estimat. |
| Profit realizat | Venit confirmat minus cost efectiv, la închiderea proiectului și după reconciliere. |
| Sold de numerar | Încasări minus sumele achitate pe poziții directe, plățile remunerațiilor și cheltuielile echipei considerate achitate. |

O plată parțială sau un avans către un tehnician nu majorează costul remunerației. Păstrează o singură referință de document și poziție pentru fiecare cost în proiect. Valoarea plătită la un cost direct este cumulată. Categoriile sunt furnizor, subcontractor, transport, combustibil, cazare, închiriere de la terți, alte costuri de echipă și alte costuri directe. Pentru un furnizor selectat într-o rezervare sau programare, selectează același furnizor pe cost.

**Reconciliere istorică.** Liniile vechi rămân intacte și sunt marcate pentru verificare. Dacă o linie descrie o remunerație sau o cheltuială deja înregistrată în Echipe, alege sursa corespondentă la Reconciliere. Linia rămâne vizibilă și este exclusă din totaluri. Diferențele de sumă și absența sursei blochează afișarea profitului final. O alocare anulată cu avans necesită stabilirea compensației efective, inclusiv zero dacă nu se datorează nimic.

**Limite.** Identificarea duplicatelor se bazează pe referințe normalizate și legături explicite. O factură omisă complet, două referințe diferite pentru aceeași operațiune sau o sumă atribuită greșit nu pot fi depistate universal. La închidere verifică documentele justificative, cursele, combustibilul, cazarea și închirierile. Nu există import automat din contabilitate. Estimările istorice care nu au fost salvate nu pot fi reconstruite.

## Sincronizare

În Inventar → Catalog Sanity se afișează ultima reușită în ora Bucureștiului și diferențele față de modelele publicate. Comparația folosește cantitatea din catalog, separat de ajustările locale ale unităților. Sunt excluse pozițiile interne fără identificator Sanity. Se afișează și erorile ultimei aplicări înregistrate. Indisponibilitatea sursei la simpla deschidere este afișată în pagină.

Actualizările și arhivările necesită verificarea listei și confirmare. Se recitește sursa, se blochează scrierile concurente în tranzacția de aplicare și se recalculează amprenta diferențelor. O sursă goală, un conflict de identitate sau o comparație expirată opresc aplicarea. Importul direct vechi nu mai poate fi executat de rolul authenticated. Publicarea editorială poate adăuga automat doar modelul nou tocmai publicat, dacă nu există alte schimbări. Achizițiile rămase în așteptare după sincronizare pot fi reluate individual. Comparația este la cerere și vizează inventarul publicat. Nu este replicare bidirecțională continuă.

## Fotografii și arhivă

Schimbarea textului ALT sau a altui câmp păstrează crop și hotspot integral, inclusiv precizia coordonatelor și dimensiunile personalizate. La deplasarea unui singur cursor se conservă axa neatinsă. Testarea în Chrome a inclus portret 900 × 1600, landscape 1600 × 900, pătrat 1000 × 1000, panoramă 3000 × 500 și un fișier HEIC convertit în JPEG de 1280 × 854. Este necesară verificarea pe Safari și pe datasetul separat.

Setări → Arhiva documentelor permite căutare în documentele logistice, ofertele cu PDF finalizat și listele de tarife. Paginile au 20 de poziții, sortate descrescător după emitere. Perioada include ambele zile în fusul Europe/Bucharest. Sunt disponibile tip, număr, ID, proiect, beneficiar și căutare liberă. Metadatele lipsă ale documentelor vechi nu sunt inventate. Pentru listele tarifare se folosesc anul de referință și ID-ul. Butonul Vezi PDF deschide originalul arhivat, inclusiv pentru oferte.

## Conturi și staging

Setări → Contul meu permite actualizarea numelui afișat și telefonului în profilul Supabase Auth și schimbarea parolei după reverificare. Datele de profil se păstrează separat de fișa operațională. Administratorul gestionează în Echipe rolul de tehnician cu program personal sau tehnician logistică cu QR pe proiectele confirmate, accesul financiar individual, activarea, suspendarea și invitațiile. Nu se acordă rol administrativ prin această interfață.

Invitațiile folosesc [Supabase Auth](https://supabase.com/docs/reference/javascript/auth-admin-inviteuserbyemail). Asocierea se face numai la confirmarea adresei invitate. Recuperarea folosește [fluxul Auth](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail). Parolele și codurile OTP nu sunt salvate în tabele proprii. Cheia administrativă este utilizată exclusiv pe server pentru invitații. Dezactivarea retrage accesul PRO și revocă abonamentele personale. Nu șterge identitatea Auth.

[Instrucțiunile de staging și probele pe dispozitive](staging/README.md) descriu configurația, restricțiile și pașii de validare. Launcherul, verificările de mediu și exemplul de proxy sunt pregătite. Nu există o instanță externă activă în această livrare. Lipsesc resursele de test dedicate, credențialele, SMTP, adresa VPN, certificatul HTTPS și un proxy configurat. Nicio cheie reală nu trebuie introdusă în documentație.

## Verificări și rezultate

- Build Next.js cu TypeScript și ESLint pe fișierele etapei au trecut. Node a emis avertismente de compatibilitate fără blocarea buildului.
- `node scripts/test-business-sql.mjs` a trecut. Include acces, sincronizare, migrarea drepturilor, tarife, rezervări, unități și echipă.
- `npm.cmd run test:audit` a trecut pe toate migrările. Include reconciliere, referințe duplicate, schimbări între citire și aplicare, conturi, suspendare, precizia imaginilor și o arhivă de 63 de documente, inclusiv pagina 4.
- `node_modules/.bin/tsx.cmd scripts/test-business-quotes.mts` a trecut pentru PDF-uri, istoric, restaurare și găsirea beneficiarului original după redenumire.
- În Chrome pe loopback au fost verificate paginile de inventar, proiecte, echipe, cont, arhivă și editor la 1440, 820 și 390 px. S-au înregistrat 125 RON estimat, 135 RON efectiv și 50 RON plătit, s-a confirmat sincronizarea fără diferențe și s-a trimis formularul de căutare.
- `node scripts/staging.mjs selftest` a trecut pentru configurații sintetice acceptate și respinse. Nu include validarea online a proiectelor.
- Comparația SHA-256 înainte și după a verificat 15 PDF-uri și galeria HTML, cu zero diferențe. Nu s-au înlocuit generatoarele. Direcția grafică rămâne neaprobată.
