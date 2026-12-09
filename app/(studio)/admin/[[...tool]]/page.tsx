import { NextStudio } from "next-sanity/studio";
import config from "@/sanity.config";
import { projectId } from "@/sanity/env";

export default function StudioPage() {
  if (!projectId) {
    return <main style={{ padding: 24, fontFamily: "system-ui" }}>
      <h1>Administrare editorială ANDYmedia</h1>
      <p>Configurează proiectul Sanity ANDYmedia pentru a deschide Studio.</p>
    </main>;
  }
  return <NextStudio config={config} />;
}
