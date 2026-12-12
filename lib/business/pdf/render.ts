import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import PDFDocument from "pdfkit";
import sharp from "sharp";
import { formatMoney } from "../money";
import { lineKinds, type QuoteSnapshot } from "../quotes";
import { rentalTerm } from "../platform";
import { formatDuration } from "../duration";
import type { RateListRow } from "../rate-list";

type Pdf = PDFKit.PDFDocument;
type SheetRow = { group: string; title: string; notes?: string; cells: string[] };
type Header = Pick<QuoteSnapshot, "company">["company"];
const regular = resolve("node_modules/@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf");
const bold = resolve("node_modules/@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf");
const margin = 44;
const ink = "#17191c";
const muted = "#4b5158";
const gold = "#D4AF37";
const rule = "#dce0e3";
const day = new Intl.DateTimeFormat("ro-RO", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Bucharest" });
const quantity = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 3 });
const price = (amount: number) => formatMoney(amount).replace(/[\u00a0\u202f]/g, " ");
const inline = (value: string) => value.replace(/\s+/gu, " ").trim();
const date = (value: string) => value ? day.format(new Date(value)) : "";

async function brandAsset() {
  const whiteHeader = process.env.BUSINESS_PDF_HEADER_FILE;
  if (whiteHeader) {
    const raw = await readFile(whiteHeader);
    const image = sharp(raw);
    const { width, height } = await image.metadata();
    if (width !== 850 || height !== 148) throw new Error("Unrecognized white letterhead dimensions");
    // The left section contains the artwork only. All issuer text comes from the immutable profile.
    return { logo: await image.extract({ left: 6, top: 9, width: 395, height: 131 }).png().toBuffer(), dark: false };
  }
  const svg = await readFile(resolve("public/logo/logo.svg"));
  return { logo: await sharp(svg).resize({ width: 900 }).png().toBuffer(), dark: true };
}

function text(doc: Pdf, content: string, x: number, y: number, width: number, options: PDFKit.Mixins.TextOptions = {}) {
  doc.text(content, x, y, { width, ...options });
}

