import type { MetadataRoute } from "next";

export function GET() {
  const manifest: MetadataRoute.Manifest = {
    name: "ANDYmedia PRO",
    short_name: "ANDYmedia PRO",
    id: "/gestiune",
    start_url: "/gestiune",
    scope: "/gestiune",
    display: "standalone",
    background_color: "#080808",
    theme_color: "#080808",
    icons: [192,512].map(size=>({src:`/gestiune/icon/${size}`,sizes:`${size}x${size}`,type:"image/png",purpose:"any"})),
  };
  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json" } });
}
