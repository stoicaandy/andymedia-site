# ANDYmedia PRO · staging privat

Configurația este pregătită pentru o instanță separată. Nu există un endpoint publicat. Fără un proiect Supabase nou, un proiect Sanity de test, o adresă HTTPS și acces privat de pe dispozitive, testele externe rămân neexecutate. Nu folosi instanța locală demonstrativă cu utilizatori sintetici ca server de rețea.

## Configurare de către operator

1. Creează resurse **exclusiv de test**. Nu clona producția. Folosește un proiect Supabase gol cu Auth, Storage și PostgREST, un proiect Sanity diferit cu datasetul `andymedia-pro-dev` și date fictive. Tokenul de editare trebuie să aibă acces doar la acel proiect. Dacă datasetul e privat, configurează și tokenul de citire. Nu folosi imagini confidențiale pentru probele CDN.
2. Pe calculatorul gazdă copiază `staging/environment.example` în `.andymedia-local/staging.env` cu permisiuni de citire limitate la operator. Folosește valori din managerul de secrete. Nu introduce chei în Git, chat sau variabile NEXT_PUBLIC. Originea trebuie să aibă forma https://staging-pro.domeniul-de-test, fără slash final. Verifică manual că proiectele sunt de test. Validarea locală poate respinge identificatori cunoscuți, însă nu certifică proprietatea resurselor.
3. Verifică independent identificatorul Supabase în consola proiectului gol. Aplică migrările din supabase/migrations în ordine **exclusiv pe proiectul de test** după autorizarea instanței. Scriptul de lansare nu execută SQL. Creează un utilizator de test în Auth și asociază UUID-ul lui în business_admins pe proiectul de test. Nu folosi conturi reale de tehnicieni. Verifică politicile RLS, bucketul privat andymedia-private și politicile Storage, inclusiv citirea de către tehnician doar la alocare.
4. Menține înscrierea liberă oprită. Configurează în Supabase Auth adresa site-ului de test și transportul SMTP către o căsuță izolată. Pentru Invite user, Magic Link și Reset Password folosește mesajul corespunzător de mai jos. Formularele din PRO folosesc codul numeric, fără parametri secreți în URL. [Șabloane Supabase](https://supabase.com/docs/guides/auth/auth-email-templates) și [verificarea codurilor](https://supabase.com/docs/reference/javascript/auth-verifyotp).
5. Rulează `node scripts/staging.mjs selftest`, apoi `npm.cmd run staging:check` și `npm.cmd run staging:serve`. Primul test folosește identificatori fictivi. Al doilea validează configurația locală. Ultimul compilează separat și pornește aplicația pe 127.0.0.1, portul 3175. Scriptul nu deschide porturi în firewall, nu trimite invitații și nu activează publicarea pe internet. Nu rula proiectul dintr-o copie care conține secrete de producție.
6. Conectează laptopul, telefonul și tableta la aceeași rețea VPN privată. Exemplul Caddyfile cere STAGING_HOST (numele din certificat), STAGING_VPN_IP, STAGING_CLIENT_CIDR, STAGING_CERT și STAGING_CERT_KEY în mediul serviciului proxy. Folosește o adresă de ascultare și un interval de clienți strict private, DNS intern și certificat acceptat de dispozitive. Verifică fișierul cu `caddy validate --config staging/Caddyfile --adapter caddyfile` înainte de activare. Proxy-ul trebuie să păstreze Host și să transmită X-Forwarded-Proto https. Portul aplicației rămâne pe loopback. [Regulile de acces Caddy](https://caddyserver.com/docs/caddyfile/matchers).

## Conținutul mesajelor de test

- Invitație · „ANDYmedia PRO de test. Alege Invitație la /gestiune/cont?cod=1 și introdu codul {{ .Token }}.”
- Magic Link · „Alege Cod pentru cont existent la /gestiune/cont?cod=1 și introdu {{ .Token }}.”
- Reset Password · „Alege Recuperare la /gestiune/cont?cod=1 și introdu {{ .Token }}.”

În șabloane completează adresa HTTPS de test înaintea căii. Nu salva codurile în jurnal. Pentru o invitație neconfirmată, verifică adresa și anulează invitația dacă nu mai e necesară. Suspendarea blochează drepturile PRO și revocă abonamentele personale. Contul Supabase Auth rămâne disponibil pentru reactivare.

## Probe de acceptare

- Verifică din afara VPN că aplicația nu răspunde. Pe laptop verifică accesul, sesiunea HTTPS, Setări → Contul meu, modificarea datelor, parola greșită și parola nouă.
- Creează trei persoane sintetice. Configurează una pentru program personal, una cu logistică și una suspendată. Verifică invitația, OTP expirat, o adresă diferită, retrimiterea și recuperarea. Verifică separat accesul la situația financiară proprie și suspendarea în timpul unei sesiuni.
- În Sanity salvează o încadrare cu precizie mare. În PRO modifică numai ALT. Compară crop și hotspot înainte și după. Testează portret, landscape, pătrat, panoramă și HEIC preluat direct din Camera iPhone.
- În inventar verifică diferențele, modifică sursa în altă sesiune și încearcă aplicarea comparației vechi. Verifică blocarea, apoi repetă cu datele curente. Compară stocul publicat cu stocul operațional ajustat.
- Descarcă și scanează QR-uri de test fără sesiune, cu un tehnician alocat și cu unul nealocat. Verifică accesul la fotografie pe iPad în ambele orientări.
- Pe iPhone abonează Apple Calendar la fluxul HTTPS de test prin VPN. Schimbă ora evenimentului, verifică actualizarea și revocă abonamentul. Tratează URL-ul ca secret. Un serviciu extern de sincronizare poate să nu aibă acces prin VPN.
- Emite oferte și documente logistice sintetice, schimbă numele clientului, verifică filtrarea și compară SHA-256 al PDF-ului original cu cel descărcat. Nu folosi drept documente de lucru PDF-urile grafice demonstrative.
- Oprește proxy-ul și procesul de test după probe. Revocă abonamentele, codurile și cheile temporare conform procedurii mediului de test.
