# Administrare editorială ANDYmedia

Studio este disponibil la `/admin`. Rutele `/noutati/admin` și `/oferte/admin` deschid direct listele respective. Accesul editorial este acordat prin conturile și rolurile Sanity ale proiectului ANDYmedia.

## Configurare locală

1. Revendică proiectul separat `h1hfty3l`. Datasetul configurat este `production`.
2. În fișierul local `.env.local`, setează `NEXT_PUBLIC_SANITY_PROJECT_ID=h1hfty3l` și `NEXT_PUBLIC_SANITY_DATASET=production`. Rulează `npm run dev` și deschide `http://localhost:3000/admin`. Dacă folosești alt port sau hostname, adaugă originea exactă în Sanity Manage → API → CORS Origins, cu credentials.
3. Lasă temporar `SANITY_USE_LEGACY_CONTENT=1` pentru revizia locală a site-ului în paralel cu Studio. Elimină variabila după ce ai publicat materialele migrate și vrei ca site-ul local să afișeze conținutul din Sanity.

## Migrarea celor patru materiale

- `npm run sanity:migrate` verifică inventarul și existența fișierelor locale.
- Dacă ai o sesiune CLI Sanity cu acces la proiect, rulează `npx sanity exec scripts/migrate-editorial.ts --with-user-token -- --write-drafts --project=h1hfty3l`. Alternativ, creează un token API **Editor** în Sanity Manage → API → Tokens, păstrează-l temporar în `SANITY_MIGRATION_TOKEN` și rulează `npm run sanity:migrate -- --write-drafts --project=h1hfty3l`. Ambele comenzi încarcă imaginile și creează patru ciorne. Rulările ulterioare păstrează documentele existente și raportează coliziunile de slug.
- Verifică și publică din Studio noutatea `din-2017` și cele trei oferte `oferta1`, `oferta2`, `oferta3`. Imaginile devin asset-uri Sanity. Filmul de 53 MB rămâne la `/noutati/video-2017.mp4`, iar linkurile noutății sunt editabile în Studio. Prețurile „de la” rămân în titluri, iar câmpurile de preț exact și datele necunoscute rămân goale.
- Verifică homepage-ul, listele, URL-urile individuale, formularul de ofertare și sitemap-ul cu sursa Sanity activă. Odată activată, sursa Sanity este autoritară inclusiv pentru retrageri și arhivări.

Pentru testul local de publicare, pornește site-ul cu sursa Sanity activă și deschide întâi pagina unei ciorne. Adresa trebuie să răspundă cu 404. Publică materialul din Studio, apoi reîncarcă pagina și sitemap-ul după revalidarea cache-ului de 60 de secunde. Prima cerere după expirare poate primi încă răspunsul vechi în timp ce Next.js regenerează pagina în fundal.

## Pregătirea pentru producție

1. În **Vercel → proiectul ANDYmedia → Settings → Environment Variables**, adaugă valorile de mai jos pentru mediul **Production**.

   | Variabilă | Valoare |
   | --- | --- |
   | `NEXT_PUBLIC_SANITY_PROJECT_ID` | `h1hfty3l` |
   | `NEXT_PUBLIC_SANITY_DATASET` | `production` |
   | `SANITY_REVALIDATE_SECRET` | Copiază valoarea din fișierul local ignorat de Git `.env.production.local`. Marcheaz-o **Sensitive** în Vercel. |
   | `INDEXNOW_KEY` | Copiază valoarea din `.env.production.local`. Este cheia de verificare publicată deja în `public/`. |

   Datasetul este public pe Sanity Free. Lasă `SANITY_API_READ_TOKEN`, `SANITY_MIGRATION_TOKEN` și `SANITY_USE_LEGACY_CONTENT` neconfigurate în Production. Păstrează variabilele existente ale formularului.
