import { getUnitEconomics, normalizePosCategory } from '../data/initialCatalog';
import { PosCategory, PosProduct } from '../types/pos';

export const DEFAULT_SHEET_TITLE = 'GVA Charity Stall';
export const DEFAULT_TAB_NAME = 'GVA Charity Stall';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsAuthError extends Error {
  constructor(message = 'Google Sheets session expired. Please sign in again.') {
    super(message);
    this.name = 'SheetsAuthError';
  }
}

export interface SheetRowProduct {
  name: string;
  category: PosCategory | null;
  originalPriceKHR: number | null;
  priceKHR: number;
  totalStock: number;
  soldQty: number;
  rowIndex: number;
}

export interface PulledSheetState {
  rows: SheetRowProduct[];
}

export function parseSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/?([a-zA-Z0-9-_]{15,})/);
  if (match && match[1]) return match[1];
  return trimmed.replace(/[^a-zA-Z0-9-_]/g, '');
}

export function computeCatalogSyncHash(
  products: PosProduct[],
  exchangeRate: number,
  extraExpensesKHR: number
): string {
  const ordered = [...products].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );
  const compact = ordered.map((p) => {
    const econ = getUnitEconomics(p);
    return [
      p.id,
      p.name.trim(),
      p.category,
      Math.round(econ.unitCostKHR),
      Math.round(p.priceKHR),
      Math.round(p.totalStock),
      Math.round(p.soldQty),
    ];
  });
  return JSON.stringify({
    r: Math.round(exchangeRate),
    e: Math.round(extraExpensesKHR),
    p: compact,
  });
}

function quoteSheetName(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

function colLetter(zeroIdx: number): string {
  let n = zeroIdx;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

function parseCleanNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const raw = String(val ?? '')
    .replace(/[៛$,\s%]/g, '')
    .trim();
  if (!raw) return null;
  const n = parseFloat(raw);
  return Number.isFinite(n) ? n : null;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur);
  return cells;
}

function parseCsv(csvText: string): string[][] {
  return csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map(parseCsvLine);
}

async function sheetsFetch<T = unknown>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw new SheetsAuthError(
      res.status === 401
        ? 'Google session expired. Please sign in with Google again.'
        : 'Permission denied. Make sure this Google account has Editor access to the spreadsheet.'
    );
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throw new Error(
      body?.error?.message || `Google Sheets request failed (${res.status}).`
    );
  }
  return (await res.json()) as T;
}

interface SpreadsheetMeta {
  spreadsheetId: string;
  spreadsheetUrl: string;
  sheets?: Array<{
    properties?: {
      sheetId?: number;
      title?: string;
    };
    merges?: Array<{
      startRowIndex?: number;
      endRowIndex?: number;
      startColumnIndex?: number;
      endColumnIndex?: number;
    }>;
  }>;
}

/**
 * Resolves the target tab WITHOUT modifying any styling or creating extra tabs.
 * Prefers preferredTabName if provided & found, otherwise picks the FIRST existing tab.
 */
export async function resolveExistingTab(
  spreadsheetId: string,
  accessToken: string,
  preferredTabName?: string
): Promise<{
  sheetId: number;
  tabName: string;
  spreadsheetUrl: string;
  merges: NonNullable<NonNullable<SpreadsheetMeta['sheets']>[number]['merges']>;
}> {
  const meta = await sheetsFetch<SpreadsheetMeta>(
    `${SHEETS_BASE}/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,sheets(properties(sheetId,title),merges)`,
    accessToken
  );

  const sheets = meta.sheets ?? [];
  if (sheets.length === 0) {
    throw new Error('This spreadsheet has no tabs.');
  }

  let picked = sheets[0];
  if (preferredTabName && preferredTabName.trim()) {
    const match = sheets.find(
      (s) => s.properties?.title?.toLowerCase() === preferredTabName.trim().toLowerCase()
    );
    if (match) picked = match;
  }

  return {
    sheetId: picked.properties?.sheetId ?? 0,
    tabName: picked.properties?.title || 'Sheet1',
    spreadsheetUrl:
      meta.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    merges: picked.merges ?? [],
  };
}

interface DetectedLayout {
  headerRowIdx: number; // 0-indexed
  nameCol: number;
  catCol: number | null;
  origCol: number;
  priceCol: number;
  stockCol: number;
  soldCol: number;
  leftCol: number;
  profitCol: number;
  totalSalesRowIdx: number | null; // 0-indexed
  totalProfitRowIdx: number | null; // 0-indexed
  totalSalesLabelCol: number;
  totalProfitLabelCol: number;
}

