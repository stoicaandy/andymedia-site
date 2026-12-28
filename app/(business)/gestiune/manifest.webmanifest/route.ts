import type { MetadataRoute } from "next";

export function GET() {
  const manifest: MetadataRoute.Manifest = {
    name: "ANDYmedia PRO",
    short_name: "ANDYmedia PRO",
    id: "/gestiune",
    start_url: "/gestiune",
    scope: "/gestiune",
    display: "standalone",
    lang: "ro",
    orientation: "any",
    background_color: "#080808",
    theme_color: "#080808",
    icons: [192, 512].flatMap(size => (["any", "maskable"] as const).map(purpose => ({
      src: `/gestiune/icon/${size}${purpose === "maskable" ? "?mask=1" : ""}`,
      sizes: `${size}x${size}`, type: "image/png", purpose,
    }))),
  };
  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json" } });
}