2. În **Sanity Manage → ANDYmedia → API → CORS Origins**, verifică `https://www.andymedia.ro` și `http://localhost:3000` cu **Allow credentials**. Aceste origini sunt deja configurate.
3. În **Sanity Manage → ANDYmedia → API → Webhooks**, verifică webhookul dezactivat **ANDYmedia — Production editorial cache** (`FroE0qZukhNP1vwV`). Este configurat pentru datasetul `production`, metoda `POST`, URL-ul `https://www.andymedia.ro/api/sanity/revalidate`, API version `v2025-02-19` și evenimentele **Create**, **Update** și **Delete**. Evenimentele pentru ciorne și versiuni sunt dezactivate.
4. După aprobarea finală, publică integrarea pe Vercel. Acel build preia configurația Production. Când `https://www.andymedia.ro/admin` și paginile editoriale sunt disponibile, activează webhookul în Sanity.
5. Publică o modificare editorială reală din Studio. Verifică în **Webhooks → Attempt log** răspunsul HTTP 200 și confirmă actualizarea homepage-ului, listei, paginii individuale și sitemap-ului pe domeniul public. Verifică răspunsurile IndexNow în logurile Vercel. Publicările editoriale ulterioare folosesc webhookul și nu pornesc un build.

Filtru

```groq
coalesce(after()._type, before()._type) in ["news", "offer"]
  && !(coalesce(after()._id, before()._id) in path("drafts.**"))
  && !(coalesce(after()._id, before()._id) in path("versions.**"))
```

Proiecție

```groq
{
  "type": coalesce(after()._type, before()._type),
  "slug": after().slug.current,
  "previousSlug": before().slug.current
}
```

Webhookul invalidează cache-ul editorial și paginile afectate. Citirile din Sanity au și revalidare la 60 de secunde. Pentru IndexNow, setează `INDEXNOW_KEY` la valoarea cheii de verificare deja publicate în `public/`. Trimiterile IndexNow rulează numai în mediul Vercel Production.

## Operare

