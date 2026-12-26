"use client";

import { useId, useRef, useState } from "react";
import {
  insert, set, setIfMissing, unset, useClient, useFormValue,
  type ArrayOfObjectsInputProps, type ObjectInputProps, type SanityClient,
} from "sanity";
import VideoPreview from "./VideoPreview";
import { videoAddress, videoSource, type StoredVideo } from "./video-source";
import { imageUrl } from "./images";
import { apiVersion } from "./env";
import { captureVideoPoster, inspectMp4, videoUploadHint, videoUploadLimit, preparePhoto } from "./media-upload";

function upload(client: SanityClient, type: "image" | "file", file: Blob, filename: string, progress: (value: number) => void) {
  return new Promise<string>((resolve, reject) => {
    client.observable.assets.upload(type, file, { filename }).subscribe({
      next(event) {
        if (event.type === "progress") progress(event.percent);
        if (event.type === "response") resolve(event.body.document._id);
      },
      error: reject,
    });
  });
}

const reference = (id: string) => ({ _type: "reference", _ref: id });
const button = { display: "inline-block", padding: "10px 12px", border: "1px solid currentColor", borderRadius: 4, cursor: "pointer" };

const photoFormats = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

function PhotoUpload({ multiple, onUploaded }: { multiple: boolean; onUploaded: (id: string, index: number) => void }) {
  const client = useClient({ apiVersion });
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function add(files: File[]) {
    setBusy(true);
    setErrors([]);
    const failed: string[] = [];
    let uploaded = 0;
    try {
      for (const [index, original] of files.entries()) {
        setStatus(`Fotografia ${index + 1} din ${files.length} se pregătește…`);
        try {
          const file = await preparePhoto(original);
          const id = await upload(client, "image", file, file.name, (percent) =>
            setStatus(`Fotografia ${index + 1} din ${files.length}: ${Math.round(percent || 0)}%`));
          onUploaded(id, uploaded);
          uploaded++;
        } catch {
          failed.push(`${original.name}: încărcarea a eșuat. Verifică formatul sau încearcă o copie JPEG.`);
        }
      }
    } finally {
      setErrors(failed);
      setStatus(multiple ? `${uploaded} din ${files.length} fotografii adăugate.` : uploaded ? "Fotografie adăugată." : "");
      setBusy(false);
    }
  }

  return <div style={{ marginBottom: 12 }}>
      <button style={button} type="button" disabled={busy} onClick={() => input.current?.click()}>
        {multiple ? "Alege fotografii" : "Încarcă fotografie optimizată"}
      </button>
      <input ref={input} hidden type="file" multiple={multiple} accept={photoFormats}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length && !busy) void add(files);
        }} />
      {status && <p role="status">{status}</p>}
      {errors.length > 0 && <ul role="alert">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
  </div>;
}

function mediaTitle(title: unknown) {
  return typeof title === "string" && title.trim() ? title.trim() : "ANDYmedia";
}

export function MediaGalleryInput(props: ArrayOfObjectsInputProps) {
  const title = mediaTitle(useFormValue(["title"]));
  return <>
    {!props.readOnly && <PhotoUpload multiple onUploaded={(id, index) => {
      props.onChange([setIfMissing([]), insert([{
        _type: "editorialImage", _key: crypto.randomUUID(), asset: reference(id),
        alt: `${title} – fotografie ${(props.value?.length ?? 0) + index + 1}`,
      }], "after", [-1])]);
    }} />}
    {props.renderDefault(props)}
  </>;
}

export function MediaImageInput(props: ObjectInputProps) {
  const title = mediaTitle(useFormValue(["title"]));
  return <>
    {!props.readOnly && <PhotoUpload multiple={false} onUploaded={(id) => {
      props.onChange([
        setIfMissing({ _type: props.schemaType.name }),
        set(reference(id), ["asset"]),
        setIfMissing(`${title} – fotografie`, ["alt"]),
        unset(["hotspot"]),
        unset(["crop"]),
      ]);
    }} />}
    {props.renderDefault(props)}
  </>;
}

