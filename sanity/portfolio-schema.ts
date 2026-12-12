import { defineArrayMember, defineField, defineType } from "sanity";
import { slugPattern } from "./editorial";
import { MediaGalleryInput } from "./MediaInputs";
import { defineMediaVideo } from "./media-schema";
import { serviceReferences } from "./service-schema";
import { portfolioCategories, portfolioServices } from "./portfolio-types";

const portfolio = defineType({
  name: "portfolio", title: "Proiect de portofoliu", type: "document",
  groups: [
    { name: "content", title: "Eveniment", default: true },
    { name: "media", title: "Galerie" },
    { name: "technical", title: "Servicii și colaborări" },
    { name: "publication", title: "Publicare și SEO" },
  ],
  fields: [
    defineField({ name: "title", title: "Titlu eveniment", type: "string", group: "content", validation: (rule) => rule.required() }),
    defineField({ name: "slug", title: "Adresă (slug)", type: "slug", group: "content",
      options: { source: "title", slugify: (title) => title.normalize("NFD").replace(/\p{Diacritic}/gu, "")
        .toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 96).replace(/^-|-$/g, "") },
      validation: (rule) => rule.required().custom((value) => {
        const slug = value?.current;
        return !!slug && slug.length <= 96 && slugPattern.test(slug) && slug !== "admin" || "Generează o adresă unică, diferită de admin.";
      }),
    }),
    defineField({ name: "eventDate", title: "Data evenimentului", type: "string", group: "content",
      description: "AAAA-LL-ZZ dacă știi ziua, sau AAAA-LL dacă știi doar luna.",
      validation: (rule) => rule.custom((value) => {
        if (!value) return true;
        if (!/^\d{4}-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.test(value)) return "Folosește formatul AAAA-LL-ZZ sau AAAA-LL.";
        const date = value.length === 7 ? `${value}-01` : value;
        return new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date || "Data nu există.";
      }),
    }),
    defineField({ name: "location", title: "Locație", type: "string", group: "content" }),
    defineField({ name: "city", title: "Localitate", type: "string", group: "content" }),
    defineField({ name: "category", title: "Categorie", type: "string", group: "content", options: { list: portfolioCategories } }),
    defineField({ name: "description", title: "Descriere scurtă", type: "text", group: "content", rows: 3, validation: (rule) => rule.required() }),
    defineField({ name: "body", title: "Descriere detaliată", type: "array", group: "content", of: [
      defineArrayMember({ type: "block", marks: { annotations: [defineArrayMember({
        type: "object", name: "link", title: "Link", fields: [
          defineField({ name: "href", type: "url", title: "Adresă", validation: (rule) => rule.required().uri({ scheme: ["https", "http", "mailto", "tel"], allowRelative: true }) }),
        ],
      })] } }),
      defineArrayMember({ type: "editorialImage" }), defineArrayMember({ type: "portfolioVideo" }),
    ] }),
    defineField({ name: "mainImage", title: "Imagine principală", type: "editorialImage", group: "media",
      description: "Dacă lipsește, se folosește prima fotografie din galerie.",
    }),
    defineField({ name: "media", title: "Galerie foto-video", type: "array", group: "media",
      components: { input: MediaGalleryInput }, of: [
        defineArrayMember({ type: "editorialImage" }), defineArrayMember({ type: "portfolioVideo" }),
      ] }),
    defineField({ name: "artists", title: "Artiști", type: "array", group: "technical", of: [{ type: "string" }] }),
    defineField({ name: "collaborators", title: "Parteneri și colaboratori", type: "array", group: "technical", of: [{ type: "string" }] }),
    serviceReferences("technical"),
    defineField({ name: "services", type: "array", group: "technical", hidden: true, readOnly: true,
      of: [{ type: "string" }], options: { list: portfolioServices }, validation: (rule) => rule.unique(),
    }),
    defineField({ name: "equipment", title: "Echipamente utilizate", type: "array", group: "technical", of: [{ type: "string" }] }),
    defineField({
      name: "equipmentRefs", title: "Echipamente din catalog", type: "array", group: "technical",
      of: [defineArrayMember({ type: "reference", to: [{ type: "equipment" }], weak: true,
        options: { filter: "archived != true" } })],
      validation: (rule) => rule.unique(),
    }),
    defineField({ name: "tags", title: "Etichete", type: "array", group: "technical", of: [{ type: "string" }] }),
    defineField({ name: "featured", title: "Proiect evidențiat", type: "boolean", group: "publication" }),
    defineField({ name: "priority", title: "Prioritate afișare", type: "number", group: "publication", validation: (rule) => rule.integer().min(0) }),
    defineField({ name: "archived", title: "Arhivat", type: "boolean", group: "publication", description: "Publică modificarea pentru a ascunde proiectul." }),
    defineField({ name: "seoTitle", title: "Titlu SEO", type: "string", group: "publication" }),
    defineField({ name: "seoDescription", title: "Descriere SEO", type: "text", group: "publication", rows: 2 }),
    defineField({ name: "ogImage", title: "Imagine Open Graph", type: "editorialImage", group: "publication" }),
  ],
  preview: { select: { title: "title", subtitle: "eventDate", media: "mainImage" } },
});

export const portfolioSchemas = [defineMediaVideo("portfolioVideo"), portfolio];
