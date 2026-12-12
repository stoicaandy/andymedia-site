import type { NextConfig } from "next";

const pdfAssets = [
  "./public/logo/logo.svg",
  "./node_modules/@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf",
  "./node_modules/@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf",
];

const nextConfig: NextConfig = {
  ...(process.env.ANDYMEDIA_STAGE==="isolated"?{distDir:".andymedia-local/staging-next"}:{}),
  ...(process.env.ANDYMEDIA_LOCAL_PERSISTENT==="1"&&process.env.NODE_ENV==="development"?{distDir:".andymedia-local/next"}:{}),
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  serverExternalPackages: ["pdfkit", "sharp"],
  outputFileTracingIncludes: { "/gestiune/oferte/**": pdfAssets, "/gestiune/tarife/pdf": pdfAssets,
    "/gestiune/documente-logistice/pdf": pdfAssets, "/gestiune/unitati/etichete": pdfAssets,
    "/gestiune/icon/**": ["./public/logo/logo.svg"] },
  logging: { serverFunctions: false, incomingRequests: { ignore: [/\/gestiune\/calendar\/abonament\//] } },
  reactStrictMode: true,
  trailingSlash: false,
  htmlLimitedBots: /.*/,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      ...(process.env.NODE_ENV === "development" && process.env.ANDYMEDIA_SNAPSHOT_IMAGES === "1" ?
        [{ protocol: "https", hostname: "cdn.sanity.io", pathname: "/images/h1hfty3l/production/**" } as const] : []),
      { protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**", search: "" },
      { protocol: "https", hostname: "i.vimeocdn.com", pathname: "/video/**" },
      ...(process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ? [{
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: `/images/${process.env.NEXT_PUBLIC_SANITY_PROJECT_ID}/${process.env.NEXT_PUBLIC_SANITY_DATASET || "production"}/**`,
      } as const] : []),
    ],
  },
  async headers() {
    const editorial = ["/admin/:path*", "/noutati/admin", "/oferte/admin", "/portofoliu/admin", "/servicii/admin", "/echipamente/admin"].map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }));
    return [...editorial, { source: "/gestiune/:path*", headers: [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Cache-Control", value: "private, no-store" },
    ] }];
  },
};

export default nextConfig;
