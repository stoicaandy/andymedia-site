"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { unitUuid } from "@/lib/business/units";
import { secondary } from "../ui";

export default function UnitScanner() {
  const video = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    async function start() {
      try {
        const { default: decode } = await import("jsqr");
        if (stopped) return;
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } });
        const player = video.current;
        if (stopped || !player) { stream.getTracks().forEach(track => track.stop()); return; }
        player.srcObject = stream;
        await player.play();
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", { willReadFrequently: true });
        function frame() {
          if (stopped || !context || !player) return;
          if (player.videoWidth) {
            canvas.width = Math.min(720, player.videoWidth);
            canvas.height = Math.round(player.videoHeight * canvas.width / player.videoWidth);
            context.drawImage(player,0,0,canvas.width,canvas.height);
            const image = context.getImageData(0,0,canvas.width,canvas.height);
            const code = decode(image.data,image.width,image.height,{ inversionAttempts: "dontInvert" });
            if (code) {
              const url = URL.parse(code.data);
              const id = url?.pathname.slice("/gestiune/u/".length) ?? "";
              if (url?.origin === window.location.origin && url.pathname.startsWith("/gestiune/u/") && unitUuid.test(id)) {
                setActive(false);
                router.push("/gestiune/u/" + id);
                return;
              }
              setMessage("Codul nu aparține acestei instanțe ANDYmedia PRO.");
            }
          }
          timer = setTimeout(frame,200);
        }
        frame();
      } catch {
        if (!stopped) { setMessage("Camera nu este disponibilă. Introdu numărul de inventar."); setActive(false); }
      }
    }
    void start();
    return () => { stopped = true; clearTimeout(timer); stream?.getTracks().forEach(track => track.stop()); };
  },[active,router]);

  return <div className="grid gap-3">
    <button className={secondary} type="button" onClick={() => {setMessage(""); setActive(current => !current);}}>
      {active ? "Oprește camera" : "Scanează cod QR"}
    </button>
    {active && <video ref={video} className="w-full max-w-sm rounded-lg" muted autoPlay playsInline aria-label="Imaginea camerei pentru scanare" />}
    {message && <p role="status">{message}</p>}
  </div>;
}