- **Ciornă, publicare, retragere.** Folosește acțiunile Sanity. Pentru arhivare, bifează **Arhivat** și publică modificarea. Paginile retrase sau arhivate ies din liste și sitemap.
- **Oferte.** Setează perioada și statusul editorial. O ofertă expirată își păstrează pagina și afișează mesajul de expirare. Homepage-ul afișează ofertele active selectate pentru el.
- **Multimedia.** Câmpul MP4 acceptă clipuri de până la 20 MiB la validarea publicării. Sanity Free include 100 GB spațiu pentru asset-uri și 100 GB trafic pe lună, iar încărcarea în Content Lake are o limită de cinci minute. Pentru clipuri mari folosește YouTube, Vimeo sau un MP4 pe hosting video extern. [Planuri Sanity](https://www.sanity.io/pricing) · [Limite Content Lake](https://www.sanity.io/docs/content-lake/technical-limits)
- **Planul Free.** Dataseturile sunt publice, iar ciornele necesită autentificare. Fișierele încărcate sunt accesibile prin URL-ul lor de asset. Rolul de utilizator **Administrator** permite publicarea în Studio. Tokenul API **Editor** este disponibil separat pentru scripturi, iar proiectul include două webhookuri. [Planuri Sanity](https://www.sanity.io/pricing) · [Roluri și permisiuni](https://www.sanity.io/docs/content-lake/roles-concepts)

## Portofoliu

- Studio are secțiunea **Portofoliu**, accesibilă și prin `/portofoliu/admin`. Pentru un proiect simplu, completează titlul, generează slugul și scrie descrierea scurtă. Pentru date documentate doar la nivel de lună folosește `AAAA-LL`.
- În **Galerie → Alege fotografii**, poți selecta mai multe fișiere. Verifică textele alternative generate, personalizează-le și reordonează elementele în galeria Studio. Prima fotografie devine coperta când câmpul **Imagine principală** este gol.
- Pentru HEIC/HEIF, formularul creează o copie JPEG folosind decodarea browserului sau biblioteca încărcată la cerere. Fișierele pe care decodorul local nu le poate deschide merg la Content Lake în formatul sursă, care acceptă HEIF. Fotografiile mari decodate local sunt redimensionate până la 3000 px pe latura lungă. [Formate și limite Sanity](https://www.sanity.io/docs/content-lake/technical-limits) · [heic-to, cod sursă și licență LGPL-3.0](https://github.com/hoppergee/heic-to)
- **Adaugă video** din meniul galeriei. Pentru upload direct, folosește MP4 de maximum 20 MiB, H.264 și audio AAC-LC sau fără audio. Formularul verifică efectiv codecurile, încearcă să extragă un cadru în browser și acceptă un poster manual. Pentru linkuri externe MP4, folosește aceeași combinație de codecuri; clipurile vechi de pe andymusic.ro au fost verificate pe baza antetelor fișierelor.
- Sanity Content Lake stochează videoclipul încărcat ca fișier. MOV și HEVC trebuie convertite în prealabil sau distribuite printr-un serviciu video care le acceptă. FFmpeg rulat local nu implică un abonament. Pentru transcodare găzduită, Mux Free include până la 10 clipuri și 100.000 de minute de livrare pe lună. Cloudflare Stream include transcodarea și facturează USD 5/lună pentru 1.000 de minute stocate și USD 1 pentru 1.000 de minute livrate. [Prețuri Mux](https://www.mux.com/pricing) · [Prețuri Cloudflare Stream](https://developers.cloudflare.com/stream/pricing/)

### Migrare și lansare Portofoliu

Cele patru ciorne păstrează slug-urile, lunile cunoscute, serviciile, cele 18 fotografii și cele patru surse video. Clipul pentru `portf3` a fost restaurat din Git la adresa originală. Scriptul de import păstrează documentele existente la reluare:

```powershell
npx.cmd sanity exec scripts/migrate-portfolio.ts --with-user-token -- --write-drafts --project=h1hfty3l
```

Când proiectul Sanity este configurat, site-ul local și cel public citesc Portofoliul din Sanity și afișează numai documentele publicate și nearhivate. După aprobarea lansării, coordonează publicarea celor patru proiecte cu deploy-ul, astfel încât lista publică să aibă conținut la trecerea pe Sanity.

După deploy, extinde filtrul webhookului existent **ANDYmedia — Production editorial cache** la `coalesce(after()._type, before()._type) in ["news", "offer", "portfolio"]`. Păstrează cele două excluderi pentru ciorne și versiuni, proiecția, trigger-ele și secretul existent. Verifică o publicare și o retragere în logurile webhookului, în lista Portofoliu și în sitemap.

## Încărcarea media în cele trei secțiuni

Portofoliu, Noutăți și Oferte folosesc același flux de încărcare. În galerii, **Alege fotografii** primește selecții multiple. Pentru copertă, poster manual, Open Graph sau o imagine inserată în text, folosește **Încarcă fotografie optimizată**. Selectorul de asset-uri Sanity rămâne disponibil pentru imaginile deja încărcate.

Selectorul MP4 verifică aceleași codecuri și aceeași limită de 20 MiB și încearcă să extragă un cadru în browser. Un poster ales manual are prioritate. Linkurile și fișierele video editoriale existente rămân compatibile cu schema. Conversia MOV/HEVC în MP4 H.264/AAC se face înainte de upload, cu opțiunile de mai sus.

## Catalogul Servicii

- În Studio, deschide `/servicii/admin`. Cele 14 documente importate acoperă cele 11 secțiuni existente și producția tehnică, broadcastul și închirierea de echipamente din catalogul SEO. Ancorele migrate rămân stabile. Secțiunile **Podium și scenă modulară** și **Schelă aluminiu și Truss** preiau dimensiunile și cantitățile din `gear-table.ts` după pozițiile selectate.
- Pe calculator, `/servicii?previzualizare=1` arată catalogul original pentru verificarea designului. Ruta normală `/servicii` citește doar catalogul publicat. Metadatele SEO ale fiecărui serviciu alimentează entitățile Schema.org. Sitemap-ul păstrează o singură adresă canonică pentru pagină, deoarece fragmentele sunt ancore.
- În Noutăți, Oferte și Portofoliu, câmpul **Servicii asociate** permite selecția multiplă. Pagina Servicii afișează automat proiectele publicate și ofertele active care indică serviciul. Etichetele tehnice originale ale proiectelor rămân disponibile. Referințele sunt slabe pentru ca un serviciu să poată fi retras fără să blocheze documentele asociate.
- Reluarea importului folosește `npx.cmd sanity exec scripts/migrate-services.ts --with-user-token -- --write-drafts --project=h1hfty3l`. Scriptul păstrează documentele și asocierile existente. După aprobare, verifică și publică întâi catalogul, apoi ciornele cu asocieri, coordonat cu lansarea site-ului.
- După lansarea endpointului actualizat, extinde filtrul webhookului existent la `coalesce(after()._type, before()._type) in ["news", "offer", "portfolio", "service"]`. Păstrează excluderile pentru ciorne și versiuni. Evenimentele Servicii trimit către IndexNow pagina canonică `/servicii`, fără fragmente.
