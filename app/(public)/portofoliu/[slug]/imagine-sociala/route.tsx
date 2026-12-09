import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { ImageResponse } from "next/og";
import { getPortfolioProject } from "@/sanity/portfolio-content";
import { projectCover } from "@/sanity/portfolio-present";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const project = await getPortfolioProject((await params).slug);
  const photo = project && projectCover(project)?.localUrl;
  if (!photo || !/^\/portofoliu\/portf[1-4]\/\d+\.jpg$/.test(photo)) return new Response(null, { status: 404 });
  const image = await readFile(resolve("public", `.${photo}`));
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#111" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders the local photograph into a social-sized raster. */}
      <img src={`data:image/jpeg;base64,${image.toString("base64")}`} alt="" width={1200} height={630} style={{ objectFit: "cover" }} />
    </div>,
    { width: 1200, height: 630 },
  );
}
