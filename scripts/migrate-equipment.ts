import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { GEAR_IMAGE_DIR, GEAR_IMAGE_EXTS } from "../app/data/gear-images";
import { GEAR_TABLE } from "../app/data/gear-table";

async function main() {
  const [mode, snapshotPath, ...rest] = process.argv.slice(2);
  if (rest.length || (mode === "--compare" ? !snapshotPath : snapshotPath || (mode !== undefined && mode !== "--fixture"))) {
    throw new Error("Folosește simularea simplă, --fixture sau --compare <fișier JSON cu documentele existente>.");
  }

  const imageNames = new Set(await readdir(resolve("public", `.${GEAR_IMAGE_DIR}`)));
  const numbers = new Set<number>();
  const documents = GEAR_TABLE.map(({ nr, name, description, stock, notes }) => {
    if (!Number.isSafeInteger(nr) || nr < 1 || numbers.has(nr)) {
      throw new Error(`Număr de inventar invalid sau duplicat: ${nr}.`);
    }
    numbers.add(nr);

    const stockMatch = /^(\d+) (Buc|mp)$/.exec(stock);
    if (!stockMatch) throw new Error(`Stoc neinterpretabil la poziția #${nr}.`);
    const [, quantity, unit] = stockMatch;
    const stockQuantity = Number(quantity);
    if (!Number.isSafeInteger(stockQuantity)) throw new Error(`Cantitate invalidă la poziția #${nr}.`);

    const titleSlug = name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const slug = `${nr}-${titleSlug}`.slice(0, 96).replace(/-$/g, "");
    const imageName = GEAR_IMAGE_EXTS.map((extension) => `${nr}.${extension}`)
      .find((candidate) => imageNames.has(candidate));

    return {
      _type: "equipment" as const,
      inventoryNumber: nr,
      title: name,
      slug: { _type: "slug" as const, current: slug },
      description,
      stockQuantity,
      stockUnit: unit === "mp" ? "square-metre" : "piece",
      showStock: true,
      notes,
      order: nr,
      archived: false,
      legacyImageUrl: imageName ? `${GEAR_IMAGE_DIR}/${imageName}` : undefined,
    };
  });

  if (mode === "--fixture") {
    const sample = {
      _id: "test-equipment", _type: "equipment", inventoryNumber: 9001, title: "Monitor demonstrativ PRO",
      model: "DEMO-01", manufacturer: "Atelier de test", slug: { current: "monitor-demonstrativ-pro" },
      description: "Model fictiv pentru verificarea catalogului local.", order: 0,
      stockQuantity: 3, stockUnit: "piece", showStock: true,
      category: { _type: "reference", _ref: "test-category" },
      specifications: [{ _key: "demo", label: "Semnal", value: "Intrare audio demonstrativă" }],
      serviceRefs: [{ _type: "reference", _ref: "test-service" }],
      gallery: [1, 2].map((number) => ({ _key: `test-${number}`, alt: `Fotografie demonstrativă ${number}`, asset: { _type: "reference", _ref: `test-photo-${number}` } })),
    };
    console.log(JSON.stringify([
      ...documents.map((document) => ({ ...document, _id: `fixture-legacy-${document.inventoryNumber}` })),
      { _id: "test-category", _type: "equipmentCategory", title: "Categorie demonstrativă" },
      { _id: "test-service", _type: "service", title: "Sonorizare", slug: { current: "sonorizare" } },
      ...[1, 2].map((number) => ({ _id: `test-photo-${number}`, _type: "sanity.imageAsset", url: `/gear/${number}.jpg` })),
      sample,
      { ...sample, _id: "drafts.test-equipment", inventoryNumber: 9002, title: "Ciornă demonstrativă", slug: { current: "ciorna-demonstrativa" } },
      { ...sample, _id: "test-archived", inventoryNumber: 9003, archived: true, title: "Model arhivat de test", slug: { current: "arhivat-test" } },
    ], null, 2));
    return;
  }

  if (snapshotPath) {
    const raw = await readFile(resolve(snapshotPath), "utf8");
    const input: unknown = JSON.parse(raw.replace(/^\uFEFF/, ""));
    if (!Array.isArray(input)) throw new Error("Snapshotul trebuie să conțină o listă de documente Sanity.");
    const existing = input.filter((document) => document?._type === "equipment");
    const plan = documents.map(({ inventoryNumber, slug }) => {
      const byNumber = existing.filter((document) => document.inventoryNumber === inventoryNumber);
      const bySlug = existing.filter((document) => document.slug?.current === slug.current);
      const linkedIds = new Set(byNumber.map(({ _id }) => String(_id).replace(/^(drafts\.|versions\.[^.]+\.)/, "")));
      const conflict = linkedIds.size > 1 || bySlug.some((document) => document.inventoryNumber !== inventoryNumber);
      return {
        nr: inventoryNumber,
        action: conflict ? "conflict" : byNumber.length ? "păstrează" : "propune creare",
      };
    });
    console.table(plan);
    if (plan.some(({ action }) => action === "conflict")) process.exitCode = 1;
    return;
  }

  console.table(documents.map(({ inventoryNumber, title, slug, legacyImageUrl }) => ({
    nr: inventoryNumber, title, slug: slug.current, image: legacyImageUrl ?? "",
  })));
  console.log(`Simulare locală: ${documents.length} poziții, ${documents.filter((document) => document.legacyImageUrl).length} fotografii existente.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Simularea migrării a eșuat.");
  process.exitCode = 1;
});
