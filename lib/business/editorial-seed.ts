import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { GEAR_TABLE } from "@/app/data/gear-table";
import { GEAR_IMAGE_EXTS } from "@/app/data/gear-images";
import { legacyServices } from "@/app/data/services";
import { PARTNERS } from "@/app/data/partners";
import { legacyEntries } from "@/sanity/legacy";
import { legacyPortfolio } from "@/sanity/portfolio-legacy";

export type EditorialDocument = Record<string, unknown> & { _id: string; _type: string; _rev?: string; _updatedAt?: string };
const groups = [
  ["Amplificare și DSP", [1,2]], ["Sisteme PA", [3,4,7,8,24]], ["Subwoofere", [5,6,25]],
  ["Monitorizare", [9,15,16]], ["Mixere și stagebox-uri", [10,11,12]], ["Microfoane wireless", [13,14,22]],
  ["Microfoane instrumentale", [17,18,19]], ["Microfoane headset", [20,21]], ["Procesare audio", [23]],
  ["Măsurători audio", [26]], ["Interfețe audio", [27]], ["Lumini", [30,31,32,33,34,35,49]], ["Ecrane LED", [36]],
  ["Truss", [37,38,39,40]], ["Elevatoare", [41,42]], ["Control video", [43]], ["Control și IT", [44,45]],
  ["Control lumini", [46,47]], ["Efecte scenice", [48,50]], ["Podium și practicabile", [51]],
] as const;
export const editorialTextPages = {
  acasa: { title: "Sonorizare, lumini și ecrane LED pentru evenimentul tău.", description: "Oricât de complexe și grandioase îndrăznești tu să visezi." },
  booking: { title: "Aplică pentru listare", description: "Trimite datele de bază + linkuri oficiale. Revenim rapid cu pașii pentru publicare." },
  "despre-noi": { title: "Producție tehnică pentru evenimente, construită pe control, claritate și execuție impecabilă.", description: "" },
  "cere-oferta": { title: "Cere ofertă", description: "Spune-ne detaliile evenimentului tău. Revenim rapid cu disponibilitate și o soluție tehnică adaptată proiectului." },
} as const;

const slugify = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function historicalEquipment() {
  const files = new Set(await readdir(resolve("public/gear")));
  const categories = groups.map(([title], index) => ({ _id: `equipment-category-${index + 1}`, _type: "equipmentCategory", title }));
  return [
    ...categories,
    ...GEAR_TABLE.map((row) => {
      const index = groups.findIndex(([, numbers]) => (numbers as readonly number[]).includes(row.nr));
      const physical = /^(\d+) (Buc|mp)$/.exec(row.stock);
      if (index < 0 || !physical) throw new Error(`Invalid inventory row ${row.nr}`);
      const photo = GEAR_IMAGE_EXTS.map((ext) => `${row.nr}.${ext}`).find((name) => files.has(name));
      return {
        _id: `equipment-legacy-${row.nr}`, _type: "equipment", inventoryNumber: row.nr, title: row.name,
        slug: { _type: "slug", current: `${row.nr}-${slugify(row.name)}` }, description: row.description, notes: row.notes,
        category: { _type: "reference", _ref: categories[index]._id }, order: row.nr,
        stockQuantity: Number(physical[1]), stockUnit: physical[2] === "mp" ? "square-metre" : "piece", showStock: true,
        legacyImageUrl: photo ? `/gear/${photo}` : undefined,
      };
    }),
  ];
}

export async function makeEditorialSeed(): Promise<EditorialDocument[]> {
  const docs: EditorialDocument[] = [
    ...legacyEntries.map(({ slug, ...entry }) => ({ ...entry, slug: { _type: "slug", current: slug } })),
    ...legacyPortfolio.map(({ slug, ...entry }) => ({ ...entry, _type: "portfolio", slug: { _type: "slug", current: slug } })),
    ...legacyServices.map(({ id, anchor, ...entry }) => ({ ...entry, _id: id, _type: "service", slug: { _type: "slug", current: anchor } })),
    ...await historicalEquipment(),
    ...PARTNERS.map(({ id, name, ...entry }) => ({
      ...entry, title: name, _id: `partner-${id}`, _type: "partner", slug: { _type: "slug", current: id },
    })),
    ...Object.entries(editorialTextPages).map(([key, data]) => ({ _id: `site-page-${key}`, _type: "sitePage", key, ...data })),
  ];
  return docs.map((doc) => ({ ...doc, _rev: "original", _updatedAt: "2000-01-01T00:00:00Z" }));
}
