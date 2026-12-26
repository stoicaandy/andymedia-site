import { defineArrayMember, defineField, defineType, getPublishedId } from "sanity";
import { slugPattern } from "./editorial";
import { MediaGalleryInput } from "./MediaInputs";
import { serviceReferences } from "./service-schema";

export const equipmentCategorySchema = defineType({
  name: "equipmentCategory",
  title: "Categorie echipamente",
  type: "document",
  fields: [
    defineField({ name: "title", title: "Denumire", type: "string", validation: (rule) => rule.required() }),
    defineField({ name: "archived", title: "Arhivat", type: "boolean" }),
  ],
});

export const equipmentSchema = defineType({
  name: "equipment",
  title: "Echipament",
  type: "document",
  groups: [
    { name: "catalog", title: "Catalog", default: true },
    { name: "stock", title: "Stoc" },
    { name: "media", title: "Imagini și fișe" },
  ],
  initialValue: { stockUnit: "piece", showStock: false, archived: false },
  orderings: [
    { name: "inventoryNumber", title: "Număr inventar", by: [{ field: "inventoryNumber", direction: "asc" }] },
    { name: "displayOrder", title: "Ordine pe site", by: [{ field: "order", direction: "asc" }, { field: "inventoryNumber", direction: "asc" }] },
    { name: "manufacturer", title: "Producător și model", by: [{ field: "manufacturer", direction: "asc" }, { field: "model", direction: "asc" }] },
  ],
  fields: [
    defineField({
      name: "inventoryNumber", title: "Număr inventar", type: "number", group: "catalog",
      description: "Identificator permanent. Arhivează poziția pentru a păstra numărul rezervat.",
      readOnly: ({ document }) => Boolean(document?._createdAt && !document._id.startsWith("drafts.")),
      validation: (rule) => rule.required().integer().min(1).custom(async (value, { document, getClient }) => {
        if (value == null || !document?._id) return true;
        const id = getPublishedId(document._id);
        const { duplicate, original } = await getClient({ apiVersion: "2025-02-19" }).withConfig({
          perspective: "raw", useCdn: false,
        }).fetch<{ duplicate: boolean; original: number | null }>(`{
          "duplicate": count(*[_type == "equipment" && inventoryNumber == $value && !(_id in $ids)]) > 0,
          "original": *[_id == $id][0].inventoryNumber
        }`, { value, id, ids: [id, `drafts.${id}`, document._id] });
        if (original != null && original !== value) return "Păstrează numărul de inventar publicat.";
        return !duplicate || "Numărul de inventar este deja alocat.";
      }),
    }),
    defineField({ name: "title", title: "Denumire afișată", type: "string", group: "catalog", validation: (rule) => rule.required() }),
    defineField({ name: "manufacturer", title: "Producător", type: "string", group: "catalog" }),
    defineField({ name: "model", title: "Model / variantă", type: "string", group: "catalog" }),
    defineField({
      name: "slug", title: "Adresă (slug)", type: "slug", group: "catalog",
      options: {
        source: "title",
        slugify: (title) => title.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
          .replace(/[^a-z0-9]+/g, "-").slice(0, 96).replace(/^-|-$/g, ""),
      },
      validation: (rule) => rule.required().custom((value) =>
        Boolean(value?.current && value.current.length <= 96 && value.current !== "admin" &&
          slugPattern.test(value.current)) || "Alege o adresă validă, diferită de admin."),
    }),
    defineField({ name: "category", title: "Categorie", type: "reference", to: [{ type: "equipmentCategory" }], group: "catalog" }),
    defineField({ name: "subcategory", title: "Subcategorie", type: "string", group: "catalog" }),
    defineField({ name: "description", title: "Descriere scurtă", type: "text", rows: 3, group: "catalog", validation: (rule) => rule.required() }),
    defineField({ name: "body", title: "Descriere detaliată", type: "array", group: "catalog",
      of: [defineArrayMember({ type: "block" })],
    }),
    defineField({
      name: "specifications", title: "Specificații", type: "array", group: "catalog",
      of: [defineArrayMember({
        type: "object", name: "equipmentSpecification",
        fields: [
          defineField({ name: "label", title: "Caracteristică", type: "string", validation: (rule) => rule.required() }),
          defineField({ name: "value", title: "Valoare", type: "string", validation: (rule) => rule.required() }),
        ],
      })],
    }),
    defineField({
      name: "notes", title: "Mențiuni publice", type: "text", rows: 2, group: "catalog",
      description: "Detalii tehnice și de utilizare care pot apărea pe site.",
    }),
    serviceReferences("catalog"),
    defineField({
      name: "order", title: "Ordine pe site", type: "number", group: "catalog",
      description: "Valorile mai mici apar primele. Dacă lași câmpul gol, se folosește numărul de inventar.",
      validation: (rule) => rule.integer().min(0),
    }),
    defineField({ name: "archived", title: "Arhivat", type: "boolean", group: "catalog" }),
    defineField({ name: "stockQuantity", title: "Cantitate totală", type: "number", group: "stock",
      validation: (rule) => rule.required().min(0).custom((value, { document }) =>
        value == null || document?.stockUnit !== "piece" || Number.isInteger(value) || "Pentru bucăți folosește o cantitate întreagă."),
    }),
    defineField({
      name: "stockUnit", title: "Unitate stoc", type: "string", group: "stock",
      options: { list: [{ title: "Bucată", value: "piece" }, { title: "Metru pătrat", value: "square-metre" }, { title: "Metru liniar", value: "linear-metre" }] },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "rentalUnit", title: "Unitate de închiriere publicabilă", type: "string", group: "stock",
      description: "Doar denumirea unității, de exemplu bucată, set sau metru pătrat.",
    }),
    defineField({
      name: "showStock", title: "Afișează stocul pe site", type: "boolean", group: "stock",
      description: "Controlează afișarea în pagină. Cantitatea rămâne în catalogul Sanity public.",
    }),
    defineField({
      name: "gallery", title: "Galerie", type: "array", group: "media", components: { input: MediaGalleryInput },
      of: [defineArrayMember({ type: "editorialImage" })],
    }),
    defineField({ name: "legacyImageUrl", title: "Fotografie din inventarul inițial", type: "string", group: "media", readOnly: true }),
    defineField({
      name: "hideLegacyImage", title: "Ascunde fotografia inițială", type: "boolean", group: "media",
      description: "Se aplică dacă galeria este goală. Fotografiile adăugate în galerie au prioritate.",
      hidden: ({ document }) => !document?.legacyImageUrl,
    }),
    defineField({ name: "video", title: "Video", type: "editorialVideo", group: "media" }),
    defineField({
      name: "technicalSheet", title: "Fișă tehnică publică", type: "file", group: "media",
      description: "Încarcă doar fișe autorizate pentru distribuție publică.",
      options: { accept: "application/pdf" },
    }),
  ],
  preview: {
    select: { title: "title", inventoryNumber: "inventoryNumber", category: "category.title", manufacturer: "manufacturer", archived: "archived", media: "gallery.0" },
    prepare({ title, inventoryNumber, category, manufacturer, archived, media }) {
      return { title, subtitle: [inventoryNumber != null ? `#${inventoryNumber}` : null, category, manufacturer, archived ? "Arhivat" : null].filter(Boolean).join(" · "), media };
    },
  },
});