function detectTableLayout(values: unknown[][]): DetectedLayout {
  let headerRowIdx = 0;
  let nameCol = 0;
  let catCol: number | null = null;
  let origCol = 1;
  let priceCol = 2;
  let stockCol = 3;
  let soldCol = 4;
  let leftCol = 5;
  let profitCol = 6;

  // Locate header row by scanning first 10 rows
  for (let r = 0; r < Math.min(10, values.length); r++) {
    const row = (values[r] ?? []).map((c) => String(c ?? '').trim().toLowerCase());
    const foundName = row.findIndex((c) => c.includes('product') || c === 'item' || c === 'name');
    const foundStock = row.findIndex((c) => c.includes('total stock') || c === 'stock');
    if (foundName >= 0 && (foundStock >= 0 || row.some((c) => c.includes('price')))) {
      headerRowIdx = r;
      nameCol = foundName;
      const cat = row.findIndex((c) => c === 'category' || c.includes('category') || c === 'cat');
      const o = row.findIndex((c) => c.includes('original') || c.includes('cost') || c === 'orig');
      const p = row.findIndex(
        (c, i) => i !== o && (c === 'price' || c.includes('sell') || (c.includes('price') && !c.includes('original')))
      );
      const s = row.findIndex((c) => c.includes('total stock') || c === 'stock' || c === 'total');
      const sl = row.findIndex((c) => c.includes('sale') || c.includes('sold'));
      const cur = row.findIndex((c) => c.includes('current') || c.includes('left') || c.includes('remain'));
      const pr = row.findIndex((c) => c.includes('profit'));
      if (cat >= 0) catCol = cat;
      if (o >= 0) origCol = o;
      if (p >= 0) priceCol = p;
      if (s >= 0) stockCol = s;
      if (sl >= 0) soldCol = sl;
      if (cur >= 0) leftCol = cur;
      if (pr >= 0) profitCol = pr;
      break;
    }
  }

  let totalSalesRowIdx: number | null = null;
  let totalProfitRowIdx: number | null = null;
  let totalSalesLabelCol = soldCol;
  let totalProfitLabelCol = soldCol;

  for (let r = headerRowIdx + 1; r < values.length; r++) {
    const row = values[r] ?? [];
    for (let c = 0; c < row.length; c++) {
      const txt = String(row[c] ?? '').trim().toLowerCase();
      if (txt === 'total sales' || txt === 'total sale' || txt.startsWith('total sale')) {
        totalSalesRowIdx = r;
        totalSalesLabelCol = c;
      } else if (txt === 'total profit' || txt === 'total profits' || txt.startsWith('total profit')) {
        totalProfitRowIdx = r;
        totalProfitLabelCol = c;
      }
    }
  }

  return {
    headerRowIdx,
    nameCol,
    catCol,
    origCol,
    priceCol,
    stockCol,
    soldCol,
    leftCol,
    profitCol,
    totalSalesRowIdx,
    totalProfitRowIdx,
    totalSalesLabelCol,
    totalProfitLabelCol,
  };
}

/**
 * VALUES-ONLY push to the user's existing spreadsheet!
 * Strictly preserves ALL fonts, colors, sizes, borders, column widths, row heights & layout.
 * Never uploads any image. Preserves existing formulas in Current Stock / Profit / Totals.
 */
