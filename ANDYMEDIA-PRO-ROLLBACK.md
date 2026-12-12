# Lansare ANDYmedia PRO · plan de revenire din 12 decembrie 2026

## Referința verificată înainte de lansare

- GitHub stoicaandy/andymedia-site, main la 4876a54703201589ededa09d7380116c8bf261db. Eticheta locală restore/main-pre-pro-20261212 și main.bundle verificat cu git bundle verify.
- Vercel stoicaandys-projects / andymedia-site, producție READY, deployment dpl_GAe4oHUoz1oeNz1uNv6AyKffppPL, același SHA. Inventarul aliasurilor este în vercel-previous.json în directorul privat al lansării.
- Sanity h1hfty3l / production. Export complet, export brut, manifest și verificare locală în directorul privat. 24 de documente publicate, o ciornă și 44 de imagini. Nu importa o copie peste datasetul activ.
- Nu exista un proiect Supabase pentru platformă la momentul verificării. Cele 25 de migrări au fost simulate cu PGlite. Nicio bază reală nu a fost migrată în această etapă.

## Actualizare după migrare

Proiectul andymedia-pro din eu-west-1 a pornit fără date. Directorul privat al lansării, subdirectorul cutover, conține arhivele services.dump (înainte) și migrated.dump (după), cu manifestele SHA-256 corespunzătoare. Sunt exporturi logice ale schemelor selectate, nu imagini ale întregii instanțe. Verificarea cu pg_restore a citit arhivele fără import. La migrare nu existau obiecte Storage. Istoricul conține 25 de migrări de la 20261210000100 la 20261212002500. Nu reexecuta migrările și nu restaura baza goală peste activitatea ulterioară.

Pentru revenire selectează în Vercel deploymentul anterior indicat mai sus, nu dpl_7n35WWf4VqZ4XZmpcBZYJMs2trvn (lansarea PRO, commit 1859760). Verifică apoi domeniul și sitemapul. Păstrează noile variabile de mediu exclusiv în Production, fără a le copia în fișiere Git.

## Condiții înainte de schimbarea producției

1. Reconfirmă cu git ls-remote origin refs/heads/main și vercel inspect www.andymedia.ro --scope stoicaandys-projects. Dacă baza s-a schimbat, reia verificările și salvează noile puncte fără a înlocui copiile inițiale. Repetă exportul Sanity și verificarea manifestului dacă s-a modificat conținutul.
2. Verifică explicit identificatorul Supabase, ramura principală a proiectului, istoricul supabase_migrations.schema_migrations dacă există, schemele public, business_private, Auth, politicile și bucketurile Storage. Realizează inventarul și copia inițială înainte de prima scriere. Dacă apar date existente, oprește lansarea până la verificarea restaurării lor. Nu considera copia SQL a tabelelor drept backup al obiectelor din Storage.
3. Aplică numai fișierele lipsă, în ordine crescătoare și cu verificarea istoricului după fiecare pas. La prima eroare oprește procesul. Confirmă că tabelele comerciale sunt goale, că politicile există și că accesul anonim este refuzat. Configurează administratorul numai pentru identitatea confirmată. Nu folosi date din demo.
4. Configurează doar variabilele PRO la Production. Păstrează cele opt variabile existente, domeniile, DNS și catalogul public actual. Fișierele private, datele demonstrative, configurația locală și galeria grafică rămân în afara publicării. Sanity nu conține încă modele equipment. Nu seta EQUIPMENT_CATALOG_SOURCE=sanity pentru un catalog gol.
5. După verificări, integrează commitul aprobat în main și urmărește publicarea prin integrarea GitHub existentă. Notează SHA-ul de lansare, ID-ul deploymentului și ora UTC. Verifică din nou toate paginile din public-baseline.json, redirecționările, noindex, accesul pe roluri și posibilitatea deschiderii originale a PDF-urilor. Fără emitere demonstrativă sau modificarea parolei reale.

## Revenire la incident critic

1. Oprește scrierile prin revenirea imediată la frontendul anterior. În proiectul Vercel selectează deploymentul verificat prin ID și folosește Instant Rollback. Alternativ, dintr-o copie legată de același proiect, rulează `vercel rollback dpl_GAe4oHUoz1oeNz1uNv6AyKffppPL --scope stoicaandys-projects --timeout 5m`. Reconfirmă cu `vercel inspect www.andymedia.ro --scope stoicaandys-projects`. Nu modifica DNS. Testează cele 20 de adrese publice și confirmă că PRO nu mai este disponibil prin domeniu. Protejează și deploymentul retras de acces direct.
2. Dintr-un director separat rulează `git fetch origin main`, apoi `git worktree add -b rollback/pro-20261212 ../andymedia-rollback origin/main`. Verifică părinții cu `git show -s --format=%P SHA_LANSARE`. Pentru un merge cu primul părinte main aplică `git revert -m 1 SHA_LANSARE`. Pentru un singur commit simplu aplică `git revert SHA_LANSARE`. Verifică diferențele față de eticheta salvată și păstrează schimbările ulterioare legitime. Testează și integrează revenirea prin fluxul Git normal, fără reset sau force push. Nu debloca publicarea automată înainte de verificarea codului stabil. Dacă depozitul nu este disponibil, recuperează referința cu `git fetch CALE_MAIN_BUNDLE refs/tags/restore/main-pre-pro-20261212:refs/tags/restore/main-pre-pro-20261212`.
3. Versiunea anterioară nu depinde de Supabase. Păstrează schema nouă și toate rândurile. Revocă temporar accesul aplicației la scrieri dacă este necesar, conservă jurnalul migrărilor și exportă starea de incident, inclusiv fișierele Storage. Nu șterge proiectul, nu executa db reset și nu restaura snapshotul gol peste înregistrări noi. Dacă schema e afectată, restaurează copia verificată într-o bază separată și aplică corecția incrementală acolo. Reconciliază tranzacțiile de după backup, utilizatorii Auth, UUID-urile, permisiunile, numerotarea și hashurile PDF-urilor. Reia accesul doar după validarea inventarului și documentelor. Dacă diferențele nu pot fi reconciliate fără pierderi, păstrează site-ul anterior și cere intervenția proprietarului.
4. Nu face rollback la Sanity dacă problema este numai în cod. În cazul unei pierderi editoriale, compară exportul cu o captură curentă și recuperează numai documentele și asset-urile afectate după validarea reviziilor. Păstrează ciornele și actualizările făcute între timp.

## Revenire după actualizarea Setări

Pentru a păstra PRO activă, revino la dpl_7n35WWf4VqZ4XZmpcBZYJMs2trvn și la eticheta restore/pre-settings-1859760. Directorul privat cutover/settings conține before.dump și backup.csv. La verificare Storage nu conținea fișiere. Migrarea 26 este compatibilă cu clientul anterior. Dacă este necesară oprirea prefixului, golește câmpul înainte de revenire. Nu reseta contorul. Conservă setările și snapshoturile. În caz de incident de permisiuni, revocă accesul rolului authenticated la public.business_settings(jsonb) și verifică administratorii înainte de reluare.