function wrap(doc: Pdf, content: string, width: number) {
  const lines: string[] = [];
  let current = "";
  for (const word of content.split(/\s+/u)) {
    const joined = current ? `${current} ${word}` : word;
    if (doc.widthOfString(joined) <= width) { current = joined; continue; }
    if (current) lines.push(current);
    current = "";
    for (const character of word) {
      if (doc.widthOfString(current + character) > width && current) { lines.push(current); current = ""; }
      current += character;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function createSheet(doc: Pdf, asset: Awaited<ReturnType<typeof brandAsset>>, company: Header, caption: string, reference: string, compact=false) {
  const width = doc.page.width - 2 * margin;
  const bottom = doc.page.height - 80;
  let y = margin;
  function header(first: boolean) {
    y = margin;
    if (first) {
      if (compact&&!asset.dark) {
        doc.image(asset.logo,margin,y,{fit:[235,72]});
      } else if (compact) {
        doc.image(asset.logo,margin,y,{fit:[235,72]});
      } else if (asset.dark) {
        doc.roundedRect(margin, y, 147, 62, 4).fill("#151515");
        doc.image(asset.logo, margin + 6, y + 5, { width: 135 });
      } else doc.image(asset.logo, margin, y, { width: 147 });
      const right = margin + (compact?241:166);
      const rightWidth = margin+width-right;
      doc.font("Bold").fontSize(10).fillColor(ink);
      text(doc, inline(company.name), right, y, rightWidth, { align: "right" });
      let issuerY = doc.y + 3;
      doc.font("Regular").fontSize(8).fillColor(muted);
      for (const value of [
        [company.tax_id && `CUI ${company.tax_id}`, company.registration_no].filter(Boolean).join("  •  "),
        company.billing_address, [company.bank, company.iban].filter(Boolean).join("  •  "),
        [company.email, company.phone].filter(Boolean).join("  •  "),
      ].filter(Boolean)) {
        text(doc, inline(value), right, issuerY, rightWidth, { align: "right" });
        issuerY = doc.y + 2;
      }
      y = Math.max(y + 75, issuerY + 13);
      doc.moveTo(margin, y).lineTo(margin + width, y).lineWidth(1.3).stroke(compact?ink:gold);
      y += 14;
      doc.font("Bold").fontSize(22).fillColor(ink);
      text(doc, caption, margin, y, width);
      y = doc.y + 4;
      doc.font("Regular").fontSize(10).fillColor(compact?ink:gold);
      text(doc, reference, margin, y, width);
      y = doc.y + 14;
    } else {
      doc.font("Bold").fontSize(9).fillColor(ink);
      text(doc, "ANDYmedia – Event Pro Rentals", margin, y, width / 2);
      doc.font("Regular").fillColor(muted);
      text(doc, reference, margin + width / 2, y, width / 2, { align: "right" });
      y += 23;
    }
  }
  function ensure(height: number, tableHeader?: () => void) {
    if (y + height > bottom) {
      doc.addPage();
      header(false);
      tableHeader?.();
    }
  }
  function paragraph(title: string, content: string) {
    if (!content.trim()) return;
    ensure(title ? 32 : 14);
    if (title) {
      doc.font("Bold").fontSize(11).fillColor(ink);
      text(doc, title, margin, y, width);
      y = doc.y + 4;
    }
    doc.font("Regular").fontSize(9).fillColor(muted);
    for (const part of content.split(/\r?\n/u)) {
      doc.font("Regular").fontSize(9).fillColor(muted);
      const lines = wrap(doc, part.trim(), width);
      for (const line of lines.length ? lines : [""]) {
        ensure(14);
        doc.font("Regular").fontSize(9).fillColor(muted);
        text(doc, line, margin, y, width, { lineBreak: false });
        y += 13;
      }
    }
    y += 10;
  }
  function rateTable(columns:{label:string;width:number}[],rows:string[][]) {
    const tableWidth=width;
    const total=columns.reduce((sum,column)=>sum+column.width,0);
    const sizes=columns.map(column=>column.width*tableWidth/total);
    function head() {
      doc.moveTo(margin,y).lineTo(margin+width,y).lineWidth(.8).stroke("#111111");
      doc.font("Bold").fontSize(9.4).fillColor("#111111");
      let x=margin;
      columns.forEach((column,index)=>{
        text(doc,column.label,x+3,y+3,sizes[index]-6,{lineBreak:false});
        x+=sizes[index];
      });
      y+=17;
      doc.moveTo(margin,y).lineTo(margin+width,y).lineWidth(.6).stroke("#111111");
    }
    ensure(32);
    head();
    rows.forEach((row,index)=>{
      doc.font("Regular").fontSize(9.2);
      const cells=row.map((value,i)=>wrap(doc,value,sizes[i]-6));
      const height=Math.max(14,...cells.map(lines=>lines.length*11+4));
      ensure(height,head);
      if(index%2===0) doc.rect(margin,y,width,height).fill("#E2E2E2");
      doc.font("Regular").fontSize(9.2).fillColor("#111111");
      let x=margin;
      cells.forEach((lines,i)=>{
        lines.forEach((line,j)=>text(doc,line,x+3,y+2+j*11,sizes[i]-6,{lineBreak:false}));
        x+=sizes[i];
      });
      y+=height;
    });
    y+=5;
  }
  function table(columns: { label: string; width: number }[], rows: SheetRow[]) {
    const detailWidth = width - columns.reduce((sum, item) => sum + item.width, 0);
    function cells(values: string[], top: number, headerRow = false) {
      let x = margin + detailWidth;
      for (const [index, column] of columns.entries()) {
        doc.font(headerRow ? "Bold" : "Regular").fontSize(headerRow ? 8 : 9).fillColor(ink);
        text(doc, values[index] ?? "", x + 3, top, column.width - 6, { align: "right" });
        x += column.width;
      }
    }
    const tableHeader = () => {
      doc.rect(margin, y, width, 23).fill("#edf0f2");
      doc.font("Bold").fontSize(8).fillColor(ink);
      text(doc, "Echipament / serviciu", margin + 7, y + 5, detailWidth - 14);
      cells(columns.map(({ label }) => label), y + 5, true);
      y += 24;
    };
    let activeGroup = "";
    ensure(58);
    tableHeader();
    const expanded = rows.flatMap((row) => {
      const noteLines = row.notes ? wrap(doc.font("Regular").fontSize(8), inline(row.notes), detailWidth - 14) : [];
      if (noteLines.length <= 22) return [{ ...row, notes: noteLines.join("\n") }];
      return Array.from({ length: Math.ceil(noteLines.length / 22) }, (_, index) => ({
        ...row, title: index ? "Descriere (continuare)" : row.title,
        notes: noteLines.slice(index * 22, index * 22 + 22).join("\n"), cells: index ? [] : row.cells,
      }));
    });
    for (const row of expanded) {
      doc.font("Bold").fontSize(9);
      const nameHeight = doc.heightOfString(inline(row.title), { width: detailWidth - 14 });
      doc.font("Regular").fontSize(8);
      const notes = row.notes || "";
      const notesHeight = notes ? doc.heightOfString(notes, { width: detailWidth - 14 }) : 0;
      doc.font("Regular").fontSize(9);
      const cellHeight = Math.max(0, ...row.cells.map((value, i) => doc.heightOfString(value, { width: columns[i].width - 6 })));
      const rowHeight = Math.max(26, nameHeight + notesHeight + 13, cellHeight + 13);
      const groupChanged = row.group !== activeGroup;
      doc.font("Bold").fontSize(8);
      const groupHeight = groupChanged ? Math.max(21, doc.heightOfString(inline(row.group), { width: width - 14 }) + 11) : 0;
      ensure(rowHeight + groupHeight, tableHeader);
      if (groupChanged) {
        doc.font("Bold").fontSize(8).fillColor(gold);
        text(doc, inline(row.group), margin + 7, y + 6, width - 14);
        y += groupHeight;
        activeGroup = row.group;
      }
      doc.font("Bold").fontSize(9).fillColor(ink);
      text(doc, inline(row.title), margin + 7, y + 5, detailWidth - 14);
      if (notes) {
        doc.font("Regular").fontSize(8).fillColor(muted);
        text(doc, notes, margin + 7, y + 6 + nameHeight, detailWidth - 14);
      }
      cells(row.cells, y + 5);
      y += rowHeight;
      doc.moveTo(margin, y).lineTo(margin + width, y).lineWidth(0.5).stroke(rule);
    }
    y += 13;
  }
  function totals(items: { label: string; value: string; highlighted?: boolean }[]) {
    ensure(items.length * 22 + 15);
    for (const item of items) {
      if (item.highlighted) doc.rect(margin + width / 3, y, width * 2 / 3, 21).fill("#f4eee9");
      doc.font(item.highlighted ? "Bold" : "Regular").fontSize(10).fillColor(ink);
      text(doc, item.label, margin + width / 3 + 9, y + 4, width * 0.39);
      text(doc, item.value, margin + width * 0.71, y + 4, width * 0.29 - 8, { align: "right" });
      y += 22;
    }
    y += 13;
  }
  function footer() {
    const pages = doc.bufferedPageRange();
    for (let index = pages.start; index < pages.start + pages.count; index++) {
      doc.switchToPage(index);
      const footerY = doc.page.height - 67;
      doc.moveTo(margin, footerY).lineTo(margin + width, footerY).lineWidth(0.5).stroke(rule);
      doc.font("Regular").fontSize(8).fillColor(muted);
      text(doc, "ANDYmedia · Event Pro Rentals", margin, footerY + 8, width / 2, { lineBreak: false });
      text(doc, `Pagina ${index + 1} / ${pages.count}`, margin + width / 2, footerY + 8, width / 2, { lineBreak: false, align: "right" });
    }
  }
  header(true);
  return { paragraph, table, rateTable, totals, footer };
}

async function generate(title: string, company: Header, reference: string, paint: (sheet: ReturnType<typeof createSheet>) => void, compact=false) {
  const asset = await brandAsset();
  const doc = new PDFDocument({ size: "A4", margin, bufferPages: true, info: { Title: title, Author: "ANDYmedia" } });
  const output = new Promise<Buffer>((resolveOutput, reject) => {
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolveOutput(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  try {
    doc.registerFont("Regular", regular).registerFont("Bold", bold);
    const sheet = createSheet(doc, asset, company, title, reference,compact);
    paint(sheet);
    sheet.footer();
    doc.end();
  } catch (error) {
    doc.destroy(error instanceof Error ? error : new Error("PDF rendering failed"));
  }
  return output;
}

export async function renderQuotePdf(snapshot: QuoteSnapshot, preview = false) {
  const detailed = snapshot.mode === "detailed";
  const { totals } = snapshot;
  const reference = preview ? "PREVIZUALIZARE • Ciornă" : `Nr. ${snapshot.number}  •  ${date(snapshot.issuedAt)}`;
  return generate("Ofertă comercială", snapshot.company, reference, (sheet) => {
    const client = snapshot.client;
    sheet.paragraph("Beneficiar", [
      [client.name, client.tax_id && `CUI ${client.tax_id}`, client.registration_no].filter(Boolean).join(" · "),
      client.billing_address, [client.contact_name, client.email, client.phone].filter(Boolean).join(" · "),
    ].filter(Boolean).join("\n"));
    sheet.paragraph("Eveniment", [
      [snapshot.event, snapshot.location].filter(Boolean).join(" · "),
      (snapshot.start||snapshot.end)&&`Perioadă: ${[date(snapshot.start), date(snapshot.end)].filter(Boolean).join(" – ")}`,
      snapshot.validUntil&&`Valabilă până la ${date(snapshot.validUntil)}`,
    ].filter(Boolean).join("\n"));
    const timeLabel = snapshot.lines.some(line => line.elapsedMinutes) ? "Durată" : "Durată ×";
    const columns = detailed ? [
      { label: "Cantitate", width: 70 }, { label: timeLabel, width: 49 }, { label: "Tarif unitar", width: 82 },
      { label: "Reducere", width: 76 }, { label: "Total", width: 83 },
    ] : [{ label: "Cantitate", width: 120 }, { label: timeLabel, width: 70 }];
    const rows = snapshot.lines.map((line) => ({
      group: line.group || lineKinds[line.kind], title: line.title, notes: detailed ? line.notes : undefined,
      cells: [`${quantity.format(line.quantity / 1000)} ${line.unit}`, line.elapsedMinutes ? formatDuration(line.elapsedMinutes) : quantity.format(line.duration / 1000),
        ...(detailed ? [price(line.amount!), line.lineDiscount ? price(line.lineDiscount) : "—", price(line.total)] : [])],
    }));
    sheet.table(columns, rows);
    const summary = detailed ? [
      { label: "Subtotal după reducerile pe poziții", value: price(totals.subtotal) },
      ...(totals.discount ? [{ label: "Ajustare globală", value: `− ${price(totals.discount)}` }] : []),
      ...(snapshot.company.vat_registered ? [
        { label: "Total fără TVA", value: price(totals.net) },
        { label: `TVA · ${quantity.format((snapshot.company.vat_basis_points ?? 0) / 100)}%`, value: price(totals.vat) },
      ] : []),
    ] : [];
    sheet.totals([...summary, { label: detailed ? "Total" : "Preț final", value: price(totals.gross), highlighted: true },
      ...(totals.advance ? [{ label: "Avans", value: price(totals.advance) }, { label: "Rest de plată", value: price(totals.due) }] : []),
    ]);
    sheet.paragraph("", snapshot.company.vat_registered
      ? detailed ? "" : `Prețul final include TVA (${quantity.format((snapshot.company.vat_basis_points ?? 0) / 100)}%).`
      : "Emitent neînregistrat în scopuri de TVA.");
    sheet.paragraph("Observații", snapshot.remarks);
    sheet.paragraph("Condiții de închiriere", snapshot.rentalTerms ?? "");
    sheet.paragraph("Condiții comerciale", snapshot.conditions);
  });
}

export async function renderRatePdf(company: Header, entries: { title: string; group: string; notes: string; amount: number; unit: string }[], at: Date) {
  return generate("Tarife private de închiriere", company, `Tarife active la ${day.format(at)} · Evidență internă`, (sheet) => {
    sheet.table([{ label: "Unitate", width: 110 }, { label: "Tarif standard", width: 110 }],
      entries.map((entry) => ({ ...entry, cells: [entry.unit, price(entry.amount)] })));
    sheet.paragraph("Echipamente", rentalTerm);
  });
}

export async function renderRateListPdf(company: Header, options: {
  year: number; from: string; until: string; issued: Date; showStock: boolean; atRequest: boolean;
  conditions: { equipment: string; services: string }; rows: RateListRow[];
}) {
  return generate(`Listă generală de tarife ${options.year}`, company,
    [`Emisă la ${day.format(options.issued)}`,options.from&&`Valabilă de la ${date(options.from)}`,options.until&&`Până la ${date(options.until)}`].filter(Boolean).join(" · "), sheet => {
    for (const [kind, title] of [["equipment", "A. Închiriere echipamente"], ["services", "B. Alte servicii"]] as const) {
      const rows = options.rows.filter(row => row.kind === kind);
      if (!rows.length) continue;
      sheet.paragraph("", title);
      const showStock = kind === "equipment" && options.showStock;
      sheet.rateTable([{label:"Nr.",width:25},{label:"Denumire",width:126},{label:"Descriere",width:94},
        ...(showStock?[{label:"Stoc",width:45}]:[]),{label:"Unitate",width:48},{label:"Tarif",width:56},{label:"Mențiuni",width:113}],
      rows.map((row,index)=>[String(row.original??index+1),row.title,row.description??"",
        ...(showStock?[row.stock]:[]),row.unit,
        row.amount===null?(options.atRequest?"La cerere":"—"):price(row.amount),row.notes]));
      sheet.paragraph("Condiții comerciale", options.conditions[kind].split(/\r?\n/).map(line => line.trim())
        .filter(Boolean).map(line => `* ${line.replace(/^\*\s*/, "")}`).join("\n"));
    }
  },true);
}

export async function renderLogisticsPdf(company: Header, document: {
  title: string; reference: string; lines: { title: string; notes?: string; amount?: string }[];
  context: string; internal: boolean;
}) {
  return generate(document.title, company, document.reference, sheet => {
    sheet.paragraph(document.internal ? "Document intern" : "Document pentru predare",document.context);
    sheet.table([{label:"Cantitate",width:65}],document.lines.map(line=>({
      group:"",title:line.title,notes:line.notes,cells:[line.amount ?? ""],
    })));
    if (!document.internal) sheet.paragraph("Semnături","Predat de ____________________  ·  Primit de ____________________");
  });
}