export async function syncValuesOnlyToSheet(params: {
  accessToken: string;
  spreadsheetId: string;
  tabName?: string;
  products: PosProduct[];
}): Promise<{ tabName: string; spreadsheetUrl: string }> {
  const { accessToken, spreadsheetId, products } = params;
  const tabInfo = await resolveExistingTab(spreadsheetId, accessToken, params.tabName);
  const quoted = quoteSheetName(tabInfo.tabName);

  // Read existing cells WITH formulas so we NEVER clobber the user's custom formulas
  const existingRes = await sheetsFetch<{ values?: unknown[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${quoted}!A1:K100`
    )}?valueRenderOption=FORMULA`,
    accessToken
  );

  const values = existingRes.values ?? [];
  const layout = detectTableLayout(values);
  const firstDataRowIdx = layout.headerRowIdx + 1; // 0-indexed (e.g. row 2 -> idx 1)
  const firstDataRowNum = firstDataRowIdx + 1; // 1-indexed (e.g. 2)

  // Determine where data rows end (never overwrite Total Sales / Total Profit rows!)
  const firstSummaryRowIdx = Math.min(
    layout.totalSalesRowIdx ?? 999,
    layout.totalProfitRowIdx ?? 999
  );
  const maxExistingDataRowIdx =
    firstSummaryRowIdx < 999
      ? Math.max(firstDataRowIdx, firstSummaryRowIdx - 1)
      : Math.max(firstDataRowIdx + products.length - 1, firstDataRowIdx + 15);

  const ordered = [...products].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );

  // Respect table capacity if user has a fixed Total Sales row below
  const availableSlots =
    firstSummaryRowIdx < 999
      ? Math.max(0, firstSummaryRowIdx - firstDataRowIdx)
      : Math.max(ordered.length, 16);
  const itemsToWrite = ordered.slice(0, availableSlots);
  const lastRowNum = firstDataRowIdx + Math.max(itemsToWrite.length, availableSlots);

  const dataBatch: Array<{ range: string; values: (string | number)[][] }> = [];

  const nCol = colLetter(layout.nameCol);
  const cCol = layout.catCol !== null ? colLetter(layout.catCol) : null;
  const oCol = colLetter(layout.origCol);
  const pCol = colLetter(layout.priceCol);
  const stCol = colLetter(layout.stockCol);
  const slCol = colLetter(layout.soldCol);
  const lCol = colLetter(layout.leftCol);
  const prCol = colLetter(layout.profitCol);

  // Push editable columns row-by-row (preserving dropdown validation & formatting)
  const rowCountToUpdate = Math.max(itemsToWrite.length, Math.min(availableSlots, 25));
  for (let i = 0; i < rowCountToUpdate; i++) {
    const rIdx = firstDataRowIdx + i;
    const rNum = rIdx + 1;
    const existingRow = values[rIdx] ?? [];
    const p = itemsToWrite[i];

    if (p) {
      const econ = getUnitEconomics(p);
      // Push Product Name, (Category if present), Original Price, Price, Total Stock, Sale(s)
      dataBatch.push({ range: `${quoted}!${nCol}${rNum}`, values: [[p.name.trim()]] });
      if (cCol) {
        dataBatch.push({ range: `${quoted}!${cCol}${rNum}`, values: [[p.category]] });
      }
      dataBatch.push(
        { range: `${quoted}!${oCol}${rNum}`, values: [[Math.round(econ.unitCostKHR)]] },
        { range: `${quoted}!${pCol}${rNum}`, values: [[Math.round(p.priceKHR)]] },
        { range: `${quoted}!${stCol}${rNum}`, values: [[Math.round(p.totalStock)]] },
        { range: `${quoted}!${slCol}${rNum}`, values: [[Math.round(p.soldQty)]] }
      );

      // Write Current Stock formula ONLY if cell is empty (preserve any user formula!)
      const existingLeft = String(existingRow[layout.leftCol] ?? '').trim();
      if (!existingLeft.startsWith('=')) {
        dataBatch.push({
          range: `${quoted}!${lCol}${rNum}`,
          values: [[`=IF(${nCol}${rNum}="","",${stCol}${rNum}-${slCol}${rNum})`]],
        });
      }

      // Write Profit formula ONLY if cell is empty (preserve any user formula!)
      const existingProfit = String(existingRow[layout.profitCol] ?? '').trim();
      if (!existingProfit.startsWith('=')) {
        dataBatch.push({
          range: `${quoted}!${prCol}${rNum}`,
          values: [[`=IF(${nCol}${rNum}="","",${slCol}${rNum}*(${pCol}${rNum}-${oCol}${rNum}))`]],
        });
      }
    } else if (rIdx <= maxExistingDataRowIdx) {
      // Only blank out old leftover non-placeholder data rows (keep pure numbers like "15", "16" blanked softly)
      const existingName = String(existingRow[layout.nameCol] ?? '').trim();
      if (existingName && !/^\d+$/.test(existingName)) {
        dataBatch.push({ range: `${quoted}!${nCol}${rNum}`, values: [['']] });
        if (cCol) {
          dataBatch.push({ range: `${quoted}!${cCol}${rNum}`, values: [['']] });
        }
        dataBatch.push(
          { range: `${quoted}!${oCol}${rNum}`, values: [['']] },
          { range: `${quoted}!${pCol}${rNum}`, values: [['']] },
          { range: `${quoted}!${stCol}${rNum}`, values: [['']] },
          { range: `${quoted}!${slCol}${rNum}`, values: [['']] }
        );
      }
    }
  }

  // Helper to resolve value cell next to "Total Sales" / "Total Profit" without breaking merged cells
  const findTotalTargetCol = (rowIdx: number, labelCol: number): number => {
    const merge = tabInfo.merges.find(
      (m) =>
        typeof m.startRowIndex === 'number' &&
        typeof m.endRowIndex === 'number' &&
        rowIdx >= m.startRowIndex &&
        rowIdx < m.endRowIndex &&
        typeof m.startColumnIndex === 'number' &&
        typeof m.endColumnIndex === 'number' &&
        labelCol + 1 >= m.startColumnIndex &&
        labelCol + 1 < m.endColumnIndex
    );
    if (merge && typeof merge.startColumnIndex === 'number') {
      return merge.startColumnIndex;
    }
    return layout.profitCol > labelCol ? layout.profitCol : labelCol + 1;
  };

  if (layout.totalSalesRowIdx !== null) {
    const rIdx = layout.totalSalesRowIdx;
    const rNum = rIdx + 1;
    const rowCells = values[rIdx] ?? [];
    const rowAlreadyHasFormula = rowCells.some(
      (cell, idx) => idx > layout.totalSalesLabelCol && String(cell ?? '').trim().startsWith('=')
    );
    if (!rowAlreadyHasFormula) {
      const tCol = findTotalTargetCol(rIdx, layout.totalSalesLabelCol);
      dataBatch.push({
        range: `${quoted}!${colLetter(tCol)}${rNum}`,
        values: [[`=SUMPRODUCT(${pCol}${firstDataRowNum}:${pCol}${lastRowNum},${slCol}${firstDataRowNum}:${slCol}${lastRowNum})`]],
      });
    }
  }

  if (layout.totalProfitRowIdx !== null) {
    const rIdx = layout.totalProfitRowIdx;
    const rNum = rIdx + 1;
    const rowCells = values[rIdx] ?? [];
    const rowAlreadyHasFormula = rowCells.some(
      (cell, idx) => idx > layout.totalProfitLabelCol && String(cell ?? '').trim().startsWith('=')
    );
    if (!rowAlreadyHasFormula) {
      const tCol = findTotalTargetCol(rIdx, layout.totalProfitLabelCol);
      dataBatch.push({
        range: `${quoted}!${colLetter(tCol)}${rNum}`,
        values: [[`=SUM(${prCol}${firstDataRowNum}:${prCol}${lastRowNum})`]],
      });
    }
  }

  if (dataBatch.length > 0) {
    await sheetsFetch(
      `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: dataBatch,
        }),
      }
    );
  }

  return { tabName: tabInfo.tabName, spreadsheetUrl: tabInfo.spreadsheetUrl };
}

function extractRowsFromMatrix(values: unknown[][]): PulledSheetState {
  const layout = detectTableLayout(values);
  const rows: SheetRowProduct[] = [];

  for (let r = layout.headerRowIdx + 1; r < values.length; r++) {
    const row = values[r] ?? [];
    const nameRaw = String(row[layout.nameCol] ?? '').trim();
    const rowJoinedLower = row.map((c) => String(c ?? '').trim().toLowerCase()).join(' ');

    // Stop or skip summary rows
    if (
      rowJoinedLower.includes('total sales') ||
      rowJoinedLower.includes('total sale') ||
      rowJoinedLower.includes('total profit') ||
      nameRaw.toLowerCase() === 'totals'
    ) {
      continue;
    }

    const categoryVal =
      layout.catCol !== null ? normalizePosCategory(row[layout.catCol]) : null;
    const origNum = parseCleanNumber(row[layout.origCol]);
    const priceNum = parseCleanNumber(row[layout.priceCol]);
    const stockNum = parseCleanNumber(row[layout.stockCol]);
    const soldNum = parseCleanNumber(row[layout.soldCol]);

    const hasAnyNumbers =
      origNum !== null || priceNum !== null || stockNum !== null || soldNum !== null;

    // Skip completely empty rows or pure placeholder numbers like "1", "2", ... with no data
    if (!nameRaw || (/^\d+$/.test(nameRaw) && !hasAnyNumbers)) {
      continue;
    }

    rows.push({
      name: nameRaw.slice(0, 80),
      category: categoryVal,
      originalPriceKHR: origNum !== null ? Math.max(0, Math.round(origNum)) : null,
      priceKHR: Math.max(0, Math.round(priceNum ?? 0)),
      totalStock: Math.max(0, Math.round(stockNum ?? 0)),
      soldQty: Math.max(0, Math.round(soldNum ?? 0)),
      rowIndex: r + 1,
    });
  }

  return { rows };
}

/** Pulls editable values from the user's existing Google Sheet (authenticated OAuth). */
export async function pullCatalogFromSheet(params: {
  accessToken: string;
  spreadsheetId: string;
  tabName?: string;
}): Promise<PulledSheetState & { tabName: string }> {
  const { accessToken, spreadsheetId } = params;
  const tabInfo = await resolveExistingTab(spreadsheetId, accessToken, params.tabName);
  const quoted = quoteSheetName(tabInfo.tabName);
  const res = await sheetsFetch<{ values?: unknown[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${quoted}!A1:K100`
    )}?valueRenderOption=UNFORMATTED_VALUE`,
    accessToken
  );
  const extracted = extractRowsFromMatrix(res.values ?? []);
  return { ...extracted, tabName: tabInfo.tabName };
}

/** Read-only fallback pull from a public ("Anyone with the link can view") Google Sheet. */
export async function pullCatalogFromPublicSheet(
  spreadsheetId: string
): Promise<PulledSheetState> {
  const res = await fetch(
    `/api/sheets/public-pull?spreadsheetId=${encodeURIComponent(spreadsheetId)}`
  );
  const body = (await res.json().catch(() => ({}))) as { csv?: string; error?: string };
  if (!res.ok || !body.csv) {
    throw new Error(body.error || 'Could not read public Google Sheet.');
  }
  const matrix = parseCsv(body.csv);
  return extractRowsFromMatrix(matrix);
}

export const APPS_SCRIPT_CODE = `function detectCols_(vals) {
  var hRow = 0, nameC = 0, catC = -1, origC = 1, priceC = 2, stockC = 3, soldC = 4, leftC = 5, profC = 6;
  for (var r = 0; r < Math.min(10, vals.length); r++) {
    var row = vals[r].map(function(v){ return String(v || '').trim().toLowerCase(); });
    var fn = row.findIndex(function(c){ return c.indexOf('product') >= 0 || c === 'item' || c === 'name'; });
    if (fn >= 0) {
      hRow = r; nameC = fn;
      var cat = row.findIndex(function(c){ return c === 'category' || c.indexOf('category') >= 0 || c === 'cat'; });
      var o = row.findIndex(function(c){ return c.indexOf('original') >= 0 || c.indexOf('cost') >= 0; });
      var p = row.findIndex(function(c, i){ return i !== o && (c === 'price' || (c.indexOf('price') >= 0 && c.indexOf('original') < 0)); });
      var s = row.findIndex(function(c){ return c.indexOf('total stock') >= 0 || c === 'stock'; });
      var sl = row.findIndex(function(c){ return c.indexOf('sale') >= 0 || c.indexOf('sold') >= 0; });
      var cur = row.findIndex(function(c){ return c.indexOf('current') >= 0 || c.indexOf('left') >= 0; });
      var pr = row.findIndex(function(c){ return c.indexOf('profit') >= 0; });
      if (cat >= 0) catC = cat;
      if (o >= 0) origC = o; if (p >= 0) priceC = p; if (s >= 0) stockC = s;
      if (sl >= 0) soldC = sl; if (cur >= 0) leftC = cur; if (pr >= 0) profC = pr;
      break;
    }
  }
  var totalSalesRow = -1, totalProfitRow = -1;
  for (var r2 = hRow + 1; r2 < vals.length; r2++) {
    var joined = vals[r2].join(' ').toLowerCase();
    if (joined.indexOf('total sales') >= 0 || joined.indexOf('total sale') >= 0) totalSalesRow = r2;
    if (joined.indexOf('total profit') >= 0) totalProfitRow = r2;
  }
  return { hRow: hRow, nameC: nameC, catC: catC, origC: origC, priceC: priceC, stockC: stockC, soldC: soldC, leftC: leftC, profC: profC, totalSalesRow: totalSalesRow, totalProfitRow: totalProfitRow };
}

function colLet_(idx) {
  var s = '';
  while (idx >= 0) { s = String.fromCharCode((idx % 26) + 65) + s; idx = Math.floor(idx / 26) - 1; }
  return s;
}

function cleanNum_(v) {
  if (typeof v === 'number') return v;
  var s = String(v || '').replace(/[៛$,\\s%]/g, '').trim();
  if (!s) return null;
  var n = Number(s);
  return isNaN(n) ? null : n;
}

function editDist_(a, b) {
  var m = a.length, n = b.length, dp = [];
  for (var j = 0; j <= n; j++) dp[j] = j;
  for (var i = 1; i <= m; i++) {
    var prev = dp[0]; dp[0] = i;
    for (var j2 = 1; j2 <= n; j2++) {
      var tmp = dp[j2];
      dp[j2] = a.charAt(i - 1) === b.charAt(j2 - 1) ? prev : 1 + Math.min(prev, dp[j2], dp[j2 - 1]);
      prev = tmp;
    }
  }
  return dp[n];
}

function normCat_(v) {
  var s = String(v || '').trim().toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return null;
  if (s === 'foods' || s === 'food' || s === 'meal' || s === 'meals') return 'Foods';
  if (s === 'snacks' || s === 'snack') return 'Snacks';
  if (s === 'drinks' || s === 'drink' || s === 'beverage' || s === 'beverages') return 'Drinks';
  if (s === 'others' || s === 'other' || s === 'accessories' || s === 'accessory' || s === 'misc') return 'Others';
  var opts = [
    ['foods', 'Foods'], ['food', 'Foods'],
    ['snacks', 'Snacks'], ['snack', 'Snacks'],
    ['drinks', 'Drinks'], ['drink', 'Drinks'],
    ['others', 'Others'], ['other', 'Others']
  ];
  var best = null, bestD = 99;
  for (var i = 0; i < opts.length; i++) {
    var d = editDist_(s, opts[i][0]);
    if (d < bestD) { bestD = d; best = opts[i][1]; }
  }
  return bestD <= (s.length >= 5 ? 2 : 1) ? best : null;
}

function rowHasFormula_(rowForms) {
  if (!rowForms) return false;
  for (var i = 0; i < rowForms.length; i++) {
    if (String(rowForms[i] || '').trim().indexOf('=') === 0) return true;
  }
  return false;
}

function doGet() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var maxR = Math.min(sheet.getLastRow(), 80);
  var maxC = Math.min(Math.max(sheet.getLastColumn(), 8), 11);
  var vals = maxR > 0 ? sheet.getRange(1, 1, maxR, maxC).getValues() : [];
  var m = detectCols_(vals);
  var rows = [];
  for (var r = m.hRow + 1; r < vals.length; r++) {
    var row = vals[r];
    var joined = row.join(' ').toLowerCase();
    if (joined.indexOf('total sales') >= 0 || joined.indexOf('total sale') >= 0 || joined.indexOf('total profit') >= 0) continue;
    var nm = String(row[m.nameC] || '').trim();
    var rawCat = m.catC >= 0 ? String(row[m.catC] || '').trim() : '';
    var cat = m.catC >= 0 ? (normCat_(rawCat) || rawCat || null) : null;
    var o = cleanNum_(row[m.origC]), p = cleanNum_(row[m.priceC]), s = cleanNum_(row[m.stockC]), sl = cleanNum_(row[m.soldC]);
    if (!nm || (/^\\d+$/.test(nm) && o === null && p === null && s === null && sl === null)) continue;
    rows.push({ name: nm, category: cat, originalPriceKHR: o === null ? null : Math.max(0, Math.round(o)), priceKHR: Math.max(0, Math.round(p || 0)), totalStock: Math.max(0, Math.round(s || 0)), soldQty: Math.max(0, Math.round(sl || 0)), rowIndex: r + 1 });
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, tabName: sheet.getName(), rows: rows })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var payload = JSON.parse(e.postData.contents || '{}');
  var items = payload.products || [];
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var maxR = Math.min(Math.max(sheet.getLastRow(), items.length + 6), 80);
  var maxC = Math.min(Math.max(sheet.getLastColumn(), 8), 11);
  var rng = sheet.getRange(1, 1, maxR, maxC);
  var vals = rng.getValues();
  var forms = rng.getFormulas();
  var m = detectCols_(vals);
  var startR = m.hRow + 1;
  var stopR = Math.min(m.totalSalesRow > 0 ? m.totalSalesRow : 999, m.totalProfitRow > 0 ? m.totalProfitRow : 999);
  var cap = stopR < 999 ? Math.max(0, stopR - startR) : Math.max(items.length, 16);
  var nL = colLet_(m.nameC), oL = colLet_(m.origC), pL = colLet_(m.priceC), stL = colLet_(m.stockC), slL = colLet_(m.soldC);
  for (var i = 0; i < cap; i++) {
    var r1 = startR + i + 1;
    var rowF = forms[startR + i] || [];
    if (i < items.length) {
      var it = items[i];
      sheet.getRange(r1, m.nameC + 1).setValue(it.name);
      if (m.catC >= 0 && it.category) sheet.getRange(r1, m.catC + 1).setValue(it.category);
      sheet.getRange(r1, m.origC + 1).setValue(it.originalPriceKHR);
      sheet.getRange(r1, m.priceC + 1).setValue(it.priceKHR);
      sheet.getRange(r1, m.stockC + 1).setValue(it.totalStock);
      sheet.getRange(r1, m.soldC + 1).setValue(it.soldQty);
      if (!String(rowF[m.leftC] || '').trim()) sheet.getRange(r1, m.leftC + 1).setFormula('=IF(' + nL + r1 + '="","", ' + stL + r1 + '-' + slL + r1 + ')');
      if (!String(rowF[m.profC] || '').trim()) sheet.getRange(r1, m.profC + 1).setFormula('=IF(' + nL + r1 + '="","", ' + slL + r1 + '*(' + pL + r1 + '-' + oL + r1 + '))');
    } else if (vals[startR + i] && String(vals[startR + i][m.nameC] || '').trim() && !/^\\d+$/.test(String(vals[startR + i][m.nameC]).trim())) {
      sheet.getRange(r1, m.nameC + 1).setValue('');
      if (m.catC >= 0) sheet.getRange(r1, m.catC + 1).setValue('');
      sheet.getRange(r1, m.origC + 1).setValue('');
      sheet.getRange(r1, m.priceC + 1).setValue('');
      sheet.getRange(r1, m.stockC + 1).setValue('');
      sheet.getRange(r1, m.soldC + 1).setValue('');
    }
  }
  var firstR1 = startR + 1, lastR1 = startR + cap, prL = colLet_(m.profC);
  if (m.totalSalesRow >= 0 && !rowHasFormula_(forms[m.totalSalesRow])) {
    sheet.getRange(m.totalSalesRow + 1, m.profC + 1).setFormula('=SUMPRODUCT(' + pL + firstR1 + ':' + pL + lastR1 + ',' + slL + firstR1 + ':' + slL + lastR1 + ')');
  }
  if (m.totalProfitRow >= 0 && !rowHasFormula_(forms[m.totalProfitRow])) {
    sheet.getRange(m.totalProfitRow + 1, m.profC + 1).setFormula('=SUM(' + prL + firstR1 + ':' + prL + lastR1 + ')');
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, tabName: sheet.getName(), written: Math.min(items.length, cap) })).setMimeType(ContentService.MimeType.JSON);
}`;

export async function pushToBridge(
  scriptUrl: string,
  products: PosProduct[]
): Promise<{ tabName?: string; written?: number }> {
  const ordered = [...products]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map((p) => {
      const econ = getUnitEconomics(p);
      return {
        name: p.name.trim(),
        category: p.category,
        originalPriceKHR: Math.round(econ.unitCostKHR),
        priceKHR: Math.round(p.priceKHR),
        totalStock: Math.round(p.totalStock),
        soldQty: Math.round(p.soldQty),
      };
    });

  const res = await fetch('/api/sheets/bridge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scriptUrl, action: 'push', products: ordered }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    tabName?: string;
    written?: number;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(body.error || 'Failed to push to Google Sheet bridge.');
  }
  return body;
}

export async function pullFromBridge(
  scriptUrl: string
): Promise<PulledSheetState & { tabName?: string }> {
  const res = await fetch('/api/sheets/bridge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scriptUrl, action: 'pull' }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    rows?: SheetRowProduct[];
    tabName?: string;
    error?: string;
  };
  if (!res.ok || !Array.isArray(body.rows)) {
    throw new Error(body.error || 'Failed to pull from Google Sheet bridge.');
  }
  return {
    rows: body.rows.map((r) => ({
      ...r,
      category: normalizePosCategory((r as { category?: unknown }).category),
    })),
    tabName: body.tabName,
  };
}

/** Creates a brand new spreadsheet with the user's exact clean column layout (no images). */
export async function createGvaSpreadsheet(
  accessToken: string,
  products: PosProduct[]
): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  tabName: string;
}> {
  const created = await sheetsFetch<SpreadsheetMeta>(SHEETS_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: DEFAULT_SHEET_TITLE,
        locale: 'en_US',
        autoRecalc: 'ON_CHANGE',
      },
      sheets: [
        {
          properties: {
            sheetId: 0,
            title: DEFAULT_TAB_NAME,
            index: 0,
            gridProperties: {
              rowCount: Math.max(30, products.length + 12),
              columnCount: 8,
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const spreadsheetUrl =
    created.spreadsheetUrl ||
    `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
  const quoted = quoteSheetName(DEFAULT_TAB_NAME);

  const ordered = [...products].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );
  const rows: (string | number)[][] = [
    ['Product Name', 'Category', 'Original Price', 'Price', 'Total Stock', 'Sale(s)', 'Current Stock', 'Profit (Riel)'],
  ];
  ordered.forEach((p, i) => {
    const r = i + 2;
    const econ = getUnitEconomics(p);
    rows.push([
      p.name.trim(),
      p.category,
      Math.round(econ.unitCostKHR),
      Math.round(p.priceKHR),
      Math.round(p.totalStock),
      Math.round(p.soldQty),
      `=E${r}-F${r}`,
      `=F${r}*(D${r}-C${r})`,
    ]);
  });
  const lastRow = Math.max(2, ordered.length + 1);
  rows.push(['', '', '', '', '', '', '', '']);
  rows.push(['', '', 'Total Sales', '', `=SUMPRODUCT(D2:D${lastRow},F2:F${lastRow})`, '', '', '']);
  rows.push(['', '', 'Total Profit (Riel)', '', `=SUM(H2:H${lastRow})`, '', '', '']);

  await sheetsFetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${quoted}!A1:H${rows.length}`
    )}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range: `${quoted}!A1:H${rows.length}`,
        majorDimension: 'ROWS',
        values: rows,
      }),
    }
  );

  // Set generous column widths on newly created sheets only
  const widths = [220, 130, 130, 120, 120, 105, 135, 140];
  await sheetsFetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: widths.map((pixelSize, colIdx) => ({
          updateDimensionProperties: {
            range: {
              sheetId: 0,
              dimension: 'COLUMNS',
              startIndex: colIdx,
              endIndex: colIdx + 1,
            },
            properties: { pixelSize },
            fields: 'pixelSize',
          },
        })),
      }),
    }
  );

  return { spreadsheetId, spreadsheetUrl, tabName: DEFAULT_TAB_NAME };
}

/** Merges rows pulled from Google Sheets into Firestore products (preserving images!). */
export function diffSheetRowsIntoProducts(
  currentProducts: PosProduct[],
  sheetRows: SheetRowProduct[]
): { changedProducts: PosProduct[]; unchanged: boolean } {
  const ordered = [...currentProducts].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );
  const byName = new Map<string, PosProduct>();
  ordered.forEach((p) => {
    byName.set(p.name.trim().toLowerCase(), p);
  });

  const findProductForRow = (rowName: string, idx: number): PosProduct | undefined => {
    const key = rowName.trim().toLowerCase();
    const exact = byName.get(key);
    if (exact) return exact;
    const singularKey = key.endsWith('s') ? key.slice(0, -1) : `${key}s`;
    const pluralMatch = byName.get(singularKey);
    if (pluralMatch) return pluralMatch;
    const candidate = ordered[idx];
    if (
      candidate &&
      !sheetRows.some((sr, srIdx) => srIdx !== idx && sr.name.trim().toLowerCase() === candidate.name.trim().toLowerCase())
    ) {
      return candidate;
    }
    return undefined;
  };

  const changedProducts: PosProduct[] = [];
  let maxSort = ordered.reduce((m, p) => Math.max(m, p.sortOrder), 0);

  sheetRows.forEach((row, idx) => {
    const matched = findProductForRow(row.name, idx);

    if (matched) {
      const econ = getUnitEconomics(matched);
      const currentOrig = Math.round(econ.unitCostKHR);
      const nextOrig = row.originalPriceKHR !== null ? row.originalPriceKHR : currentOrig;
      const nextCategory = row.category ?? matched.category;

      const nameChanged = row.name !== matched.name.trim();
      const catChanged = nextCategory !== matched.category;
      const origChanged = row.originalPriceKHR !== null && nextOrig !== currentOrig;
      const priceChanged = row.priceKHR !== Math.round(matched.priceKHR);
      const stockChanged = row.totalStock !== Math.round(matched.totalStock);
      const soldChanged = row.soldQty !== Math.round(matched.soldQty);

      if (nameChanged || catChanged || origChanged || priceChanged || stockChanged || soldChanged) {
        const keepPlus = matched.priceLabel.includes('+');
        const effectivePrice = priceChanged ? row.priceKHR : matched.priceKHR;
        const effectiveCost = origChanged ? nextOrig : matched.costKHR;
        const nextPct =
          origChanged || priceChanged
            ? effectivePrice > 0
              ? Math.max(
                  0,
                  Math.min(
                    100,
                    Math.round(
                      ((effectivePrice - (effectiveCost ?? currentOrig)) / effectivePrice) *
                        1000
                    ) / 10
                  )
                )
              : 0
            : matched.profitPct;

        changedProducts.push({
          ...matched,
          name: row.name,
          category: nextCategory,
          costKHR: effectiveCost,
          fixedProfitKHR: origChanged ? null : matched.fixedProfitKHR,
          profitPct: nextPct,
          priceKHR: effectivePrice,
          priceLabel: priceChanged
            ? `${effectivePrice.toLocaleString()}៛${keepPlus ? '+' : ''}`
            : matched.priceLabel,
          totalStock: row.totalStock,
          soldQty: row.soldQty,
        });
      }
    } else {
      maxSort += 1;
      const costKHR = row.originalPriceKHR;
      const profitPct =
        costKHR !== null && row.priceKHR > 0
          ? Math.max(
              0,
              Math.min(
                100,
                Math.round(((row.priceKHR - costKHR) / row.priceKHR) * 1000) / 10
              )
            )
          : 40;
      changedProducts.push({
        id: `sheet-${Date.now()}-${idx}`,
        name: row.name,
        khmerName: '',
        category: row.category ?? 'Foods',
        priceKHR: row.priceKHR,
        priceLabel: `${row.priceKHR.toLocaleString()}៛`,
        costKHR,
        fixedProfitKHR: null,
        profitPct,
        imageUrl: '',
        totalStock: row.totalStock,
        soldQty: row.soldQty,
        unitLabel: 'pc',
        note: '',
        sortOrder: maxSort,
      });
    }
  });

  return {
    changedProducts,
    unchanged: changedProducts.length === 0,
  };
}
