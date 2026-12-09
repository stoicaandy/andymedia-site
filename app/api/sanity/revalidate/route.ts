import { isValidSignature, SIGNATURE_HEADER_NAME } from "@sanity/webhook";
import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { SITE_URL } from "@/app/data/site";
import { editorialPath, editorialTag, sections, slugPattern } from "@/sanity/editorial";

type Event = { type?: unknown; slug?: unknown; previousSlug?: unknown };

async function notifyIndexNow(paths: string[]) {
  const key = process.env.INDEXNOW_KEY;
  if (!key || !/^[a-zA-Z0-9-]{8,128}$/.test(key) || !paths.length) return;
  const origin = new URL(SITE_URL);
  try {
    const response = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        host: origin.host, key, keyLocation: new URL(`/${key}.txt`, origin).href,
        urlList: paths.map((path) => new URL(path, origin).href),
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) console.warn("IndexNow submission returned", response.status);
  } catch {
    console.warn("IndexNow submission failed");
  }
}

export async function POST(request: Request) {
  const secret = process.env.SANITY_REVALIDATE_SECRET;
  if (!secret) return Response.json({ ok: false }, { status: 503 });
  const signature = request.headers.get(SIGNATURE_HEADER_NAME);
  if (!signature) return Response.json({ ok: false }, { status: 401 });
  const rawBody = await request.text();
  if (!(await isValidSignature(rawBody, signature, secret).catch(() => false))) {
    return Response.json({ ok: false }, { status: 401 });
  }

  let event: Event | null;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const type = event?.type;
  if (type !== "news" && type !== "offer") return Response.json({ ok: false }, { status: 400 });

  const slugs = [event?.slug, event?.previousSlug].filter((slug): slug is string =>
    typeof slug === "string" && slug.length <= 96 && slugPattern.test(slug) && slug !== "admin",
  );
  const detailPaths = [...new Set(slugs.map((slug) => editorialPath(type, slug)))];
  const listingPath = `/${sections[type].path}`;
  revalidateTag(editorialTag, { expire: 0 });
  for (const path of ["/", listingPath, "/sitemap.xml", ...detailPaths]) revalidatePath(path);
  if (type === "offer") revalidatePath("/cere-oferta");
  if (process.env.VERCEL_ENV === "production") after(() => notifyIndexNow(detailPaths));
  return Response.json({ ok: true });
}
