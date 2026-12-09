import type { Metadata } from "next";
export { viewport } from "next-sanity/studio";

export const metadata: Metadata = {
  title: "Administrare editorială | ANDYmedia",
  robots: { index: false, follow: false },
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ro"><body style={{ margin: 0 }}>{children}</body></html>;
}
