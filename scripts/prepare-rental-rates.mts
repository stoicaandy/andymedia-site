import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { adjustedBani, parseDecimal } from "../lib/business/money";

type HistoricalRate = {
  inventory_number: number;
  price_2026_ron: string | number | null;
  billing_unit_proposal: string | null;
  needs_unit_review: boolean;
};

const source = process.argv[2];
if (!source || !isAbsolute(source)) throw new Error("Indică o cale absolută către fișierul privat.");
const input = JSON.parse((await readFile(source, "utf8")).replace(/^\uFEFF/, "")) as HistoricalRate[];
if (!Array.isArray(input) || input.length !== 49 || new Set(input.map(row => row.inventory_number)).size !== input.length) {
  throw new Error("Lista privată trebuie să conțină 49 de identificatori unici.");
}
const draft = input.map(row => {
  if (!Number.isSafeInteger(row.inventory_number) || row.inventory_number <= 0) throw new Error("Identificator invalid.");
  const raw = row.price_2026_ron;
  const history = raw === null ? null : parseDecimal(String(raw), 2, 1_000_000_000);
  if (raw !== null && history === null) throw new Error("Valoare sursă invalidă.");
  return {
    inventory_number: row.inventory_number,
    historical_bani: history,
    proposed_bani: history === null ? null : adjustedBani(history, 1300, 500),
    billing_unit_proposal: row.billing_unit_proposal,
    needs_unit_review: row.needs_unit_review,
    status: "draft",
  };
});

const target = relative(process.cwd(), resolve(tmpdir()));
if (!target.startsWith("..") && !isAbsolute(target)) throw new Error("Directorul temporar trebuie să fie în afara depozitului.");
const directory = await mkdtemp(join(tmpdir(), "andymedia-private-rates-"));
const file = join(directory, "propuneri-private.json");
await writeFile(file, JSON.stringify(draft, null, 2), { flag: "wx", mode: 0o600 });
console.log(`${draft.length} poziții, ${draft.filter(row => row.proposed_bani !== null).length} propuneri și ${draft.filter(row => row.needs_unit_review).length} unități de confirmat.`);
console.log(file);
