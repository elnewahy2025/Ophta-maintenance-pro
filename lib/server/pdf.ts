import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

type Row = (string | number | null | undefined)[];

export type PdfTable = {
  title: string;
  subtitle?: string;
  columns: string[];
  rows: Row[];
  meta?: { label: string; value: string }[];
  landscape?: boolean;
};

function toWinAnsi(text: string): string {
  const map: Record<string, string> = {
    "\u2018": "'", "\u2019": "'", "\u201C": '"', "\u201D": '"',
    "\u2013": "-", "\u2014": "-", "\u2026": "...", "\u00A0": " ",
    "\u2022": "*", "\u2192": "->", "\u2190": "<-", "\u2264": "<=",
    "\u2265": ">=", "\u00B1": "+/-", "\u00B0": "deg"
  };
  let out = "";
  for (const ch of text) {
    const replacement = map[ch];
    if (replacement !== undefined) { out += replacement; continue; }
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) out += ch;
    else out += "?";
  }
  return out;
}

function safe(value: unknown): string {
  if (value === null || value === undefined) return "";
  return toWinAnsi(String(value).replace(/[\r\n]+/g, " ").trim());
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = safe(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = line + " " + words[i];
    if (font.widthOfTextAtSize(next, size) <= maxWidth) line = next;
    else { lines.push(line); line = words[i]; }
  }
  lines.push(line);
  return lines;
}

export async function renderPdfTable(docInfo: PdfTable): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const margin = 36;
  const pageW = docInfo.landscape ? 842 : 595;
  const pageH = docInfo.landscape ? 595 : 842;
  const contentW = pageW - margin * 2;
  const fontSize = 8.5;
  const headerSize = 8.5;
  const lineH = 12;
  const colCount = Math.max(1, docInfo.columns.length);
  const colW = contentW / colCount;

  let page = pdf.addPage([pageW, pageH]);
  let y = pageH - margin;

  const drawHeader = (cont = false) => {
    page.drawText(safe(docInfo.title), { x: margin, y, size: 16, font: bold, color: rgb(0.07, 0.11, 0.18) });
    y -= 18;
    const sub = [docInfo.subtitle, cont ? "(continued)" : null].filter(Boolean).join(" ");
    if (sub) {
      page.drawText(safe(sub).slice(0, 140), { x: margin, y, size: 9, font, color: rgb(0.35, 0.4, 0.47) });
      y -= 14;
    }
    page.drawText(`Generated ${new Date().toISOString().slice(0, 19).replace("T", " ")} UTC`, { x: margin, y, size: 8, font, color: rgb(0.45, 0.5, 0.56) });
    y -= 10;
    if (docInfo.meta && docInfo.meta.length && !cont) {
      const metaLine = docInfo.meta.map((m) => `${m.label}: ${m.value}`).join("   |   ").slice(0, 180);
      page.drawText(safe(metaLine), { x: margin, y, size: 8, font, color: rgb(0.25, 0.3, 0.36) });
      y -= 14;
    }
    y -= 4;
    // table header
    page.drawRectangle({ x: margin, y: y - 4, width: contentW, height: 16, color: rgb(0.94, 0.96, 0.98) });
    docInfo.columns.forEach((col, i) => {
      page.drawText(safe(col).slice(0, Math.floor(colW / 5)), { x: margin + i * colW + 3, y, size: headerSize, font: bold, color: rgb(0.2, 0.25, 0.32) });
    });
    y -= 18;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = pdf.addPage([pageW, pageH]);
      y = pageH - margin;
      drawHeader(true);
    }
  };

  drawHeader(false);

  const rows = docInfo.rows.length ? docInfo.rows : [["No records"]];
  for (const row of rows) {
    const cells = docInfo.columns.map((_, i) => safe(row[i] ?? ""));
    const wrapped = cells.map((cell) => wrap(cell, font, fontSize, colW - 6));
    const maxLines = Math.min(4, Math.max(1, ...wrapped.map((w) => w.length)));
    const rowH = maxLines * lineH + 6;
    ensureSpace(rowH);
    // row line
    page.drawLine({ start: { x: margin, y: y - rowH + 10 }, end: { x: margin + contentW, y: y - rowH + 10 }, thickness: 0.3, color: rgb(0.88, 0.9, 0.93) });
    wrapped.forEach((lines, i) => {
      lines.slice(0, maxLines).forEach((line, li) => {
        page.drawText(line.slice(0, 60), { x: margin + i * colW + 3, y: y - li * lineH, size: fontSize, font, color: rgb(0.15, 0.18, 0.22) });
      });
    });
    y -= rowH;
  }

  // footer page numbers
  const pages = pdf.getPages();
  pages.forEach((p, idx) => {
    p.drawText(`Page ${idx + 1} of ${pages.length}`, { x: margin, y: 18, size: 8, font, color: rgb(0.55, 0.58, 0.62) });
    p.drawText(safe(docInfo.title).slice(0, 60), { x: pageW - margin - 160, y: 18, size: 8, font, color: rgb(0.55, 0.58, 0.62) });
  });

  return pdf.save();
}
