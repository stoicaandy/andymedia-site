# ANDYmedia PRO · Recuperarea catalogului și Website · 13 decembrie 2026

## Inventar înainte de import

Inventarul gol din Supabase este rezultatul lansării fără date demo și fără import comercial aprobat. Catalogul afișat pe website provine din app/data/gear-table.ts și public/gear. Sursa apare în istoricul Git la 4b342c3 și d9e90a8. Versiunea 1859760 a adăugat fluxurile de pregătire și demonstrațiile locale. Comanda preview:pro și fixture-urile nu sunt surse de producție. Nu copia identificatorii de test. Generarea unui PDF demonstrativ nu inserează stocuri sau tarife în producție.

Sursele private din afara Git includ preturi2026.pdf, tarife-echipamente și tarife-servicii-auxiliare în JSON și CSV. PDF-ul furnizat pe andymusic.ro corespunde octet cu octet copiei originale conform SHA-256. Directorul privat recuperare-20261213 conține previzualizarea offline Inventar-ANDYmedia.html, inventar.json, copia PDF și sursele de generare. Nu pune aceste fișiere în public sau în Sanity.

- 49 de poziții, 20 de categorii și 14 fotografii. Cantitățile din catalog corespund sursei private. Cele 32 de diferențe textuale de denumire necesită reconciliere după identificator. Verifică în special #6, #37–40 și #51.
- 48 de propuneri calculate cu scripts/prepare-rental-rates.mts, majorare de 13% rotunjită la 5 RON. Toate coincid cu propunerile din fișierul istoric. #10 nu are tarif separat. Verifică relația cu #11. Cele 15 unități ambigue au explicații în fișa de verificare. Cele 7 servicii auxiliare sunt separate.
- Pozițiile 28 și 29 rămân libere. Loturile, vehiculele, echipamentele IT și flightcase-urile sunt repere furnizate de proprietar, nu cantități suplimentare de adăugat automat. Nu deduce seriile, numerele fizice sau valorile de achiziție.
- Exportul deciziilor din browser este un document privat de verificare. Nu inițiază importul. După aprobarea proprietarului, compară identificatorii, cantitățile, unitățile, conversiile și fotografiile cu o captură proaspătă. Respectă diferențele dintre catalogul public, stocul fizic și tarife. Păstrează istoricul, fără activare implicită.

## Website și păstrarea conținutului

Exportul dinaintea modificărilor cuprinde 24 documente publicate, o ciornă și 44 de imagini. Toate imaginile au fost validate prin SHA-1 și dimensiune. Nu există referințe absente. Inclusiv ciorna, tipurile sunt service (14), portfolio (6), news (2), offer (3). Nu existau echipamente, categorii, parteneri sau sitePage în dataset. Nu importa datele din makeEditorialSeed în bloc.

| Sursă | Destinație și regulă |
|---|---|
| app/data/partners.ts | 30 fișe virtuale. Editarea explicită a unei fișe creează o suprapunere individuală partner. Restul fișelor își păstrează imaginea, linkurile, videoclipul și ordinea. Booking este o categorie de artist. |
| Pagina principală, Booking, Despre noi, Cere ofertă | sitePage identificată prin cheia paginii. Titlul, introducerea, 39 poziții de text, fotografia de profil și câmpurile SEO unde sunt disponibile. sanity/page-copy.ts păstrează textele inițiale. |
| app/data/site.ts | sitePage pentru contact. Telefon, e-mail și rețele în subsol, contactul din catalog și datele structurate relevante. Destinatarii formularelor de e-mail rămân configurație de server. |
| Servicii, Noutăți, Portofoliu, Oferte | Documentele originale păstrează identificatorii și câmpurile nemodificate. Noutățile și portofoliul rămân independente. Proiectele pot primi un clip suplimentar fără înlocuirea galeriei. |
| Catalogul istoric | Până la aprobare, pozițiile 1–51 rămân în cod. Modelele noi publicate după #51 se adaugă separat. Datele private merg în Supabase. Publică numai materiale destinate website-ului în Sanity. |

Adresele existente nu necesită redirecționări. Verifică efectele înainte de modificarea manuală a slugurilor. Ascunderea, arhivarea și coșul sunt reversibile. Nu consideră coșul o ștergere fizică. Fișierele media încărcate în Sanity sunt publicabile chiar la salvarea ciornei. Folosește stocarea privată pentru identificarea logistică. Nu încărca în Sanity tarife interne, acte, costuri sau fotografii cu serii.

Panoul Website cere rol administrator. Tokenul Editor este exclusiv server-side în Vercel Production. Setările de staging și previzualizarea locală au surse separate. Pentru o ciornă externă verifică întâi diferențele cu documentul publicat. Conflictele de revizii blochează publicarea. Previzualizarea fișei arată informațiile salvate, fără a simula toate componentele publice.

Componentele structurale, textele interfețelor și formularelor, unele paragrafe cu marcaje complexe, schema SEO tehnică, siglele, fundalurile, fișierele video locale și comenzile avansate pentru galerii rămân în cod sau în infrastructura editorială. Nu s-a făcut o conversie destructivă a conținutului formatat.

## Verificări și revenire

- Migrarea 27 modifică numai limita minimă pentru numerele noi din business_private.business_logistics. Migrarea 28 adaugă două opțiuni pentru afișarea în ofertele noi și în lista de tarife. Ambele păstrează comportamentul anterior implicit și respectă eligibilitatea comercială.
- Verificare locală cu Chrome și PGlite. Artist Booking cu fotografie, telefon și clip, ciornă separată, publicare, ascundere, coș și restaurare. Echipament cu fotografie, tarif activ, opțiuni independente, ofertă cu reducere, PDF descărcabil, două unități în flightcase, identificare prin ruta QR și rezervare în intervalul proiectului. Verificare la 390, 820 și 1440 px. Nicio scriere de test în producție.
- Fișierul privat parity.json conține comparația pentru cele 20 de pagini publice înainte de lansare. Zero diferențe la textele vizibile, imagini, linkuri, video, titluri, adrese canonice și metadatele verificate. Exporturile Sanity sunt păstrate separat.
- Revenire la Vercel dpl_3zfNkXEEhaZi9eFbXaL3GU7XeGDt și Git restore/pre-website-9c49f0d. Backup PostgreSQL verificat în cutover/website/before.dump din directorul privat al lansării inițiale. Nu elimina coloane sau documente. Dacă au apărut deja echipamente noi, compară vizibilitatea înainte de revenire. Versiunea veche ignoră opțiunile noi de afișare. Suspendă emiterea documentelor până la reconciliere și păstrează toate numerele existente. Nu restaura o copie veche peste activitatea nouă.

## Verificare independentă a PDF-ului

Extragerea celor două pagini cu PDF.js a fost comparată cu toate cele 49 de poziții după pdf_row și secțiune, nu după simpla egalitate a numărului tipărit cu identificatorul intern. DL32 este continuarea nenumerotată a rândului 10. Cantitatea Waves VST Livebox este unită cu descrierea în PDF. Secțiunea de servicii reia numerotarea. După tratarea acestor trei particularități, toate cantitățile și cele 48 de valori istorice coincid, inclusiv constatarea lipsei tarifului separat pentru M32C. Acest control nu substituie aprobarea modului de facturare.
