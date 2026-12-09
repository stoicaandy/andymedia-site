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
