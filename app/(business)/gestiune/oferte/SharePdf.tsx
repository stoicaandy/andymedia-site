"use client";

import { useEffect, useState } from "react";
import { primary, secondary } from "../ui";

export default function SharePdf({ href, number, label = "Ofertă" }: { href: string; number: string; label?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!navigator.share || !navigator.canShare) return;
    const controller = new AbortController();
    void fetch(href, { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok || response.headers.get("content-type") !== "application/pdf") return;
      const filename = response.headers.get("content-disposition")?.match(/filename="([\w.-]+\.pdf)"/i)?.[1];
      const pdf = new File([await response.blob()], filename ?? `ANDYmedia-${number.replace(/[^\d-]/g, "-")}.pdf`, { type: "application/pdf" });
      if (!controller.signal.aborted && navigator.canShare({ files: [pdf] })) setFile(pdf);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [href, number]);

  return <div>
    <div className="flex flex-wrap gap-2">
      <a className={primary} href={href}>Descarcă PDF original</a>
      {file && <button className={secondary} type="button" onClick={async () => {
        try { await navigator.share({ files: [file], title: `${label} ANDYmedia ${number}` }); }
        catch (error) {
          if (!(error instanceof DOMException && error.name === "AbortError")) setNotice("Descarcă PDF-ul și distribuie-l din aplicația Fișiere.");
        }
      }}>Distribuie PDF</button>}
    </div>
    {notice && <p role="status" className="mt-2 text-sm text-zinc-400">{notice}</p>}
  </div>;
}
