import Papa from "papaparse";
import ExcelJS from "exceljs";

export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 5000;

export interface ParsedSheet {
  fileType: "csv" | "xlsx";
  headers: string[];
  rows: Record<string, string>[];
  sheetName?: string;
}

export class ImportFileError extends Error {}

/** Detect file type from content (magic bytes), not just the extension. */
export function detectType(filename: string, buf: Buffer): "csv" | "xlsx" | "xls" | null {
  const ext = filename.toLowerCase().split(".").pop();
  const isZip = buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  const isOle = buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  if (ext === "xlsx" && isZip) return "xlsx";
  if (ext === "xls" && isOle) return "xls";
  if (ext === "csv" && !isZip && !isOle) {
    // reject binary content masquerading as CSV
    const sample = buf.subarray(0, 4096);
    if (sample.includes(0)) return null;
    return "csv";
  }
  return null;
}

function cellToString(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    // ExcelJS returns dates as UTC midnight
    return v.toISOString().slice(0, 10);
  }
  if (typeof v === "object") {
    if ("result" in v) return cellToString((v as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue); // never evaluate formulas: take cached result
    if ("richText" in v) return (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join("");
    if ("hyperlink" in v) {
      const h = v as ExcelJS.CellHyperlinkValue;
      return typeof h.text === "string" && /^https?:/i.test(h.text) ? h.text : h.hyperlink;
    }
    if ("error" in v) return "";
    return "";
  }
  return String(v);
}

function finalize(headersRaw: string[], data: string[][], fileType: ParsedSheet["fileType"], sheetName?: string): ParsedSheet {
  // de-duplicate / fill blank header names
  const seen = new Map<string, number>();
  const headers = headersRaw.map((h, i) => {
    let name = (h || "").replace(/^﻿/, "").trim() || `Column ${i + 1}`;
    const c = seen.get(name.toLowerCase()) ?? 0;
    seen.set(name.toLowerCase(), c + 1);
    if (c) name = `${name} (${c + 1})`;
    return name;
  });
  const rows = data
    .filter((r) => r.some((c) => (c ?? "").toString().trim() !== ""))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").toString()])));
  if (!headers.length) throw new ImportFileError("The file has no header row.");
  if (!rows.length) throw new ImportFileError("The file has a header row but no listing rows.");
  if (rows.length > MAX_IMPORT_ROWS) throw new ImportFileError(`The file has ${rows.length} rows; the limit is ${MAX_IMPORT_ROWS}.`);
  return { fileType, headers, rows, sheetName };
}

export async function parseSpreadsheet(filename: string, buf: Buffer): Promise<ParsedSheet> {
  if (buf.length === 0) throw new ImportFileError("The file is empty.");
  if (buf.length > MAX_IMPORT_BYTES) throw new ImportFileError("The file is larger than 10 MB.");
  const type = detectType(filename, buf);
  if (type === "xls")
    throw new ImportFileError(
      "Legacy .xls files are not supported. In Excel choose File → Save As → Excel Workbook (.xlsx) or CSV, then upload again.",
    );
  if (!type) throw new ImportFileError("Unsupported or unrecognized file. Upload a .csv or .xlsx spreadsheet.");

  if (type === "csv") {
    const text = buf.toString("utf8");
    const res = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
    if (res.errors.length && !res.data.length) throw new ImportFileError(`Could not read CSV: ${res.errors[0].message}`);
    const [headers, ...data] = res.data;
    return finalize(headers ?? [], data, "csv");
  }

  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
  } catch (e) {
    throw new ImportFileError(`Could not read the Excel workbook: ${(e as Error).message}`);
  }
  const ws = wb.worksheets.find((w) => w.state === "visible" && w.actualRowCount > 0) ?? wb.worksheets[0];
  if (!ws) throw new ImportFileError("The workbook has no worksheets.");
  const grid: string[][] = [];
  const colCount = ws.actualColumnCount || ws.columnCount;
  ws.eachRow({ includeEmpty: false }, (row) => {
    const out: string[] = [];
    for (let c = 1; c <= colCount; c++) out.push(cellToString(row.getCell(c).value));
    grid.push(out);
  });
  const [headers, ...data] = grid;
  return finalize(headers ?? [], data, "xlsx", ws.name);
}
