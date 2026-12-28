export const dynamic = "force-dynamic";

// Keep the worker independent of Next.js chunks and of the visitor's session.
export function GET() {
  const version = process.env.VERCEL_GIT_COMMIT_SHA || "local-1";
  const worker = `
const prefix = "andymedia-pro-icons-";
const cacheName = prefix + ${JSON.stringify(version)};
const icons = ["/gestiune/icon/192", "/gestiune/icon/512"];
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(cacheName);
      for (const path of icons) {
        const response = await fetch(path, { credentials: "omit", redirect: "error" });
        if (response.ok && response.headers.get("content-type") === "image/png") await cache.put(path, response);
      }
    } catch { /* Installation also works with storage disabled. */ }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    try {
      const names = await caches.keys();
      await Promise.all(names.filter(n => n.startsWith(prefix) && n !== cacheName).map(n => caches.delete(n)));
    } finally { await self.clients.claim(); }
  })());
});
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !(url.pathname === "/gestiune" || url.pathname.startsWith("/gestiune/"))) return;
  if (icons.includes(url.pathname) && !url.search) {
    event.respondWith(fetch(req).catch(async () => (await caches.match(req, { cacheName })) || Response.error()));
    return;
  }
  if (req.mode !== "navigate" || !req.headers.get("accept")?.includes("text/html") ||
      /[.](pdf|ics)$|[/](api|pdf|fisier|descarca)([/]|$)/i.test(url.pathname)) return;
  event.respondWith(fetch(req).catch(() => new Response(
    '<!doctype html><html lang="ro"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ANDYmedia PRO · Offline</title>' +
    '<body style="background:#080808;color:white;font:16px/1.6 system-ui;max-width:28rem;margin:20vh auto;padding:1.5rem">' +
    '<main><strong style="color:#D4AF37">ANDYmedia PRO</strong><h1>Conexiune întreruptă</h1>' +
    '<p>Datele private sunt disponibile doar online. Verifică internetul și reîncearcă. Modificările nu se sincronizează offline.</p>' +
    '<a style="color:#D4AF37" href="/gestiune">Reîncearcă</a></main></body></html>',
    {status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'"}})));
});
`;
  return new Response(worker, {headers:{
    "Content-Type":"text/javascript; charset=utf-8", "Service-Worker-Allowed":"/gestiune",
    "Cache-Control":"no-cache, no-store, must-revalidate", "X-Content-Type-Options":"nosniff",
  }});
}
