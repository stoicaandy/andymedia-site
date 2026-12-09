import { defineField, defineType } from "sanity";
import { apiVersion } from "./env";
import { directVideo, videoEmbed } from "./editorial";
import { MediaVideoInput } from "./MediaInputs";
import { videoUploadLimit } from "./media-upload";

export function defineMediaVideo(name: "editorialVideo" | "portfolioVideo") {
  return defineType({
    name, title: "Videoclip", type: "object",
    components: { input: MediaVideoInput },
    fields: [
      defineField({ name: "file", title: "Fișier MP4", type: "file", readOnly: true,
        hidden: ({ parent }) => !parent?.file?.asset,
      }),
      defineField({ name: "verifiedAsset", type: "string", hidden: true }),
      defineField({ name: "autoPoster", type: "editorialImage", hidden: true }),
      defineField({ name: "ratio", type: "number", hidden: true }),
      defineField({ name: "embedUrl", title: "YouTube / Shorts / Vimeo", type: "url",
        validation: (rule) => rule.custom((value) => !value || !!videoEmbed(value) || "Adaugă un link HTTPS YouTube sau Vimeo."),
      }),
      defineField({ name: "mp4Url", title: "Link direct MP4", type: "url",
        description: "Fișierul găzduit extern trebuie să fie MP4 H.264/AAC. Poți folosi și andymusic.ro.",
        validation: (rule) => rule.uri({ scheme: ["https"], allowRelative: true })
          .custom((value) => !value || !!directVideo(value) || "Adaugă un link HTTPS către un fișier .mp4."),
      }),
      defineField({ name: "poster", title: "Poster personalizat", type: "editorialImage",
        description: "Înlocuiește miniatura furnizorului sau cadrul generat din fișierul MP4.",
      }),
      defineField({ name: "title", title: "Titlu video", type: "string" }),
      defineField({ name: "description", title: "Descriere video", type: "text", rows: 2 }),
      defineField({ name: "uploadDate", title: "Data publicării video", type: "datetime" }),
    ],
    validation: (rule) => rule.custom(async (value, { getClient }) => {
      if (!value) return true;
      const file = value.file as { asset?: { _ref?: string } } | undefined;
      if ([file?.asset?._ref, value.embedUrl, value.mp4Url].filter(Boolean).length !== 1) return "Alege o singură sursă video.";
      const id = file?.asset?._ref;
      if (!id || id === value.verifiedAsset) return true;
      if (name === "portfolioVideo" || value.verifiedAsset) return "Încarcă fișierul prin selectorul MP4 pentru verificarea codecurilor.";

      // Editorial files uploaded before codec verification keep their original validation.
      const asset = await getClient({ apiVersion }).fetch<{ mimeType: string; size: number } | null>(
        '*[_id == $id][0]{mimeType,size}', { id },
      );
      return asset?.mimeType === "video/mp4" && asset.size <= videoUploadLimit || "Alege un MP4 de maximum 20 MiB.";
    }),
    preview: { select: { title: "title", custom: "poster", automatic: "autoPoster", link: "embedUrl", file: "mp4Url" },
      prepare: ({ title, custom, automatic, link, file }) => ({ title: title || "Videoclip", subtitle: link || file, media: custom || automatic }),
    },
  });
}
