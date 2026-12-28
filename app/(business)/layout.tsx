import type { Metadata, Viewport } from "next";
import "@/app/globals.css";
import "./pro.css";
import InstallApp from "./gestiune/InstallApp";
import { Suspense } from "react";
import { businessAccess } from "@/lib/business/server";
import PlatformShell from "./gestiune/PlatformShell";

export const metadata: Metadata = {
  title: "ANDYmedia PRO",
  manifest: "/gestiune/manifest.webmanifest",
  appleWebApp: { capable: true, title: "ANDYmedia PRO", statusBarStyle: "black" },
  icons: { icon: "/gestiune/icon/32", apple: [{ url: "/gestiune/icon/180", sizes: "180x180", type: "image/png" }] },
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = { width:"device-width", initialScale:1, viewportFit:"cover", themeColor:"#080808" };

export default async function BusinessLayout({ children }: { children: React.ReactNode }) {
  const access = await businessAccess();
  return <html lang="ro"><body className="pro min-h-dvh" style={{ background: "#080808", color: "#f4f4f5" }}>
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-0 bg-[linear-gradient(180deg,rgba(0,0,0,.72),#080808_620px),url('/video/hero-poster.jpg')] bg-cover bg-top bg-no-repeat opacity-55" />
    <div className="relative min-h-dvh">{access.db ? <Suspense fallback={null}><PlatformShell>{children}</PlatformShell></Suspense> : children}<InstallApp /></div>
  </body></html>;
}
