import {pageCopy} from "@/sanity/page-copy";
import type { Metadata } from "next";
import { Suspense } from "react";
import ApplyForm from "./ApplyForm";
import { getEditorPage } from "@/sanity/local-editorial";

const originalMetadata: Metadata = {
  title: "Booking — Aplică să apari pe ANDYmedia",
  description:
    "Ești trupă, DJ, artist sau foto-video? Aplică pentru listare în zona de booking ANDYmedia.",
  alternates: { canonical: "/booking" },
};

export default async function BookingPage() {
  const content = await getEditorPage("booking");
  return (
    <main className="relative min-h-screen text-white">
      <div className="relative z-10 pt-20 md:pt-24">
        <section>
          <div className="mx-auto max-w-6xl px-6 md:px-10 pt-6 pb-10 md:pt-7 md:pb-12">
            <p className="text-[11px] uppercase tracking-[0.26em] text-zinc-200/70">{content?.copy?.copyc87f61177cf2 || pageCopy["booking"].copyc87f61177cf2}</p>

            <h1 className="mt-2 text-xl md:text-2xl font-medium leading-tight text-white/95">
              {content?.title || "Aplică pentru listare"} <span className="text-brand">.</span>
            </h1>

            <p className="mt-2 text-sm md:text-base text-zinc-300/85 leading-snug max-w-3xl">
              {content?.description || "Trimite datele de bază + linkuri oficiale. Revenim rapid cu pașii pentru publicare."}
            </p>

            <div className="mt-6">
              <Suspense fallback={<div className="text-sm text-zinc-300/85">Se încarcă...</div>}>
                <ApplyForm />
              </Suspense>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export async function generateMetadata():Promise<Metadata>{
  const page=await getEditorPage("booking");
  if(!page?.seoTitle&&!page?.seoDescription)return originalMetadata;
  const overrides={...(page.seoTitle?{title:page.seoTitle}:{}),...(page.seoDescription?{description:page.seoDescription}:{})};
  return {...originalMetadata,...overrides,openGraph:{...originalMetadata.openGraph,...overrides},twitter:{...originalMetadata.twitter,...overrides}};
}
