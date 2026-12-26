import { getPublishedId, defineArrayMember, defineField, defineType } from "sanity";
import { sections, slugPattern, type EditorialType } from "./editorial";
import { MediaGalleryInput, MediaImageInput } from "./MediaInputs";
import { defineMediaVideo } from "./media-schema";
import { portfolioSchemas } from "./portfolio-schema";
import { serviceReferences, serviceSchema } from "./service-schema";
import { equipmentCategorySchema, equipmentSchema } from "./equipment-schema";
import { platformSchemas } from "./platform-schema";

const image = defineType({
  name: "editorialImage", title: "Imagine", type: "image", options: { hotspot: true },
  components: { input: MediaImageInput },
  fields: [
    defineField({ name: "alt", title: "Text alternativ", type: "string", validation: (rule) => rule.required() }),
    defineField({ name: "title", title: "Titlu imagine", type: "string" }),
    defineField({ name: "caption", title: "Legendă", type: "string" }),
  ],
});

const body = defineType({
  name: "editorialBody", title: "Conținut", type: "array",
  of: [
    defineArrayMember({ type: "block", marks: { annotations: [defineArrayMember({
      name: "link", type: "object", title: "Link",
      fields: [defineField({ name: "href", type: "url", title: "Adresă",
        validation: (rule) => rule.required().uri({ scheme: ["https", "http", "mailto", "tel"], allowRelative: true }),
      })],
    })] } }),
    defineArrayMember({ type: "editorialImage" }),
    defineArrayMember({ type: "editorialVideo" }),
  ],
});

function documentSchema(type: EditorialType) {
  return defineType({
    name: type, title: sections[type].title, type: "document",
    groups: [
      { name: "content", title: "Conținut", default: true },
      { name: "media", title: "Imagini și video" },
      { name: "visibility", title: "Publicare" },
      ...(type === "offer" ? [{ name: "commercial", title: "Preț și valabilitate" }] : []),
      { name: "seo", title: "SEO" },
    ],
    initialValue: () => ({ publishedAt: new Date().toISOString(), showOnHome: true, priority: 0, offerStatus: type === "offer" ? "active" : undefined }),
    fields: [
      defineField({ name: "title", title: "Titlu", type: "string", group: "content", validation: (rule) => rule.required() }),
      defineField({ name: "slug", title: "Adresă (slug)", type: "slug", group: "content",
        options: {
          source: "title",
          slugify: (title) => title.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
            .replace(/[^a-z0-9]+/g, "-").slice(0, 96).replace(/^-|-$/g, ""),
        },
        validation: (rule) => rule.required().custom((value, { document }) => {
          const slug = value?.current;
          if (!slug || slug.length > 96 || !slugPattern.test(slug) || slug === "admin") return "Alege un slug valid, diferit de admin.";
          if (type === "news" && document?._id && getPublishedId(document._id) === "legacy-news-din-2017") {
            return slug === "din-2017" || "Adresa publicată a noutății este /noutati/din-2017.";
          }
          return type !== "news" || slug !== "din-2017" || "Această adresă este rezervată noutății migrate.";
        }),
      }),
      defineField({ name: "description", title: "Descriere scurtă", type: "text", group: "content", rows: 3, validation: (rule) => rule.required() }),
      defineField({ name: "body", title: "Conținut", type: "editorialBody", group: "content" }),
      serviceReferences("content"),
      defineField({ name: "mainImage", title: "Imagine principală", type: "editorialImage", group: "media" }),
      defineField({ name: "gallery", title: "Galerie", type: "array", group: "media", components: { input: MediaGalleryInput }, of: [defineArrayMember({ type: "editorialImage" })] }),
      defineField({ name: "video", title: "Video principal", type: "editorialVideo", group: "media" }),
      defineField({ name: "publishedAt", title: "Data publicării", type: "datetime", group: "visibility",
        validation: (rule) => rule.custom((value, { document }) =>
          !!value || !!document?._id && getPublishedId(document._id).startsWith("legacy-offer-") || "Completează data publicării."),
      }),
      defineField({ name: "links", title: "Linkuri asociate", type: "array", group: "content", of: [defineArrayMember({
        type: "object", name: "editorialLink", fields: [
          defineField({ name: "label", title: "Etichetă", type: "string", validation: (rule) => rule.required() }),
          defineField({ name: "href", title: "Adresă", type: "url",
            validation: (rule) => rule.required().uri({ scheme: ["https", "http", "mailto", "tel"], allowRelative: true }),
          }),
        ],
      })] }),
      defineField({ name: "pinned", title: "Fixează în partea de sus", type: "boolean", group: "visibility" }),
      defineField({ name: "priority", title: "Prioritate", type: "number", group: "visibility", validation: (rule) => rule.integer().min(0) }),
      defineField({ name: "showOnHome", title: "Afișează pe homepage", type: "boolean", group: "visibility" }),
      defineField({ name: "archived", title: "Arhivat", type: "boolean", group: "visibility", description: "Publică această schimbare pentru a ascunde documentul de pe site." }),
      ...(type === "offer" ? [
        defineField({ name: "highlights", title: "Caracteristici afișate în casetă", type: "array", group: "content", of: [{ type: "string" }] }),
        defineField({ name: "price", title: "Preț", type: "number", group: "commercial", validation: (rule) => rule.min(0) }),
        defineField({ name: "previousPrice", title: "Preț anterior", type: "number", group: "commercial", validation: (rule) => rule.min(0) }),
        defineField({ name: "currency", title: "Monedă", type: "string", group: "commercial", options: { list: ["RON", "EUR", "USD"] },
          validation: (rule) => rule.custom((value, { document }) =>
            (document?.price == null && document?.previousPrice == null) || !!value || "Selectează moneda prețului."),
        }),
        defineField({ name: "validFrom", title: "Începutul valabilității", type: "datetime", group: "commercial" }),
        defineField({ name: "validUntil", title: "Sfârșitul valabilității", type: "datetime", group: "commercial", validation: (rule) => rule.min(rule.valueOfField("validFrom")) }),
        defineField({ name: "offerStatus", title: "Status", type: "string", group: "commercial", options: { list: [
          { title: "Activă", value: "active" }, { title: "Expirată", value: "expired" }, { title: "Inactivă", value: "inactive" },
        ] }, validation: (rule) => rule.required() }),
      ] : []),
      defineField({ name: "seoTitle", title: "Titlu SEO", type: "string", group: "seo" }),
      defineField({ name: "seoDescription", title: "Descriere SEO", type: "text", group: "seo", rows: 2 }),
      defineField({ name: "ogImage", title: "Imagine Open Graph", type: "editorialImage", group: "seo", description: "Format recomandat 1200 × 630 px." }),
    ],
    preview: { select: { title: "title", media: "mainImage", subtitle: "slug.current" } },
  });
}

const documents = [serviceSchema, equipmentSchema, equipmentCategorySchema, documentSchema("news"),
  documentSchema("offer"), ...portfolioSchemas, ...platformSchemas];

export const schema = { types: [
  image, defineMediaVideo("editorialVideo"), body,
  ...documents.map(type => type.type !== "document" ? type : {
    ...type,
    fields: [
      ...type.fields,
      defineField({ name: "proVisibility", type: "string", hidden: true, readOnly: true }),
      defineField({ name: "proSourceRevision", type: "string", hidden: true, readOnly: true }),
    ],
  }),
] };
