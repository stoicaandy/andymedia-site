export const sections = {
  news: { path: "noutati", title: "Noutăți" },
  offer: { path: "oferte", title: "Oferte" },
} as const;

export type EditorialType = keyof typeof sections;
export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const editorialTag = "sanity-editorial";

export function safeEditorialLink(href: unknown): href is string {
  return typeof href === "string" && /^(?:\/(?![\\/])|https?:\/\/|mailto:|tel:)/i.test(href) && !/[\u0000-\u0020\\]/.test(href);
}

export function editorialPath(type: EditorialType, slug: string) {
  return `/${sections[type].path}/${slug}`;
}

export function videoProvider(input?: string) {
  if (!input) return;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.port || url.username || url.password) return;
    const parts = url.pathname.split("/").filter(Boolean);
    if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].includes(url.hostname)) {
      const vertical = parts[0] === "shorts";
      const id = url.hostname === "youtu.be" ? parts[0] : vertical || parts[0] === "embed"
        ? parts[1] : url.searchParams.get("v");
      if (id && /^[\w-]{11}$/.test(id)) {
        return { name: "youtube" as const, id, vertical, embed: `https://www.youtube-nocookie.com/embed/${id}` };
      }
    }
    if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(url.hostname)) {
      const [id, hash] = parts[0] === "video" ? parts.slice(1) : parts;
      const privacyHash = url.searchParams.get("h") || hash;
      if (id && /^\d+$/.test(id)) {
        const validHash = privacyHash && /^[a-z0-9]+$/i.test(privacyHash) ? privacyHash : "";
        return {
          name: "vimeo" as const,
          id,
          watch: `https://vimeo.com/${id}${validHash ? `/${validHash}` : ""}`,
          embed: `https://player.vimeo.com/video/${id}${validHash ? `?h=${validHash}` : ""}`,
        };
      }
    }
  } catch {
    return;
  }
}

export function videoEmbed(input?: string) {
  return videoProvider(input)?.embed;
}

export function directVideo(input?: string) {
  if (!input || /[\u0000-\u001f\\]/.test(input) || !/^(?:\/(?!\/)|https:\/\/[^/\s])/i.test(input)) return;
  try {
    const url = new URL(input, "https://local.invalid");
    if (url.protocol === "https:" && !url.pathname.startsWith("//") && !url.username && !url.password && /\.mp4$/i.test(url.pathname)) {
      return input.startsWith("/") ? url.pathname + url.search + url.hash : url.href;
    }
  } catch {
    return;
  }
}
