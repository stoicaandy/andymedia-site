export const videoUploadLimit = 20 * 1024 * 1024;
export const videoUploadHint = "Alege MP4 cu video H.264 și audio AAC-LC (sau fără audio), maximum 20 MiB. Pentru MOV, HEVC sau clipuri mai mari, convertește fișierul ori folosește YouTube/Vimeo.";

export async function inspectMp4(file: Blob) {
  const { createFile, MP4BoxBuffer } = await import("mp4box");
  const buffer = MP4BoxBuffer.fromArrayBuffer(await file.arrayBuffer(), 0);
  return new Promise<void>((resolve, reject) => {
    try {
      const parser = createFile(false);
      parser.onError = () => reject(new Error(videoUploadHint));
      parser.onReady = ({ brands, videoTracks, audioTracks }) => {
        const [video] = videoTracks;
        if (brands.includes("qt  ") || videoTracks.length !== 1 ||
          !/^avc1\.(42|4d|58|64)[0-9a-f]{4}$/i.test(video.codec) ||
          !audioTracks.every(({ codec }) => codec === "mp4a.40.2")) {
          reject(new Error(videoUploadHint));
          return;
        }
        resolve();
      };
      parser.appendBuffer(buffer);
      parser.flush();
      reject(new Error(videoUploadHint));
    } catch (error) {
      reject(error);
    }
  });
}

function jpeg(canvas: HTMLCanvasElement, type = "image/jpeg") {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.88));
}

function frame(source: CanvasImageSource, width: number, height: number, limit: number) {
  const scale = Math.min(1, limit / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw Error("Browserul nu a putut pregăti imaginea.");
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function preparePhoto(file: File) {
  const heif = /\.(heic|heif)$/i.test(file.name) || /^image\/hei[cf]$/i.test(file.type);
  if (!heif && !/\.(jpe?g|png|webp)$/i.test(file.name) && !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
    throw Error("Selectează o imagine JPEG, PNG, WebP sau HEIC/HEIF.");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    if (!heif) throw Error("Fișierul nu a putut fi deschis ca imagine.");
    try {
      const { heicTo } = await import("heic-to/next");
      bitmap = await heicTo({ blob: file, type: "bitmap" });
    } catch {
      return file; // Content Lake can ingest HEIF that the local decoder cannot handle.
    }
  }
  try {
    if (!heif && Math.max(bitmap.width, bitmap.height) <= 3000 && file.size <= 2 * 1024 * 1024) return file;
    const type = /png|webp/i.test(file.type || file.name) ? "image/webp" : "image/jpeg";
    const blob = await jpeg(frame(bitmap, bitmap.width, bitmap.height, 3000), type);
    if (!blob || (type === "image/webp" && blob.type !== type)) return file;
    return new File([blob], file.name.replace(/\.[^.]*$/, "") + (type === "image/webp" ? ".webp" : ".jpg"), { type });
  } finally {
    bitmap.close();
  }
}

export async function captureVideoPoster(file: File): Promise<{ poster?: Blob; ratio?: number }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    return await new Promise((resolve) => {
      const timer = setTimeout(() => resolve({}), 4000);
      video.onerror = () => { clearTimeout(timer); resolve({}); };
      video.onloadeddata = async () => {
        try {
          const ratio = video.videoWidth / video.videoHeight;
          const poster = await jpeg(frame(video, video.videoWidth, video.videoHeight, 1280));
          resolve({ ratio, poster: poster ?? undefined });
        } catch { resolve({}); } finally { clearTimeout(timer); }
      };
      video.src = url;
    });
  } finally {
    video.onloadeddata = null;
    video.onerror = null;
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
