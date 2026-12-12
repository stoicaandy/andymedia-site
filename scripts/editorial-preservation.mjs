import { readFile, realpath, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, isAbsolute, relative, resolve } from "node:path";

function validate(docs) {
  if (!Array.isArray(docs)) throw Error("Expected an array of Sanity documents");
  const ids = new Set();
  for (const doc of docs) {
    if (!doc || typeof doc._id !== "string" || typeof doc._type !== "string" || ids.has(doc._id)) {
      throw Error("Invalid or duplicate Sanity document ID");
    }
    ids.add(doc._id);
  }
  return docs;
}
async function load(file) {
  const raw = (await readFile(file, "utf8")).replace(/^\uFEFF/, "").trim();
  return validate(raw.startsWith("[") ? JSON.parse(raw) : raw.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line)));
}
const revisionKeys = new Set(["_rev", "_updatedAt"]);
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
}
const content = doc => JSON.stringify(doc && canonical(Object.fromEntries(Object.entries(doc).filter(([key]) => !revisionKeys.has(key)))));
const identity = doc => doc.slug?.current ? doc._type + ":" + doc.slug.current : "";
const counts = docs => Object.fromEntries([...new Set(docs.map(doc=>doc._type))].sort().map(type => [type, docs.filter(doc=>doc._type===type).length]));
function references(docs) {
  const known = new Set(docs.map(doc => doc._id));
  const result = [];
  function visit(value, id) {
    if (!value || typeof value !== "object") return;
    if (typeof value._ref === "string" && !value._weak && !known.has(value._ref)) result.push({ id, ref: value._ref });
    for (const item of Object.values(value)) visit(item,id);
  }
  for(const doc of docs) visit(doc,doc._id);
  return result;
}

const [mode, first, second, third] = process.argv.slice(2);
if (mode === "capture" && isAbsolute(first || "")) {
  const parent = await realpath(dirname(first));
  const repo = await realpath(process.cwd());
  const location = relative(repo,parent);
  if (!location || (!isAbsolute(location) && location !== ".." && !/^[.][.][\\/]/.test(location))) throw Error("Store the snapshot outside the repository");
  const endpoint = new URL("https://h1hfty3l.api.sanity.io/v2025-02-19/data/query/production");
  endpoint.searchParams.set("perspective","published");
  endpoint.searchParams.set("query",'*[!(_id in path("drafts.**")) && !(_id in path("versions.**"))]');
  const response = await fetch(endpoint,{ redirect:"error", signal:AbortSignal.timeout(20000) });
  if (!response.ok) throw Error("Public Sanity read failed: " + response.status);
  const documents = validate((await response.json()).result);
  if (!documents.length) throw Error("Empty public Sanity snapshot");
  const snapshot = JSON.stringify(documents,null,2);
  await writeFile(resolve(parent,first.split(/[\\/]/).at(-1)), snapshot, { flag:"wx",mode:0o600 });
  console.log(JSON.stringify({ type:"published-preview", count:documents.length, types:counts(documents),
    unresolved:references(documents).length, sha256:createHash("sha256").update(snapshot).digest("hex") },null,2));
} else if (mode === "compare" && first && second && third) {
  const [base,latest,local] = await Promise.all([load(first),load(second),load(third)]);
  const a = new Map(base.map(doc=>[doc._id,doc]));
  const b = new Map(latest.map(doc=>[doc._id,doc]));
  const c = new Map(local.map(doc=>[doc._id,doc]));
  const latestSlugs = new Map(latest.filter(identity).map(doc=>[identity(doc),doc._id]));
  const changes = [];
  for (const id of new Set([...a.keys(),...b.keys(),...c.keys()])) {
    const sourceChanged = content(a.get(id)) !== content(b.get(id));
    const localChanged = content(a.get(id)) !== content(c.get(id));
    const owner = c.has(id) && latestSlugs.get(identity(c.get(id)));
    if (owner && owner !== id) changes.push({id, state:"slug-conflict",owner});
    else if (sourceChanged && localChanged && content(b.get(id)) !== content(c.get(id))) changes.push({id,state:"conflict"});
    else if (sourceChanged) changes.push({id,state:"production-change"});
    else if (localChanged) changes.push({id,state:"local-review"});
  }
  console.log(JSON.stringify({ latest:counts(latest), changes, unresolvedPublished:references(latest) },null,2));
} else throw Error("Usage: capture <absolute-new-json> | compare <baseline> <fresh-production> <local>");