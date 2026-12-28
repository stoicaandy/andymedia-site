import {pageCopy} from "./page-copy";
import { defineArrayMember, defineField, defineType } from "sanity";

export const partnerCategories = ["Trupe exclusive", "Trupe colaborări", "DJ", "Foto-Video", "Artiști", "Servicii", "Booking"];

export const platformSchemas = [
  defineType({
    name: "sitePage", title: "Texte pagini", type: "document",
    fields: [
      defineField({ name: "key", title: "Pagină", type: "string", options: { list: ["acasa", "booking", "despre-noi", "cere-oferta", "contact"] }, validation: (rule) => rule.required() }),
      defineField({ name: "title", title: "Titlu", type: "string", validation: (rule) => rule.required() }),
      defineField({ name: "description", title: "Text introductiv", type: "text" }),
      ...["phoneE164","phoneNational","email","facebook","instagram","tiktok","youtube","seoTitle","seoDescription"].map(name=>defineField({name,type:"string"})),
      defineField({name:"copy",title:"Textele paginii",type:"object",fields:Object.entries(Object.assign({},...Object.values(pageCopy))).map(([name,value])=>defineField({name,type:"text",title:String(value).slice(0,55)}))}),
      defineField({ name: "photo", title: "Fotografie de profil", type: "editorialImage" }),
      defineField({ name: "archived", title: "Arhivat", type: "boolean" }),
    ],
  }),
  defineType({
    name: "partner", title: "Partener", type: "document",
    fields: [
      defineField({ name: "title", title: "Nume", type: "string", validation: (rule) => rule.required() }),
      defineField({ name: "slug", title: "Identificator public", type: "slug", options: { source: "title" }, validation: (rule) => rule.required() }),
      defineField({ name: "description", title: "Descriere", type: "text" }),
      defineField({ name: "category", title: "Categorie", type: "string", options: { list: partnerCategories } }),
      defineField({ name: "city", title: "Localitate", type: "string" }),
      defineField({ name: "image", title: "Cale fotografie istorică", type: "string", readOnly: true }),
      defineField({ name: "photo", title: "Fotografie", type: "editorialImage" }),
      defineField({ name: "preferred", title: "ANDYmedia Preferred", type: "boolean" }),
      defineField({ name: "exclusive", title: "Exclusiv", type: "boolean" }),
      defineField({ name: "collaborated", title: "Colaborare confirmată", type: "boolean" }),
      defineField({ name: "since", title: "Colaborare din", type: "string" }),
      defineField({ name: "priority", title: "Ordine", type: "number", validation: (rule) => rule.min(0).max(1_000_000_000) }),
      defineField({ name: "tags", title: "Etichete", type: "array", of: [defineArrayMember({ type: "string" })] }),
      defineField({ name: "video", title: "Video", type: "editorialVideo" }),
      defineField({ name: "youtubeEmbed", title: "YouTube anterior", type: "string",
        description: "Folosit doar dacă nu există video principal.", hidden: ({value}) => !value }),
      defineField({ name: "links", title: "Legături", type: "object", fields: [
        ...["website", "facebook", "instagram", "youtube", "spotify", "tiktok", "contact"].map((name) =>
          defineField({ name, type: "string" })),
      ] }),
      defineField({ name: "archived", title: "Arhivat", type: "boolean" }),
    ],
  }),
];