export function MediaVideoInput(props: ObjectInputProps) {
  const client = useClient({ apiVersion });
  const input = useRef<HTMLInputElement>(null);
  const help = useId();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileAsset = (props.value?.file as { asset?: { _ref?: string } } | undefined)?.asset?._ref;
  const video = props.value as StoredVideo | undefined;
  const address = videoAddress(video);
  const [replacement, setReplacement] = useState("");
  const source = videoSource(replacement.trim());
  function replaceSource() {
    if (!source || busy || props.readOnly) return;
    props.onChange([
      setIfMissing({ _type: props.schemaType.name }),
      unset(["file"]), unset(["verifiedAsset"]), unset(["autoPoster"]), unset(["ratio"]),
      ...(source.src ? [unset(["embedUrl"]), set(source.src, ["mp4Url"])] :
        [unset(["mp4Url"]), set(source.address, ["embedUrl"])]),
    ]);
    setReplacement("");
    setStatus("Sursa a fost schimbată. Publică documentul pentru actualizarea website-ului.");
  }

  async function add(file: File) {
    setBusy(true);
    setError("");
    setStatus("Verific formatul video…");
    try {
      if (!/\.mp4$/i.test(file.name) || file.size > videoUploadLimit) throw Error(videoUploadHint);
      await inspectMp4(file);
      const { ratio, poster } = await captureVideoPoster(file);
      const normalized = file.type === "video/mp4" ? file : new Blob([file], { type: "video/mp4" });
      const id = await upload(client, "file", normalized, file.name, (percent) => setStatus(`Încărcare ${Math.round(percent || 0)}%`));
      let posterRef: string | undefined;
      if (poster) {
        try { posterRef = await upload(client, "image", poster, "poster-video.jpg", () => {}); } catch { /* Posterul rămâne opțional. */ }
      }
      props.onChange([
        setIfMissing({ _type: props.schemaType.name }),
        unset(["embedUrl"]), unset(["mp4Url"]),
        set({ _type: "file", asset: reference(id) }, ["file"]),
        set(id, ["verifiedAsset"]),
        ...(ratio ? [set(ratio, ["ratio"])] : [unset(["ratio"])]),
        ...(posterRef ? [set({ _type: "editorialImage", asset: reference(posterRef), alt: "Cadru din videoclip" }, ["autoPoster"])] : [unset(["autoPoster"])]),
      ]);
      setStatus(posterRef ? "Fișier și poster automat adăugate." : "Fișier adăugat. Poți alege un poster manual.");
    } catch (failure) {
      setStatus("");
      setError(failure instanceof Error && failure.message === videoUploadHint
        ? videoUploadHint : "Fișierul nu a putut fi verificat sau încărcat. Verifică formatul și conexiunea.");
    } finally { setBusy(false); }
  }

  return <>
    {address && <VideoPreview key={address} url={address} title={video?.title} poster={imageUrl(video?.poster ?? video?.autoPoster)} />}
    {!props.readOnly && <div style={{ marginBlock: 12 }}>
      <label style={{ display: "grid", gap: 8, marginBottom: 8 }}>Adresă nouă · MP4 local sau HTTPS, YouTube, Shorts, Vimeo
        <input style={{ padding: 10, border: "1px solid currentColor", borderRadius: 4, minWidth: 0 }}
          value={replacement} placeholder="/noutati/video.mp4" onChange={event => setReplacement(event.target.value)} />
      </label>
      <button style={button} type="button" disabled={busy || !source} onClick={replaceSource}>Schimbă sursa</button>
      {replacement && !source && <p role="alert">Adresa video nu este validă.</p>}
      <p id={help}>{videoUploadHint}</p>
      <button style={button} aria-describedby={help} type="button" disabled={busy}
        onClick={() => input.current?.click()}>{fileAsset ? "Înlocuiește fișierul MP4" : "Alege un fișier MP4"}</button>
      {typeof fileAsset === "string" && <button style={button} type="button" disabled={busy} onClick={() => {
        props.onChange([unset(["file"]), unset(["verifiedAsset"]), unset(["ratio"]), unset(["autoPoster"])]);
        setStatus("");
      }}>Elimină fișierul</button>}
      <input ref={input} hidden type="file" accept="video/mp4,.mp4,video/quicktime,.mov"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file && !busy) void add(file);
        }} />
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
    </div>}
    {props.renderDefault(props)}
  </>;
}
