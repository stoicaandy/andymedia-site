import { defineField, defineType, getPublishedId } from "sanity";
import { slugPattern } from "./editorial";
import { MediaGalleryInput } from "./MediaInputs";
import { ServiceCheckboxInput } from "./ServiceCheckboxInput";
import { GEAR_TABLE } from "@/app/data/gear-table";

export function serviceReferences(group: string) {
  return defineField({
    name: "serviceRefs", title: "Servicii asociate", type: "array", group,
    components: { input: ServiceCheckboxInput },
    of: [{ type: "reference", to: [{ type: "service" }], weak: true }],
    validation: (rule) => rule.unique(),
  });
}

export const serviceSchema = defineType({
  name: "service", title: "Serviciu", type: "document",
  groups: [
    { name: "content", title: "Conținut", default: true },
    { name: "media", title: "Imagini și video" },
    { name: "display", title: "Afișare și SEO" },
  ],
  initialValue: { layout: "commercial", order: 150 },
  fields: [
    defineField({ name: "title", title: "Titlu", type: "string", group: "content", validation: (rule) => rule.required() }),
    defineField({ name: "slug", title: "Ancoră în pagina Servicii", type: "slug", group: "display",
      options: { source: "title", slugify: (title) => title.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 96).replace(/^-|-$/g, "") },
      validation: (rule) => rule.required().custom((value, { document }) => {
        const anchor = value?.current;
        if (!anchor || !slugPattern.test(anchor) || anchor.length > 96 || ["admin", "vizual"].includes(anchor)) return "Alege o ancoră validă și unică.";
        const id = document?._id && getPublishedId(document._id);
        return !id || !id.startsWith("company-service-") || id === `company-service-${anchor}` || "Păstrează ancora migrată pentru linkurile existente.";
      }),
    }),
    defineField({ name: "navLabel", title: "Etichetă în navigarea rapidă", type: "string", group: "display" }),
    defineField({ name: "description", title: "Descriere scurtă", type: "text", rows: 3, group: "content", validation: (rule) => rule.required() }),
    defineField({ name: "body", title: "Descriere detaliată", type: "editorialBody", group: "content" }),
    defineField({ name: "expectation", title: "Ce crede clientul", type: "text", rows: 2, group: "content" }),
    defineField({ name: "risksHeading", title: "Titlul primei liste", type: "string", group: "content" }),
    defineField({ name: "risks", title: "Prima listă", type: "array", group: "content", of: [{ type: "string" }] }),
    defineField({ name: "benefitsHeading", title: "Titlul listei tehnice", type: "string", group: "content" }),
    defineField({ name: "benefits", title: "Descriere tehnică în puncte", type: "array", group: "content", of: [{ type: "string" }] }),
    defineField({ name: "note", title: "Detalii suplimentare", type: "text", rows: 3, group: "content" }),
    defineField({ name: "inventoryTitle", title: "Titlu inventar", type: "string", group: "content" }),
    defineField({ name: "equipmentNumbers", title: "Poziții din inventarul actual", type: "array", group: "content",
      description: "Coduri din inventarul curent. Modelul poate primi ulterior referințe către documentele Echipamente.",
      of: [{ type: "number" }], options: { list: GEAR_TABLE.map(({ nr, name }) => ({ title: `#${nr} ${name}`, value: nr })) },
    }),
    defineField({ name: "actions", title: "Legături și butoane", type: "array", group: "content", of: [{
      type: "object", name: "serviceAction", fields: [
        defineField({ name: "label", title: "Etichetă", type: "string", validation: (rule) => rule.required() }),
        defineField({ name: "href", title: "Adresă sau ancoră", type: "string", validation: (rule) => rule.required() }),
        defineField({ name: "primary", title: "Buton principal", type: "boolean" }),
      ],
    }] }),
    defineField({ name: "image", title: "Imagine principală", type: "editorialImage", group: "media" }),
    defineField({ name: "gallery", title: "Galerie foto", type: "array", group: "media", components: { input: MediaGalleryInput }, of: [{ type: "editorialImage" }] }),
    defineField({ name: "video", title: "Video", type: "editorialVideo", group: "media" }),
    defineField({ name: "layout", title: "Aspectul secțiunii", type: "string", group: "display", options: { list: [
      { title: "Tehnic", value: "technical" }, { title: "Comercial", value: "commercial" },
      { title: "Închiriere", value: "rental" }, { title: "Simplu", value: "simple" },
    ] } }),
    defineField({ name: "order", title: "Ordine de afișare", type: "number", group: "display", validation: (rule) => rule.integer().min(0) }),
    defineField({ name: "seoTitle", title: "Titlu SEO / Schema.org", type: "string", group: "display" }),
    defineField({ name: "seoDescription", title: "Descriere SEO", type: "text", group: "display", rows: 2 }),
    defineField({ name: "ogImage", title: "Imagine de distribuire", type: "editorialImage", group: "display" }),
    defineField({ name: "archived", title: "Arhivat", type: "boolean", group: "display" }),
  ],
  preview: { select: { title: "title", subtitle: "slug.current", media: "image" } },
});
