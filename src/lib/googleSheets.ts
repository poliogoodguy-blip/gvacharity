import { getUnitEconomics, normalizePosCategory } from '../data/initialCatalog';
import { PosCategory, PosProduct } from '../types/pos';

export const DEFAULT_SHEET_TITLE = 'GVA Charity Stall';
export const DEFAULT_TAB_NAME = 'All';
export const PER_PRODUCT_TAB_NAME = 'Per Product';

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
  totalStock: number | null;
  soldQty: number;
  rowIndex: number;
}

export interface PulledSheetState {
  rows: SheetRowProduct[];
  perProductRows?: SheetRowProduct[];
  perProductEmpty?: boolean;
  accumulatedRevenueKHR?: number | null;
  scriptVersion?: number;
}

export function parseSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/?d\/?([a-zA-Z0-9-_]{15,})/);
  if (match && match[1]) return match[1];
  return trimmed.replace(/[^a-zA-Z0-9-_]/g, '');
}

export function computeCatalogSyncHash(
  products: PosProduct[],
  exchangeRate: number,
  extraExpensesKHR: number,
  tipKHR = 0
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
    t: Math.round(tipKHR),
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

export interface SheetTabMeta {
  sheetId: number;
  tabName: string;
  merges: NonNullable<NonNullable<SpreadsheetMeta['sheets']>[number]['merges']>;
}

function normTabTitle(title?: string): string {
  return String(title ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Resolves BOTH the "All" tab and the "Per Product" tab without modifying any styling.
 */
export async function resolveExistingTabs(
  spreadsheetId: string,
  accessToken: string,
  preferredTabName?: string
): Promise<{
  spreadsheetUrl: string;
  allTab: SheetTabMeta;
  perProductTab: SheetTabMeta | null;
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

  const perProductSheet =
    sheets.find((s) => normTabTitle(s.properties?.title) === 'perproduct') ?? null;

  let allSheet =
    sheets.find((s) => normTabTitle(s.properties?.title) === 'all') ?? undefined;

  if (!allSheet && preferredTabName && preferredTabName.trim()) {
    const prefNorm = normTabTitle(preferredTabName);
    if (prefNorm !== 'perproduct') {
      allSheet = sheets.find((s) => normTabTitle(s.properties?.title) === prefNorm);
    }
  }

  if (!allSheet) {
    allSheet =
      sheets.find((s) => normTabTitle(s.properties?.title) !== 'perproduct') ??
      sheets[0];
  }

  const toMeta = (s: NonNullable<SpreadsheetMeta['sheets']>[number]): SheetTabMeta => ({
    sheetId: s.properties?.sheetId ?? 0,
    tabName: s.properties?.title || 'Sheet1',
    merges: s.merges ?? [],
  });

  return {
    spreadsheetUrl:
      meta.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    allTab: toMeta(allSheet),
    perProductTab: perProductSheet ? toMeta(perProductSheet) : null,
  };
}

/**
 * Resolves primary tab WITHOUT modifying any styling or creating extra tabs.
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
  const { spreadsheetUrl, allTab } = await resolveExistingTabs(
    spreadsheetId,
    accessToken,
    preferredTabName
  );
  return {
    sheetId: allTab.sheetId,
    tabName: allTab.tabName,
    spreadsheetUrl,
    merges: allTab.merges,
  };
}

interface DetectedLayout {
  headerRowIdx: number; // 0-indexed
  nameCol: number;
  catCol: number | null;
  origCol: number;
  priceCol: number;
  stockCol: number | null;
  soldCol: number;
  leftCol: number | null;
  profitCol: number | null;
  revCol: number | null;
  totalOrdersRowIdx: number | null; // 0-indexed
  accumProfitRowIdx: number | null; // 0-indexed
  accumRevRowIdx: number | null; // 0-indexed
  tipsRowIdx: number | null; // 0-indexed
  totalOrdersLabelCol: number;
  accumProfitLabelCol: number;
  accumRevLabelCol: number;
  tipsLabelCol: number;
}

function detectTableLayout(values: unknown[][]): DetectedLayout {
  let headerRowIdx = 0;
  let nameCol = 1;
  let catCol: number | null = 0;
  let origCol = 2;
  let priceCol = 3;
  let stockCol: number | null = 4;
  let soldCol = 5;
  let leftCol: number | null = 6;
  let profitCol: number | null = 7;
  let revCol: number | null = null;

  for (let r = 0; r < Math.min(10, values.length); r++) {
    const row = (values[r] ?? []).map((c) => String(c ?? '').trim().toLowerCase());
    const foundName = row.findIndex(
      (c) => c.includes('product') || c === 'item' || c === 'name'
    );
    const hasPriceOrStock = row.some(
      (c) => c.includes('price') || c.includes('stock') || c.includes('order')
    );
    if (foundName >= 0 && hasPriceOrStock) {
      headerRowIdx = r;
      nameCol = foundName;
      const cat = row.findIndex(
        (c) => c === 'category' || c.includes('category') || c === 'cat'
      );
      const o = row.findIndex(
        (c) => c.includes('original') || c.includes('cost') || c === 'orig'
      );
      const p = row.findIndex(
        (c, i) =>
          i !== o &&
          (c === 'price' ||
            c.includes('selling') ||
            c.includes('sell') ||
            (c.includes('price') && !c.includes('original')))
      );
      const s = row.findIndex(
        (c) => c.includes('total stock') || c === 'stock'
      );
      const sl = row.findIndex(
        (c) =>
          c.includes('total order') ||
          c.includes('order') ||
          c.includes('sale') ||
          c.includes('sold')
      );
      const cur = row.findIndex(
        (c) => c.includes('current') || c.includes('left') || c.includes('remain')
      );
      const pr = row.findIndex((c) => c.includes('profit'));
      const rv = row.findIndex((c) => c.includes('revenue'));

      catCol = cat >= 0 ? cat : null;
      origCol = o >= 0 ? o : nameCol + 1;
      priceCol = p >= 0 ? p : origCol + 1;
      stockCol = s >= 0 ? s : null;
      soldCol = sl >= 0 ? sl : stockCol !== null ? stockCol + 1 : priceCol + 1;
      leftCol = cur >= 0 ? cur : null;
      profitCol = pr >= 0 ? pr : null;
      revCol = rv >= 0 ? rv : null;
      break;
    }
  }

  let totalOrdersRowIdx: number | null = null;
  let accumProfitRowIdx: number | null = null;
  let accumRevRowIdx: number | null = null;
  let tipsRowIdx: number | null = null;
  let totalOrdersLabelCol = soldCol;
  let accumProfitLabelCol = soldCol;
  let accumRevLabelCol = soldCol;
  let tipsLabelCol = soldCol;

  for (let r = headerRowIdx + 1; r < values.length; r++) {
    const row = values[r] ?? [];
    for (let c = 0; c < row.length; c++) {
      const txt = String(row[c] ?? '').trim().toLowerCase();
      if (!txt) continue;
      if (
        txt.startsWith('total order') ||
        txt === 'total orders' ||
        txt === 'total order(s)' ||
        txt.startsWith('total sale')
      ) {
        totalOrdersRowIdx = r;
        totalOrdersLabelCol = c;
      } else if (
        txt.startsWith('accumulated profit') ||
        txt.startsWith('total profit')
      ) {
        accumProfitRowIdx = r;
        accumProfitLabelCol = c;
      } else if (
        txt.startsWith('accumulated revenue') ||
        txt.startsWith('total revenue')
      ) {
        accumRevRowIdx = r;
        accumRevLabelCol = c;
      } else if (txt === 'tip' || txt === 'tips' || txt.startsWith('tip')) {
        tipsRowIdx = r;
        tipsLabelCol = c;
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
    revCol,
    totalOrdersRowIdx,
    accumProfitRowIdx,
    accumRevRowIdx,
    tipsRowIdx,
    totalOrdersLabelCol,
    accumProfitLabelCol,
    accumRevLabelCol,
    tipsLabelCol,
  };
}

function isSummaryRowText(rowJoinedLower: string, nameLower: string): boolean {
  return (
    rowJoinedLower.includes('total order') ||
    rowJoinedLower.includes('total sales') ||
    rowJoinedLower.includes('total sale') ||
    rowJoinedLower.includes('total profit') ||
    rowJoinedLower.includes('accumulated profit') ||
    rowJoinedLower.includes('accumulated revenue') ||
    rowJoinedLower.includes('total revenue') ||
    nameLower === 'totals' ||
    nameLower === 'tip' ||
    nameLower === 'tips' ||
    /\btips?\b/.test(rowJoinedLower.trim())
  );
}

/**
 * VALUES-ONLY push to BOTH "Per Product" (if present) and "All" in the user's spreadsheet!
 * Strictly preserves ALL fonts, colors, sizes, borders, column widths, row heights & layout.
 * Never uploads any image. Imports Tips from website into "Tips" row on All tab.
 */
export async function syncValuesOnlyToSheet(params: {
  accessToken: string;
  spreadsheetId: string;
  tabName?: string;
  products: PosProduct[];
  tipKHR?: number;
}): Promise<{ tabName: string; spreadsheetUrl: string }> {
  const { accessToken, spreadsheetId, products, tipKHR = 0 } = params;
  const { spreadsheetUrl, allTab, perProductTab } = await resolveExistingTabs(
    spreadsheetId,
    accessToken,
    params.tabName
  );

  const ordered = [...products].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );

  const dataBatch: Array<{ range: string; values: (string | number)[][] }> = [];

  let ppRevColLetter = 'F';
  let ppFirstDataRowNum = 2;
  let ppMaxRowNum = Math.max(ordered.length + 1, 50);

  // 1) Sync "Per Product" tab if present
  if (perProductTab) {
    const ppQuoted = quoteSheetName(perProductTab.tabName);
    const ppRes = await sheetsFetch<{ values?: unknown[][] }>(
      `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${ppQuoted}!A1:K100`
      )}?valueRenderOption=FORMULA`,
      accessToken
    );
    const ppVals = ppRes.values ?? [];
    const ppLayout = detectTableLayout(ppVals);
    const ppFirstIdx = ppLayout.headerRowIdx + 1;
    ppFirstDataRowNum = ppFirstIdx + 1;

    const ppSummaryIdx = Math.min(
      ppLayout.totalOrdersRowIdx ?? 999,
      ppLayout.accumProfitRowIdx ?? 999,
      ppLayout.accumRevRowIdx ?? 999,
      ppLayout.tipsRowIdx ?? 999
    );
    const ppAvailableSlots =
      ppSummaryIdx < 999
        ? Math.max(0, ppSummaryIdx - ppFirstIdx)
        : Math.max(ordered.length, 30);
    const ppItems = ordered.slice(0, ppAvailableSlots);
    ppMaxRowNum = Math.max(ppFirstIdx + ppItems.length, 50);

    const nCol = colLetter(ppLayout.nameCol);
    const cCol = ppLayout.catCol !== null ? colLetter(ppLayout.catCol) : null;
    const oCol = colLetter(ppLayout.origCol);
    const pCol = colLetter(ppLayout.priceCol);
    const slCol = colLetter(ppLayout.soldCol);
    const rvIdx = ppLayout.revCol ?? ppLayout.soldCol + 1;
    const rvCol = colLetter(rvIdx);
    ppRevColLetter = rvCol;

    const existingNonEmptyRows = Math.max(ppVals.length - ppFirstIdx, 0);
    const ppClearBoundary = Math.min(
      ppAvailableSlots,
      Math.max(ppItems.length, existingNonEmptyRows, 22)
    );

    for (let i = 0; i < ppClearBoundary; i++) {
      const rIdx = ppFirstIdx + i;
      const rNum = rIdx + 1;
      const existingRow = ppVals[rIdx] ?? [];
      const p = ppItems[i];

      if (p) {
        const econ = getUnitEconomics(p);
        if (cCol) {
          dataBatch.push({ range: `${ppQuoted}!${cCol}${rNum}`, values: [[p.category]] });
        }
        dataBatch.push(
          { range: `${ppQuoted}!${nCol}${rNum}`, values: [[p.name.trim()]] },
          { range: `${ppQuoted}!${oCol}${rNum}`, values: [[Math.round(econ.unitCostKHR)]] },
          { range: `${ppQuoted}!${pCol}${rNum}`, values: [[Math.round(p.priceKHR)]] },
          { range: `${ppQuoted}!${slCol}${rNum}`, values: [[Math.round(p.soldQty)]] }
        );

        const existingRev = String(existingRow[rvIdx] ?? '').trim();
        if (!existingRev.startsWith('=')) {
          dataBatch.push({
            range: `${ppQuoted}!${rvCol}${rNum}`,
            values: [[`=IF(${nCol}${rNum}="","",${pCol}${rNum}*${slCol}${rNum})`]],
          });
        }
      } else {
        const existingName = String(existingRow[ppLayout.nameCol] ?? '').trim();
        if (existingName && !/^\d+$/.test(existingName)) {
          if (cCol) {
            dataBatch.push({ range: `${ppQuoted}!${cCol}${rNum}`, values: [['']] });
          }
          dataBatch.push(
            { range: `${ppQuoted}!${nCol}${rNum}`, values: [['']] },
            { range: `${ppQuoted}!${oCol}${rNum}`, values: [['']] },
            { range: `${ppQuoted}!${pCol}${rNum}`, values: [['']] },
            { range: `${ppQuoted}!${slCol}${rNum}`, values: [['']] }
          );
        }
      }
    }
  }

  // 2) Sync "All" tab
  const allQuoted = quoteSheetName(allTab.tabName);
  const existingRes = await sheetsFetch<{ values?: unknown[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${allQuoted}!A1:K100`
    )}?valueRenderOption=FORMULA`,
    accessToken
  );

  const values = existingRes.values ?? [];
  const layout = detectTableLayout(values);
  const firstDataRowIdx = layout.headerRowIdx + 1;
  const firstDataRowNum = firstDataRowIdx + 1;

  const firstSummaryRowIdx = Math.min(
    layout.totalOrdersRowIdx ?? 999,
    layout.accumProfitRowIdx ?? 999,
    layout.accumRevRowIdx ?? 999,
    layout.tipsRowIdx ?? 999
  );
  const maxExistingDataRowIdx =
    firstSummaryRowIdx < 999
      ? Math.max(firstDataRowIdx, firstSummaryRowIdx - 1)
      : Math.max(firstDataRowIdx + products.length - 1, firstDataRowIdx + 20);

  const availableSlots =
    firstSummaryRowIdx < 999
      ? Math.max(0, firstSummaryRowIdx - firstDataRowIdx)
      : Math.max(ordered.length, 22);
  const itemsToWrite = ordered.slice(0, availableSlots);
  const lastRowNum = firstDataRowIdx + Math.max(itemsToWrite.length, availableSlots);

  const nCol = colLetter(layout.nameCol);
  const cCol = layout.catCol !== null ? colLetter(layout.catCol) : null;
  const oCol = colLetter(layout.origCol);
  const pCol = colLetter(layout.priceCol);
  const stIdx = layout.stockCol ?? layout.priceCol + 1;
  const stCol = colLetter(stIdx);
  const slCol = colLetter(layout.soldCol);
  const lIdx = layout.leftCol ?? layout.soldCol + 1;
  const lCol = colLetter(lIdx);
  const prIdx = layout.profitCol ?? lIdx + 1;
  const prCol = colLetter(prIdx);

  const rowCountToUpdate = Math.max(itemsToWrite.length, Math.min(availableSlots, 25));
  for (let i = 0; i < rowCountToUpdate; i++) {
    const rIdx = firstDataRowIdx + i;
    const rNum = rIdx + 1;
    const existingRow = values[rIdx] ?? [];
    const p = itemsToWrite[i];

    if (p) {
      const econ = getUnitEconomics(p);
      if (cCol) {
        dataBatch.push({ range: `${allQuoted}!${cCol}${rNum}`, values: [[p.category]] });
      }
      dataBatch.push(
        { range: `${allQuoted}!${nCol}${rNum}`, values: [[p.name.trim()]] },
        { range: `${allQuoted}!${oCol}${rNum}`, values: [[Math.round(econ.unitCostKHR)]] },
        { range: `${allQuoted}!${pCol}${rNum}`, values: [[Math.round(p.priceKHR)]] },
        { range: `${allQuoted}!${stCol}${rNum}`, values: [[Math.round(p.totalStock)]] },
        { range: `${allQuoted}!${slCol}${rNum}`, values: [[Math.round(p.soldQty)]] }
      );

      const existingLeft = String(existingRow[lIdx] ?? '').trim();
      if (!existingLeft.startsWith('=')) {
        dataBatch.push({
          range: `${allQuoted}!${lCol}${rNum}`,
          values: [[`=IF(${nCol}${rNum}="","",${stCol}${rNum}-${slCol}${rNum})`]],
        });
      }

      const existingProfit = String(existingRow[prIdx] ?? '').trim();
      if (!existingProfit.startsWith('=')) {
        dataBatch.push({
          range: `${allQuoted}!${prCol}${rNum}`,
          values: [[`=IF(${nCol}${rNum}="","",(${pCol}${rNum}-${oCol}${rNum})*${slCol}${rNum})`]],
        });
      }
    } else if (rIdx <= maxExistingDataRowIdx) {
      const existingName = String(existingRow[layout.nameCol] ?? '').trim();
      if (existingName && !/^\d+$/.test(existingName)) {
        if (cCol) {
          dataBatch.push({ range: `${allQuoted}!${cCol}${rNum}`, values: [['']] });
        }
        dataBatch.push(
          { range: `${allQuoted}!${nCol}${rNum}`, values: [['']] },
          { range: `${allQuoted}!${oCol}${rNum}`, values: [['']] },
          { range: `${allQuoted}!${pCol}${rNum}`, values: [['']] },
          { range: `${allQuoted}!${stCol}${rNum}`, values: [['']] },
          { range: `${allQuoted}!${slCol}${rNum}`, values: [['']] }
        );
      }
    }
  }

  // Detect summary value column used by sibling summary rows AFTER their label column (e.g. Col H in All tab)
  let sharedSummaryValCol: number | null = null;
  const summaryRowsWithLabel: Array<[number | null, number]> = [
    [layout.totalOrdersRowIdx, layout.totalOrdersLabelCol],
    [layout.accumProfitRowIdx, layout.accumProfitLabelCol],
    [layout.accumRevRowIdx, layout.accumRevLabelCol],
    [layout.tipsRowIdx, layout.tipsLabelCol],
  ];
  for (const [sIdx, lColIdx] of summaryRowsWithLabel) {
    if (sIdx === null) continue;
    const row = values[sIdx] ?? [];
    for (let c = lColIdx + 1; c < row.length; c++) {
      const txt = String(row[c] ?? '').trim();
      if (!txt) continue;
      if (txt.startsWith('=') || /^[-៛$\d,.\s]+$/.test(txt)) {
        sharedSummaryValCol = c;
        break;
      }
    }
    if (sharedSummaryValCol !== null) break;
  }

  const findSummaryTargetCol = (rowIdx: number, labelCol: number): number => {
    if (sharedSummaryValCol !== null && sharedSummaryValCol > labelCol) {
      return sharedSummaryValCol;
    }
    const merge = allTab.merges.find(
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
    if (merge && typeof merge.startColumnIndex === 'number' && merge.startColumnIndex > labelCol) {
      return merge.startColumnIndex;
    }
    if (prIdx > labelCol) return prIdx;
    if (stIdx > labelCol) return stIdx;
    return labelCol + 1;
  };

  if (layout.totalOrdersRowIdx !== null) {
    const rIdx = layout.totalOrdersRowIdx;
    const rNum = rIdx + 1;
    const rowCells = values[rIdx] ?? [];
    const existingFormula = String(
      rowCells.find(
        (cell, idx) =>
          idx > layout.totalOrdersLabelCol && String(cell ?? '').trim().startsWith('=')
      ) ?? ''
    ).trim();
    const needsFix =
      !existingFormula || existingFormula.toUpperCase().includes('SUMPRODUCT');
    if (needsFix) {
      const tCol = findSummaryTargetCol(rIdx, layout.totalOrdersLabelCol);
      dataBatch.push({
        range: `${allQuoted}!${colLetter(tCol)}${rNum}`,
        values: [[`=SUM(${slCol}${firstDataRowNum}:${slCol}${lastRowNum})`]],
      });
    }
  }

  if (layout.accumProfitRowIdx !== null) {
    const rIdx = layout.accumProfitRowIdx;
    const rNum = rIdx + 1;
    const rowCells = values[rIdx] ?? [];
    const rowAlreadyHasFormula = rowCells.some(
      (cell, idx) =>
        idx > layout.accumProfitLabelCol && String(cell ?? '').trim().startsWith('=')
    );
    if (!rowAlreadyHasFormula) {
      const tCol = findSummaryTargetCol(rIdx, layout.accumProfitLabelCol);
      dataBatch.push({
        range: `${allQuoted}!${colLetter(tCol)}${rNum}`,
        values: [[`=SUM(${prCol}${firstDataRowNum}:${prCol}${lastRowNum})`]],
      });
    }
  }

  if (layout.accumRevRowIdx !== null) {
    const rIdx = layout.accumRevRowIdx;
    const rNum = rIdx + 1;
    const rowCells = values[rIdx] ?? [];
    const existingRevFormula = String(
      rowCells.find(
        (cell, idx) =>
          idx > layout.accumRevLabelCol && String(cell ?? '').trim().startsWith('=')
      ) ?? ''
    ).trim();
    const tCol = findSummaryTargetCol(rIdx, layout.accumRevLabelCol);
    if (!existingRevFormula) {
      const formula = perProductTab
        ? `=SUM(${quoteSheetName(perProductTab.tabName)}!${ppRevColLetter}${ppFirstDataRowNum}:${ppRevColLetter}${ppMaxRowNum})`
        : `=SUMPRODUCT(${pCol}${firstDataRowNum}:${pCol}${lastRowNum},${slCol}${firstDataRowNum}:${slCol}${lastRowNum})`;
      dataBatch.push({
        range: `${allQuoted}!${colLetter(tCol)}${rNum}`,
        values: [[formula]],
      });
    }
  }

  if (layout.tipsRowIdx !== null) {
    const rIdx = layout.tipsRowIdx;
    const rNum = rIdx + 1;
    const tCol = findSummaryTargetCol(rIdx, layout.tipsLabelCol);
    dataBatch.push({
      range: `${allQuoted}!${colLetter(tCol)}${rNum}`,
      values: [[Math.max(0, Math.round(tipKHR))]],
    });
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

  return { tabName: allTab.tabName, spreadsheetUrl };
}

function extractRowsFromMatrix(values: unknown[][]): PulledSheetState {
  const layout = detectTableLayout(values);
  const rows: SheetRowProduct[] = [];
  let accumulatedRevenueKHR: number | null = null;

  for (let r = layout.headerRowIdx + 1; r < values.length; r++) {
    const row = values[r] ?? [];
    const nameRaw = String(row[layout.nameCol] ?? '').trim();
    const rowJoinedLower = row
      .map((c) => String(c ?? '').trim().toLowerCase())
      .join(' ');

    if (
      layout.accumRevRowIdx === r ||
      rowJoinedLower.includes('accumulated revenue') ||
      rowJoinedLower.includes('total revenue')
    ) {
      const valIdx = row.findIndex(
        (c, idx) => idx > layout.accumRevLabelCol && parseCleanNumber(c) !== null
      );
      if (valIdx >= 0) {
        accumulatedRevenueKHR = parseCleanNumber(row[valIdx]);
      }
      continue;
    }

    if (
      layout.tipsRowIdx === r ||
      isSummaryRowText(rowJoinedLower, nameRaw.toLowerCase())
    ) {
      continue;
    }

    const categoryVal =
      layout.catCol !== null ? normalizePosCategory(row[layout.catCol]) : null;
    const origNum = parseCleanNumber(row[layout.origCol]);
    const priceNum = parseCleanNumber(row[layout.priceCol]);
    const stockNum =
      layout.stockCol !== null ? parseCleanNumber(row[layout.stockCol]) : null;
    const soldNum = parseCleanNumber(row[layout.soldCol]);

    const hasAnyNumbers =
      origNum !== null || priceNum !== null || stockNum !== null || soldNum !== null;

    if (!nameRaw || (/^\d+$/.test(nameRaw) && !hasAnyNumbers)) {
      continue;
    }

    rows.push({
      name: nameRaw.slice(0, 80),
      category: categoryVal,
      originalPriceKHR: origNum !== null ? Math.max(0, Math.round(origNum)) : null,
      priceKHR: Math.max(0, Math.round(priceNum ?? 0)),
      totalStock: stockNum !== null ? Math.max(0, Math.round(stockNum)) : null,
      soldQty: Math.max(0, Math.round(soldNum ?? 0)),
      rowIndex: r + 1,
    });
  }

  return { rows, accumulatedRevenueKHR };
}

/** Pulls editable values from BOTH "All" and "Per Product" tabs (authenticated OAuth). */
export async function pullCatalogFromSheet(params: {
  accessToken: string;
  spreadsheetId: string;
  tabName?: string;
}): Promise<PulledSheetState & { tabName: string }> {
  const { accessToken, spreadsheetId } = params;
  const { allTab, perProductTab } = await resolveExistingTabs(
    spreadsheetId,
    accessToken,
    params.tabName
  );
  const allQuoted = quoteSheetName(allTab.tabName);
  const allRes = await sheetsFetch<{ values?: unknown[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${allQuoted}!A1:K100`
    )}?valueRenderOption=UNFORMATTED_VALUE`,
    accessToken
  );
  const allExtracted = extractRowsFromMatrix(allRes.values ?? []);

  let perProductRows: SheetRowProduct[] | undefined;
  let perProductEmpty = false;
  if (perProductTab) {
    const ppQuoted = quoteSheetName(perProductTab.tabName);
    const ppRes = await sheetsFetch<{ values?: unknown[][] }>(
      `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${ppQuoted}!A1:K100`
      )}?valueRenderOption=UNFORMATTED_VALUE`,
      accessToken
    );
    const ppExtracted = extractRowsFromMatrix(ppRes.values ?? []);
    perProductRows = ppExtracted.rows;
    perProductEmpty = ppExtracted.rows.length === 0;
  }

  return {
    rows: allExtracted.rows,
    perProductRows,
    perProductEmpty,
    accumulatedRevenueKHR: allExtracted.accumulatedRevenueKHR,
    tabName: allTab.tabName,
  };
}

/** Read-only fallback pull from a public ("Anyone with the link can view") Google Sheet. */
export async function pullCatalogFromPublicSheet(
  spreadsheetId: string
): Promise<PulledSheetState> {
  const res = await fetch(
    `/api/sheets/public-pull?spreadsheetId=${encodeURIComponent(spreadsheetId)}`
  );
  const body = (await res.json().catch(() => ({}))) as {
    csv?: string;
    allCsv?: string;
    perProductCsv?: string;
    error?: string;
  };
  const allCsv = body.allCsv || body.csv;
  if (!res.ok || !allCsv) {
    throw new Error(body.error || 'Could not read public Google Sheet.');
  }
  const allExtracted = extractRowsFromMatrix(parseCsv(allCsv));
  let perProductRows: SheetRowProduct[] | undefined;
  let perProductEmpty = false;
  if (body.perProductCsv) {
    const ppExtracted = extractRowsFromMatrix(parseCsv(body.perProductCsv));
    perProductRows = ppExtracted.rows;
    perProductEmpty = ppExtracted.rows.length === 0;
  }
  return {
    rows: allExtracted.rows,
    perProductRows,
    perProductEmpty,
    accumulatedRevenueKHR: allExtracted.accumulatedRevenueKHR,
  };
}

export const APPS_SCRIPT_CODE = `function normTitle_(t) {
  return String(t || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findTabs_(ss) {
  var sheets = ss.getSheets();
  var allSheet = null, perProductSheet = null;
  for (var i = 0; i < sheets.length; i++) {
    var nt = normTitle_(sheets[i].getName());
    if (nt === 'perproduct') perProductSheet = sheets[i];
    else if (nt === 'all') allSheet = sheets[i];
  }
  if (!allSheet) {
    for (var j = 0; j < sheets.length; j++) {
      if (normTitle_(sheets[j].getName()) !== 'perproduct') { allSheet = sheets[j]; break; }
    }
  }
  if (!allSheet) allSheet = sheets[0];
  return { allSheet: allSheet, perProductSheet: perProductSheet };
}

function detectCols_(vals) {
  var hRow = 0, nameC = 1, catC = 0, origC = 2, priceC = 3, stockC = -1, soldC = 4, leftC = -1, profC = -1, revC = -1;
  for (var r = 0; r < Math.min(10, vals.length); r++) {
    var row = vals[r].map(function(v){ return String(v === null || v === undefined ? '' : v).trim().toLowerCase(); });
    var fn = row.findIndex(function(c){ return c.indexOf('product') >= 0 || c === 'item' || c === 'name'; });
    var hasCol = row.some(function(c){ return c.indexOf('price') >= 0 || c.indexOf('stock') >= 0 || c.indexOf('order') >= 0; });
    if (fn >= 0 && hasCol) {
      hRow = r; nameC = fn;
      var cat = row.findIndex(function(c){ return c === 'category' || c.indexOf('category') >= 0 || c === 'cat'; });
      var o = row.findIndex(function(c){ return c.indexOf('original') >= 0 || c.indexOf('cost') >= 0 || c === 'orig'; });
      var p = row.findIndex(function(c, i){ return i !== o && (c === 'price' || c.indexOf('selling') >= 0 || c.indexOf('sell') >= 0 || (c.indexOf('price') >= 0 && c.indexOf('original') < 0)); });
      var s = row.findIndex(function(c){ return c.indexOf('total stock') >= 0 || c === 'stock'; });
      var sl = row.findIndex(function(c){ return c.indexOf('total order') >= 0 || c.indexOf('order') >= 0 || c.indexOf('sale') >= 0 || c.indexOf('sold') >= 0; });
      var cur = row.findIndex(function(c){ return c.indexOf('current') >= 0 || c.indexOf('left') >= 0 || c.indexOf('remain') >= 0; });
      var pr = row.findIndex(function(c){ return c.indexOf('profit') >= 0; });
      var rv = row.findIndex(function(c){ return c.indexOf('revenue') >= 0; });
      catC = cat >= 0 ? cat : -1;
      origC = o >= 0 ? o : nameC + 1;
      priceC = p >= 0 ? p : origC + 1;
      stockC = s >= 0 ? s : -1;
      soldC = sl >= 0 ? sl : (stockC >= 0 ? stockC + 1 : priceC + 1);
      leftC = cur >= 0 ? cur : -1;
      profC = pr >= 0 ? pr : -1;
      revC = rv >= 0 ? rv : -1;
      break;
    }
  }
  var totalOrdersRow = -1, accumProfitRow = -1, accumRevRow = -1, tipsRow = -1;
  var totalOrdersLC = soldC, accumProfitLC = soldC, accumRevLC = soldC, tipsLC = soldC;
  for (var r2 = hRow + 1; r2 < vals.length; r2++) {
    for (var c2 = 0; c2 < vals[r2].length; c2++) {
      var t = String(vals[r2][c2] === null || vals[r2][c2] === undefined ? '' : vals[r2][c2]).trim().toLowerCase();
      if (!t) continue;
      if (t.indexOf('total order') === 0 || t.indexOf('total sale') === 0) { totalOrdersRow = r2; totalOrdersLC = c2; }
      else if (t.indexOf('accumulated profit') === 0 || t.indexOf('total profit') === 0) { accumProfitRow = r2; accumProfitLC = c2; }
      else if (t.indexOf('accumulated revenue') === 0 || t.indexOf('total revenue') === 0) { accumRevRow = r2; accumRevLC = c2; }
      else if (t === 'tip' || t === 'tips' || t.indexOf('tip') === 0) { tipsRow = r2; tipsLC = c2; }
    }
  }
  return { hRow: hRow, nameC: nameC, catC: catC, origC: origC, priceC: priceC, stockC: stockC, soldC: soldC, leftC: leftC, profC: profC, revC: revC, totalOrdersRow: totalOrdersRow, accumProfitRow: accumProfitRow, accumRevRow: accumRevRow, tipsRow: tipsRow, totalOrdersLC: totalOrdersLC, accumProfitLC: accumProfitLC, accumRevLC: accumRevLC, tipsLC: tipsLC };
}

function colLet_(idx) {
  var s = '';
  while (idx >= 0) { s = String.fromCharCode((idx % 26) + 65) + s; idx = Math.floor(idx / 26) - 1; }
  return s;
}

function cleanNum_(v) {
  if (typeof v === 'number') return v;
  var s = String(v === null || v === undefined ? '' : v).replace(/[៛$,\\s%]/g, '').trim();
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

function findFormulaAfter_(rowForms, minCol) {
  if (!rowForms) return '';
  for (var i = minCol + 1; i < rowForms.length; i++) {
    var f = String(rowForms[i] || '').trim();
    if (f.indexOf('=') === 0) return f;
  }
  return '';
}

function isSummaryText_(txt) {
  var t = String(txt || '').trim().toLowerCase();
  return !t ? false : (t.indexOf('total order') >= 0 || t.indexOf('total sale') >= 0 || t.indexOf('total profit') >= 0 || t.indexOf('accumulated profit') >= 0 || t.indexOf('accumulated revenue') >= 0 || t.indexOf('total revenue') >= 0 || t === 'tip' || t === 'tips' || t === 'totals');
}

function extractSheetRows_(sheet) {
  if (!sheet) return { rows: [], accumRev: null };
  var maxR = Math.min(Math.max(sheet.getLastRow(), 1), 100);
  var maxC = Math.min(Math.max(sheet.getLastColumn(), 8), 11);
  var vals = maxR > 0 ? sheet.getRange(1, 1, maxR, maxC).getValues() : [];
  var m = detectCols_(vals);
  var rows = [];
  var accumRev = null;
  for (var r = m.hRow + 1; r < vals.length; r++) {
    var row = vals[r];
    var joined = row.join(' ').toLowerCase();
    if (m.accumRevRow === r || joined.indexOf('accumulated revenue') >= 0 || joined.indexOf('total revenue') >= 0) {
      for (var rc = m.accumRevLC + 1; rc < row.length; rc++) {
        var rv = cleanNum_(row[rc]);
        if (rv !== null) { accumRev = rv; break; }
      }
      continue;
    }
    if (m.tipsRow === r || joined.indexOf('total order') >= 0 || joined.indexOf('total sale') >= 0 || joined.indexOf('total profit') >= 0 || joined.indexOf('accumulated profit') >= 0) continue;
    var nm = String(row[m.nameC] === null || row[m.nameC] === undefined ? '' : row[m.nameC]).trim();
    var nmLow = nm.toLowerCase();
    if (nmLow === 'tip' || nmLow === 'tips' || nmLow === 'totals') continue;
    var rawCat = m.catC >= 0 ? String(row[m.catC] || '').trim() : '';
    var cat = m.catC >= 0 ? (normCat_(rawCat) || rawCat || null) : null;
    var o = cleanNum_(row[m.origC]), p = cleanNum_(row[m.priceC]);
    var s = m.stockC >= 0 ? cleanNum_(row[m.stockC]) : null;
    var sl = cleanNum_(row[m.soldC]);
    if (!nm || (/^\\d+$/.test(nm) && o === null && p === null && s === null && sl === null)) continue;
    rows.push({
      name: nm,
      category: cat,
      originalPriceKHR: o === null ? null : Math.max(0, Math.round(o)),
      priceKHR: Math.max(0, Math.round(p || 0)),
      totalStock: s === null ? null : Math.max(0, Math.round(s)),
      soldQty: Math.max(0, Math.round(sl || 0)),
      rowIndex: r + 1
    });
  }
  return { rows: rows, accumRev: accumRev };
}

function setCellIfDiff_(sheet, r1, c1, val) {
  var rng = sheet.getRange(r1, c1);
  if (rng.getValue() !== val) rng.setValue(val);
}

function onEdit(e) {
  if (!e || !e.range) return;
  var src = e.range.getSheet();
  var ss = e.source || SpreadsheetApp.getActiveSpreadsheet();
  var tabs = findTabs_(ss);
  if (!tabs.perProductSheet || !tabs.allSheet) return;
  var isSrcPP = src.getSheetId() === tabs.perProductSheet.getSheetId();
  var isSrcAll = src.getSheetId() === tabs.allSheet.getSheetId();
  if (!isSrcPP && !isSrcAll) return;

  var dst = isSrcPP ? tabs.allSheet : tabs.perProductSheet;
  var srcMaxR = Math.min(Math.max(src.getLastRow(), e.range.getLastRow(), 30), 100);
  var srcMaxC = Math.min(Math.max(src.getLastColumn(), 8), 11);
  var srcVals = src.getRange(1, 1, srcMaxR, srcMaxC).getValues();
  var sm = detectCols_(srcVals);
  var srcStop = Math.min(sm.totalOrdersRow >= 0 ? sm.totalOrdersRow : 999, sm.accumProfitRow >= 0 ? sm.accumProfitRow : 999, sm.accumRevRow >= 0 ? sm.accumRevRow : 999, sm.tipsRow >= 0 ? sm.tipsRow : 999);

  var dstMaxR = Math.min(Math.max(dst.getLastRow(), 30), 100);
  var dstMaxC = Math.min(Math.max(dst.getLastColumn(), 8), 11);
  var dstRng = dst.getRange(1, 1, dstMaxR, dstMaxC);
  var dstVals = dstRng.getValues();
  var dstForms = dstRng.getFormulas();
  var dm = detectCols_(dstVals);
  var dstStop = Math.min(dm.totalOrdersRow >= 0 ? dm.totalOrdersRow : 999, dm.accumProfitRow >= 0 ? dm.accumProfitRow : 999, dm.accumRevRow >= 0 ? dm.accumRevRow : 999, dm.tipsRow >= 0 ? dm.tipsRow : 999);

  var rStart = e.range.getRow();
  var rEnd = Math.min(e.range.getLastRow(), rStart + 25);
  var isSingleCell = e.range.getNumRows() === 1 && e.range.getNumColumns() === 1;
  var editedCol0 = e.range.getColumn() - 1;
  var oldNm = (isSingleCell && editedCol0 === sm.nameC && e.oldValue !== undefined) ? String(e.oldValue).trim() : '';

  for (var r1 = rStart; r1 <= rEnd; r1++) {
    var r0 = r1 - 1;
    if (r0 <= sm.hRow || r0 >= srcStop) continue;
    var row = srcVals[r0] || [];
    var rowJoined = row.join(' ').toLowerCase();
    if (isSummaryText_(rowJoined)) continue;

    var nm = String(row[sm.nameC] === null || row[sm.nameC] === undefined ? '' : row[sm.nameC]).trim();
    var searchKey = (oldNm && r1 === rStart) ? oldNm.toLowerCase() : nm.toLowerCase();
    if (!searchKey && !nm) continue;

    var dstIdx = -1;
    var firstBlankIdx = -1;
    var dstLimit = dstStop < 999 ? dstStop : dstVals.length;
    for (var dr = dm.hRow + 1; dr < dstLimit; dr++) {
      var dRow = dstVals[dr] || [];
      if (isSummaryText_(dRow.join(' ').toLowerCase())) break;
      var dNm = String(dRow[dm.nameC] === null || dRow[dm.nameC] === undefined ? '' : dRow[dm.nameC]).trim();
      if (!dNm && firstBlankIdx < 0) firstBlankIdx = dr;
      if (searchKey && dNm.toLowerCase() === searchKey) { dstIdx = dr; break; }
    }

    if (dstIdx < 0 && nm) {
      if (firstBlankIdx >= 0) {
        dstIdx = firstBlankIdx;
      } else if (dstStop < 999) {
        dst.insertRowsBefore(dstStop + 1, 1);
        dstIdx = dstStop;
        dstStop += 1;
      } else {
        dstIdx = Math.max(dm.hRow + 1, dst.getLastRow());
      }
    }
    if (dstIdx < 0) continue;

    var dr1 = dstIdx + 1;
    var dFormRow = dstForms[dstIdx] || [];
    if (!nm && oldNm) {
      if (dm.catC >= 0) setCellIfDiff_(dst, dr1, dm.catC + 1, '');
      setCellIfDiff_(dst, dr1, dm.nameC + 1, '');
      setCellIfDiff_(dst, dr1, dm.origC + 1, '');
      setCellIfDiff_(dst, dr1, dm.priceC + 1, '');
      setCellIfDiff_(dst, dr1, dm.soldC + 1, '');
      if (isSrcPP && dm.stockC >= 0) setCellIfDiff_(dst, dr1, dm.stockC + 1, '');
      continue;
    }

    var syncAllFields = !isSingleCell || editedCol0 === sm.nameC || firstBlankIdx === dstIdx;
    if ((syncAllFields || editedCol0 === sm.catC) && sm.catC >= 0 && dm.catC >= 0) {
      var rawCat = String(row[sm.catC] || '').trim();
      if (rawCat) setCellIfDiff_(dst, dr1, dm.catC + 1, normCat_(rawCat) || rawCat);
    }
    if (syncAllFields || editedCol0 === sm.nameC) {
      setCellIfDiff_(dst, dr1, dm.nameC + 1, nm);
    }
    if (syncAllFields || editedCol0 === sm.origC) {
      var oVal = cleanNum_(row[sm.origC]);
      if (oVal !== null) setCellIfDiff_(dst, dr1, dm.origC + 1, Math.max(0, Math.round(oVal)));
    }
    if (syncAllFields || editedCol0 === sm.priceC) {
      var pVal = cleanNum_(row[sm.priceC]);
      if (pVal !== null) setCellIfDiff_(dst, dr1, dm.priceC + 1, Math.max(0, Math.round(pVal)));
    }
    if (syncAllFields || editedCol0 === sm.soldC) {
      var slVal = cleanNum_(row[sm.soldC]);
      if (slVal !== null) setCellIfDiff_(dst, dr1, dm.soldC + 1, Math.max(0, Math.round(slVal)));
    }

    var dnL = colLet_(dm.nameC), doL = colLet_(dm.origC), dpL = colLet_(dm.priceC), dslL = colLet_(dm.soldC);
    if (isSrcPP) {
      var dStIdx = dm.stockC >= 0 ? dm.stockC : dm.priceC + 1;
      var dLIdx = dm.leftC >= 0 ? dm.leftC : dm.soldC + 1;
      var dPrIdx = dm.profC >= 0 ? dm.profC : dLIdx + 1;
      var dStL = colLet_(dStIdx);
      var existingStock = dstVals[dstIdx] ? cleanNum_(dstVals[dstIdx][dStIdx]) : null;
      if (existingStock === null) setCellIfDiff_(dst, dr1, dStIdx + 1, 0);
      if (!String(dFormRow[dLIdx] || '').trim()) {
        dst.getRange(dr1, dLIdx + 1).setFormula('=IF(' + dnL + dr1 + '="","",' + dStL + dr1 + '-' + dslL + dr1 + ')');
      }
      if (!String(dFormRow[dPrIdx] || '').trim()) {
        dst.getRange(dr1, dPrIdx + 1).setFormula('=IF(' + dnL + dr1 + '="","",(' + dpL + dr1 + '-' + doL + dr1 + ')*' + dslL + dr1 + ')');
      }
    } else {
      var dRvIdx = dm.revC >= 0 ? dm.revC : dm.soldC + 1;
      if (!String(dFormRow[dRvIdx] || '').trim()) {
        dst.getRange(dr1, dRvIdx + 1).setFormula('=IF(' + dnL + dr1 + '="","",' + dpL + dr1 + '*' + dslL + dr1 + ')');
      }
    }
  }
}

function doGet() {
  var tabs = findTabs_(SpreadsheetApp.getActiveSpreadsheet());
  var allRes = extractSheetRows_(tabs.allSheet);
  var ppRes = extractSheetRows_(tabs.perProductSheet);
  return ContentService.createTextOutput(JSON.stringify({
    ok: true,
    scriptVersion: 3,
    tabName: tabs.allSheet.getName(),
    perProductTabName: tabs.perProductSheet ? tabs.perProductSheet.getName() : '',
    rows: allRes.rows,
    perProductRows: ppRes.rows,
    perProductEmpty: tabs.perProductSheet ? ppRes.rows.length === 0 : false,
    accumulatedRevenueKHR: allRes.accumRev
  })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var payload = JSON.parse(e.postData.contents || '{}');
  var items = payload.products || [];
  var tipKHR = Math.max(0, Math.round(Number(payload.tipKHR || 0)));
  var tabs = findTabs_(SpreadsheetApp.getActiveSpreadsheet());
  var pp = tabs.perProductSheet;
  var ppName = pp ? pp.getName() : 'Per Product';
  var ppRevColLet = 'F';
  var ppMaxRow = Math.max(items.length + 1, 50);

  if (pp) {
    var ppMaxR = Math.min(Math.max(pp.getLastRow(), items.length + 6, 30), 100);
    var ppMaxC = Math.min(Math.max(pp.getLastColumn(), 6), 11);
    var ppRng = pp.getRange(1, 1, ppMaxR, ppMaxC);
    var ppVals = ppRng.getValues();
    var ppForms = ppRng.getFormulas();
    var pm = detectCols_(ppVals);
    var pStart = pm.hRow + 1;
    var pStop = Math.min(pm.totalOrdersRow >= 0 ? pm.totalOrdersRow : 999, pm.accumProfitRow >= 0 ? pm.accumProfitRow : 999, pm.accumRevRow >= 0 ? pm.accumRevRow : 999, pm.tipsRow >= 0 ? pm.tipsRow : 999);
    var pCap = pStop < 999 ? Math.max(0, pStop - pStart) : Math.max(items.length, 25);
    if (pStop < 999 && items.length > pCap) {
      pp.insertRowsBefore(pStop + 1, items.length - pCap);
      ppMaxR = Math.min(Math.max(pp.getLastRow(), items.length + 6, 30), 100);
      ppRng = pp.getRange(1, 1, ppMaxR, ppMaxC);
      ppVals = ppRng.getValues();
      ppForms = ppRng.getFormulas();
      pm = detectCols_(ppVals);
      pStart = pm.hRow + 1;
      pStop = Math.min(pm.totalOrdersRow >= 0 ? pm.totalOrdersRow : 999, pm.accumProfitRow >= 0 ? pm.accumProfitRow : 999, pm.accumRevRow >= 0 ? pm.accumRevRow : 999, pm.tipsRow >= 0 ? pm.tipsRow : 999);
      pCap = Math.max(0, pStop - pStart);
    }
    var pnL = colLet_(pm.nameC), ppL = colLet_(pm.priceC), pslL = colLet_(pm.soldC);
    var prvC = pm.revC >= 0 ? pm.revC : pm.soldC + 1;
    ppRevColLet = colLet_(prvC);
    ppMaxRow = Math.max(pStart + items.length, ppMaxRow);
    for (var pi = 0; pi < pCap; pi++) {
      var pr1 = pStart + pi + 1;
      var pRowF = ppForms[pStart + pi] || [];
      if (pi < items.length) {
        var pit = items[pi];
        if (pm.catC >= 0 && pit.category) pp.getRange(pr1, pm.catC + 1).setValue(pit.category);
        pp.getRange(pr1, pm.nameC + 1).setValue(pit.name);
        pp.getRange(pr1, pm.origC + 1).setValue(pit.originalPriceKHR);
        pp.getRange(pr1, pm.priceC + 1).setValue(pit.priceKHR);
        pp.getRange(pr1, pm.soldC + 1).setValue(pit.soldQty);
        if (!String(pRowF[prvC] || '').trim()) {
          pp.getRange(pr1, prvC + 1).setFormula('=IF(' + pnL + pr1 + '="","",' + ppL + pr1 + '*' + pslL + pr1 + ')');
        }
      } else if (ppVals[pStart + pi] && String(ppVals[pStart + pi][pm.nameC] || '').trim() && !/^\\d+$/.test(String(ppVals[pStart + pi][pm.nameC]).trim())) {
        if (pm.catC >= 0) pp.getRange(pr1, pm.catC + 1).setValue('');
        pp.getRange(pr1, pm.nameC + 1).setValue('');
        pp.getRange(pr1, pm.origC + 1).setValue('');
        pp.getRange(pr1, pm.priceC + 1).setValue('');
        pp.getRange(pr1, pm.soldC + 1).setValue('');
      }
    }
  }

  var sheet = tabs.allSheet;
  var maxR = Math.min(Math.max(sheet.getLastRow(), items.length + 10), 100);
  var maxC = Math.min(Math.max(sheet.getLastColumn(), 8), 11);
  var rng = sheet.getRange(1, 1, maxR, maxC);
  var vals = rng.getValues();
  var forms = rng.getFormulas();
  var m = detectCols_(vals);
  var startR = m.hRow + 1;
  var stopR = Math.min(m.totalOrdersRow >= 0 ? m.totalOrdersRow : 999, m.accumProfitRow >= 0 ? m.accumProfitRow : 999, m.accumRevRow >= 0 ? m.accumRevRow : 999, m.tipsRow >= 0 ? m.tipsRow : 999);
  var cap = stopR < 999 ? Math.max(0, stopR - startR) : Math.max(items.length, 22);
  if (stopR < 999 && items.length > cap) {
    sheet.insertRowsBefore(stopR + 1, items.length - cap);
    maxR = Math.min(Math.max(sheet.getLastRow(), items.length + 10), 100);
    rng = sheet.getRange(1, 1, maxR, maxC);
    vals = rng.getValues();
    forms = rng.getFormulas();
    m = detectCols_(vals);
    startR = m.hRow + 1;
    stopR = Math.min(m.totalOrdersRow >= 0 ? m.totalOrdersRow : 999, m.accumProfitRow >= 0 ? m.accumProfitRow : 999, m.accumRevRow >= 0 ? m.accumRevRow : 999, m.tipsRow >= 0 ? m.tipsRow : 999);
    cap = Math.max(0, stopR - startR);
  }
  var stIdx = m.stockC >= 0 ? m.stockC : m.priceC + 1;
  var lIdx = m.leftC >= 0 ? m.leftC : m.soldC + 1;
  var prIdx = m.profC >= 0 ? m.profC : lIdx + 1;
  var nL = colLet_(m.nameC), oL = colLet_(m.origC), pL = colLet_(m.priceC), stL = colLet_(stIdx), slL = colLet_(m.soldC);

  for (var i = 0; i < cap; i++) {
    var r1 = startR + i + 1;
    var rowF = forms[startR + i] || [];
    if (i < items.length) {
      var it = items[i];
      if (m.catC >= 0 && it.category) sheet.getRange(r1, m.catC + 1).setValue(it.category);
      sheet.getRange(r1, m.nameC + 1).setValue(it.name);
      sheet.getRange(r1, m.origC + 1).setValue(it.originalPriceKHR);
      sheet.getRange(r1, m.priceC + 1).setValue(it.priceKHR);
      sheet.getRange(r1, stIdx + 1).setValue(it.totalStock);
      sheet.getRange(r1, m.soldC + 1).setValue(it.soldQty);
      if (!String(rowF[lIdx] || '').trim()) sheet.getRange(r1, lIdx + 1).setFormula('=IF(' + nL + r1 + '="","",' + stL + r1 + '-' + slL + r1 + ')');
      if (!String(rowF[prIdx] || '').trim()) sheet.getRange(r1, prIdx + 1).setFormula('=IF(' + nL + r1 + '="","",(' + pL + r1 + '-' + oL + r1 + ')*' + slL + r1 + ')');
    } else if (vals[startR + i] && String(vals[startR + i][m.nameC] || '').trim() && !/^\\d+$/.test(String(vals[startR + i][m.nameC]).trim())) {
      if (m.catC >= 0) sheet.getRange(r1, m.catC + 1).setValue('');
      sheet.getRange(r1, m.nameC + 1).setValue('');
      sheet.getRange(r1, m.origC + 1).setValue('');
      sheet.getRange(r1, m.priceC + 1).setValue('');
      sheet.getRange(r1, stIdx + 1).setValue('');
      sheet.getRange(r1, m.soldC + 1).setValue('');
    }
  }

  var sharedValC = -1;
  var sPairs = [[m.totalOrdersRow, m.totalOrdersLC], [m.accumProfitRow, m.accumProfitLC], [m.accumRevRow, m.accumRevLC], [m.tipsRow, m.tipsLC]];
  for (var si = 0; si < sPairs.length; si++) {
    var srIdx = sPairs[si][0], slColIdx = sPairs[si][1];
    if (srIdx < 0) continue;
    var sRow = vals[srIdx] || [];
    for (var sc = slColIdx + 1; sc < sRow.length; sc++) {
      var rawSc = sRow[sc];
      var cellTxt = rawSc === null || rawSc === undefined ? '' : String(rawSc).trim();
      if (cellTxt && (cellTxt.indexOf('=') === 0 || /^[-៛$\\d,.\\s]+$/.test(cellTxt))) { sharedValC = sc; break; }
    }
    if (sharedValC >= 0) break;
  }
  var pickTargetC = function(lc) {
    if (sharedValC > lc) return sharedValC;
    if (prIdx > lc) return prIdx;
    if (stIdx > lc) return stIdx;
    return lc + 1;
  };
  var firstR1 = startR + 1, lastR1 = startR + cap, prL = colLet_(prIdx);
  if (m.totalOrdersRow >= 0) {
    var fOrders = findFormulaAfter_(forms[m.totalOrdersRow], m.totalOrdersLC);
    if (!fOrders || fOrders.toUpperCase().indexOf('SUMPRODUCT') >= 0) {
      sheet.getRange(m.totalOrdersRow + 1, pickTargetC(m.totalOrdersLC) + 1).setFormula('=SUM(' + slL + firstR1 + ':' + slL + lastR1 + ')');
    }
  }
  if (m.accumProfitRow >= 0 && !findFormulaAfter_(forms[m.accumProfitRow], m.accumProfitLC)) {
    sheet.getRange(m.accumProfitRow + 1, pickTargetC(m.accumProfitLC) + 1).setFormula('=SUM(' + prL + firstR1 + ':' + prL + lastR1 + ')');
  }
  if (m.accumRevRow >= 0 && !findFormulaAfter_(forms[m.accumRevRow], m.accumRevLC)) {
    var revF = pp
      ? '=SUM(\\'' + ppName.replace(/'/g, "\\'\\'") + '\\'!' + ppRevColLet + '2:' + ppRevColLet + ppMaxRow + ')'
      : '=SUMPRODUCT(' + pL + firstR1 + ':' + pL + lastR1 + ',' + slL + firstR1 + ':' + slL + lastR1 + ')';
    sheet.getRange(m.accumRevRow + 1, pickTargetC(m.accumRevLC) + 1).setFormula(revF);
  }
  if (m.tipsRow >= 0) {
    sheet.getRange(m.tipsRow + 1, pickTargetC(m.tipsLC) + 1).setValue(tipKHR);
  }
  SpreadsheetApp.flush();
  return ContentService.createTextOutput(JSON.stringify({ ok: true, scriptVersion: 3, tabName: sheet.getName(), written: Math.min(items.length, cap) })).setMimeType(ContentService.MimeType.JSON);
}`;

export async function pushToBridge(
  scriptUrl: string,
  products: PosProduct[],
  tipKHR = 0
): Promise<{ tabName?: string; written?: number; scriptVersion?: number }> {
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
    body: JSON.stringify({
      scriptUrl,
      action: 'push',
      products: ordered,
      tipKHR: Math.max(0, Math.round(tipKHR)),
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    tabName?: string;
    written?: number;
    scriptVersion?: number;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(body.error || 'Failed to push to Google Sheet bridge.');
  }
  return body;
}

export async function pullFromBridge(
  scriptUrl: string
): Promise<PulledSheetState & { tabName?: string; perProductTabName?: string }> {
  const res = await fetch('/api/sheets/bridge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scriptUrl, action: 'pull' }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    rows?: SheetRowProduct[];
    perProductRows?: SheetRowProduct[];
    perProductEmpty?: boolean;
    accumulatedRevenueKHR?: number | null;
    scriptVersion?: number;
    tabName?: string;
    perProductTabName?: string;
    error?: string;
  };
  if (!res.ok || !Array.isArray(body.rows)) {
    throw new Error(body.error || 'Failed to pull from Google Sheet bridge.');
  }
  const normalizeList = (list: SheetRowProduct[]) =>
    list.map((r) => ({
      ...r,
      category: normalizePosCategory((r as { category?: unknown }).category),
    }));

  return {
    rows: normalizeList(body.rows),
    perProductRows: Array.isArray(body.perProductRows)
      ? normalizeList(body.perProductRows)
      : undefined,
    perProductEmpty: Boolean(body.perProductEmpty),
    accumulatedRevenueKHR:
      typeof body.accumulatedRevenueKHR === 'number'
        ? body.accumulatedRevenueKHR
        : null,
    scriptVersion: typeof body.scriptVersion === 'number' ? body.scriptVersion : 1,
    tabName: body.tabName,
    perProductTabName: body.perProductTabName,
  };
}

/** Creates a brand new two-tab spreadsheet matching Per Product + All layout (no images). */
export async function createGvaSpreadsheet(
  accessToken: string,
  products: PosProduct[],
  tipKHR = 0
): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  tabName: string;
}> {
  const ordered = [...products].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );
  const rowCount = Math.max(30, ordered.length + 12);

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
            sheetId: 1,
            title: PER_PRODUCT_TAB_NAME,
            index: 0,
            gridProperties: {
              rowCount,
              columnCount: 6,
              frozenRowCount: 1,
            },
          },
        },
        {
          properties: {
            sheetId: 0,
            title: DEFAULT_TAB_NAME,
            index: 1,
            gridProperties: {
              rowCount,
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

  const ppRows: (string | number)[][] = [
    ['Category', 'Product', 'Original Price', 'Selling Price', 'Total Orders', 'Total Revenue'],
  ];
  ordered.forEach((p, i) => {
    const r = i + 2;
    const econ = getUnitEconomics(p);
    ppRows.push([
      p.category,
      p.name.trim(),
      Math.round(econ.unitCostKHR),
      Math.round(p.priceKHR),
      Math.round(p.soldQty),
      `=D${r}*E${r}`,
    ]);
  });

  const allRows: (string | number)[][] = [
    ['Category', 'Product Name', 'Original Price', 'Selling Price', 'Total Stock', 'Order(s)', 'Current Stock', 'Profit (Riel)'],
  ];
  ordered.forEach((p, i) => {
    const r = i + 2;
    const econ = getUnitEconomics(p);
    allRows.push([
      p.category,
      p.name.trim(),
      Math.round(econ.unitCostKHR),
      Math.round(p.priceKHR),
      Math.round(p.totalStock),
      Math.round(p.soldQty),
      `=E${r}-F${r}`,
      `=(D${r}-C${r})*F${r}`,
    ]);
  });
  const lastRow = Math.max(2, ordered.length + 1);
  allRows.push(['', '', '', '', '', '', '', '']);
  allRows.push(['', '', '', '', '', 'Total Order(s)', '', `=SUM(F2:F${lastRow})`]);
  allRows.push(['', '', '', '', '', 'Accumulated Profit (Riel)', '', `=SUM(H2:H${lastRow})`]);
  allRows.push([
    '',
    '',
    '',
    '',
    '',
    'Accumulated Revenue (Riel)',
    '',
    `=SUM('${PER_PRODUCT_TAB_NAME}'!F2:F${Math.max(lastRow, 50)})`,
  ]);
  allRows.push(['', '', '', '', '', 'Tips', '', Math.max(0, Math.round(tipKHR))]);

  await sheetsFetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: `${quoteSheetName(PER_PRODUCT_TAB_NAME)}!A1:F${ppRows.length}`,
            values: ppRows,
          },
          {
            range: `${quoteSheetName(DEFAULT_TAB_NAME)}!A1:H${allRows.length}`,
            values: allRows,
          },
        ],
      }),
    }
  );

  return { spreadsheetId, spreadsheetUrl, tabName: DEFAULT_TAB_NAME };
}

export interface TabBaselineEntry {
  category: PosCategory | null;
  originalPriceKHR: number | null;
  priceKHR: number;
  soldQty: number;
}

const BASELINE_STORAGE_PREFIX = 'gva_sheets_tab_baseline_v1:';

export function loadTabBaseline(sheetId?: string): Map<string, TabBaselineEntry> {
  const map = new Map<string, TabBaselineEntry>();
  if (typeof window === 'undefined') return map;
  try {
    const raw = window.localStorage.getItem(
      `${BASELINE_STORAGE_PREFIX}${sheetId || 'default'}`
    );
    if (!raw) return map;
    const parsed = JSON.parse(raw) as Record<string, TabBaselineEntry>;
    Object.entries(parsed).forEach(([k, v]) => {
      if (v && typeof v.priceKHR === 'number' && typeof v.soldQty === 'number') {
        map.set(k, v);
      }
    });
  } catch {
    // ignore corrupted localStorage
  }
  return map;
}

export function saveTabBaseline(rows: SheetRowProduct[], sheetId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const obj: Record<string, TabBaselineEntry> = {};
    rows.forEach((r) => {
      const key = r.name.trim().toLowerCase();
      if (!key) return;
      obj[key] = {
        category: r.category ?? null,
        originalPriceKHR: r.originalPriceKHR,
        priceKHR: Math.round(r.priceKHR),
        soldQty: Math.round(r.soldQty),
      };
    });
    window.localStorage.setItem(
      `${BASELINE_STORAGE_PREFIX}${sheetId || 'default'}`,
      JSON.stringify(obj)
    );
  } catch {
    // ignore quota errors
  }
}

export function saveTabBaselineFromProducts(
  products: PosProduct[],
  sheetId?: string
): void {
  if (typeof window === 'undefined') return;
  try {
    const obj: Record<string, TabBaselineEntry> = {};
    products.forEach((p) => {
      const key = p.name.trim().toLowerCase();
      if (!key) return;
      const econ = getUnitEconomics(p);
      obj[key] = {
        category: p.category,
        originalPriceKHR: Math.round(econ.unitCostKHR),
        priceKHR: Math.round(p.priceKHR),
        soldQty: Math.round(p.soldQty),
      };
    });
    window.localStorage.setItem(
      `${BASELINE_STORAGE_PREFIX}${sheetId || 'default'}`,
      JSON.stringify(obj)
    );
  } catch {
    // ignore quota errors
  }
}

/**
 * Reconciles rows from BOTH "All" (includes Total Stock) and "Per Product"
 * using a last-synced baseline so changes from either tab or the website NEVER
 * get reverted back to whichever tab is lagging behind.
 */
export function mergeTwoTabRows(
  currentProducts: PosProduct[],
  allRows: SheetRowProduct[],
  perProductRows?: SheetRowProduct[],
  baseline?: Map<string, TabBaselineEntry>
): { mergedRows: SheetRowProduct[]; tabsDiffer: boolean } {
  if (!perProductRows || perProductRows.length === 0) {
    return {
      mergedRows: allRows,
      tabsDiffer: perProductRows !== undefined && allRows.length > 0,
    };
  }

  const posByName = new Map<string, PosProduct>();
  currentProducts.forEach((p) => posByName.set(p.name.trim().toLowerCase(), p));

  const ppByName = new Map<string, SheetRowProduct>();
  perProductRows.forEach((r) => ppByName.set(r.name.trim().toLowerCase(), r));

  let tabsDiffer = allRows.length !== perProductRows.length;
  const seenKeys = new Set<string>();

  const mergedRows = allRows.map((ar) => {
    const key = ar.name.trim().toLowerCase();
    seenKeys.add(key);
    const pp = ppByName.get(key);
    if (!pp) {
      tabsDiffer = true;
      return ar;
    }

    const base = baseline?.get(key);
    const pos = posByName.get(key);
    const posOrig = pos ? Math.round(getUnitEconomics(pos).unitCostKHR) : null;
    const posPrice = pos ? Math.round(pos.priceKHR) : null;
    const posSold = pos ? Math.round(pos.soldQty) : null;

    const sameOrig = ar.originalPriceKHR === pp.originalPriceKHR;
    const samePrice = ar.priceKHR === pp.priceKHR;
    const sameSold = ar.soldQty === pp.soldQty;
    const sameCat = (ar.category ?? null) === (pp.category ?? null);
    if (!sameOrig || !samePrice || !sameSold || !sameCat) {
      tabsDiffer = true;
    }

    let nextOrig = ar.originalPriceKHR;
    if (!sameOrig && pp.originalPriceKHR !== null) {
      if (base && base.originalPriceKHR !== null) {
        const arMoved = ar.originalPriceKHR !== base.originalPriceKHR;
        const ppMoved = pp.originalPriceKHR !== base.originalPriceKHR;
        if (ppMoved && !arMoved) nextOrig = pp.originalPriceKHR;
        else if (arMoved && !ppMoved) nextOrig = ar.originalPriceKHR;
        else if (posOrig !== null && posOrig !== base.originalPriceKHR && posOrig === pp.originalPriceKHR) {
          nextOrig = pp.originalPriceKHR;
        }
      } else if (posOrig !== null && ar.originalPriceKHR === posOrig) {
        nextOrig = pp.originalPriceKHR;
      }
    }

    let nextPrice = ar.priceKHR;
    if (!samePrice) {
      if (base) {
        const arMoved = ar.priceKHR !== base.priceKHR;
        const ppMoved = pp.priceKHR !== base.priceKHR;
        if (ppMoved && !arMoved) nextPrice = pp.priceKHR;
        else if (arMoved && !ppMoved) nextPrice = ar.priceKHR;
        else if (posPrice !== null && posPrice !== base.priceKHR && posPrice === pp.priceKHR) {
          nextPrice = pp.priceKHR;
        }
      } else if (posPrice !== null && ar.priceKHR === posPrice) {
        nextPrice = pp.priceKHR;
      }
    }

    let nextSold = ar.soldQty;
    if (!sameSold) {
      if (base) {
        const arMoved = ar.soldQty !== base.soldQty;
        const ppMoved = pp.soldQty !== base.soldQty;
        if (ppMoved && !arMoved) nextSold = pp.soldQty;
        else if (arMoved && !ppMoved) nextSold = ar.soldQty;
        else if (posSold !== null && posSold !== base.soldQty && posSold === pp.soldQty) {
          nextSold = pp.soldQty;
        }
      } else if (posSold !== null && ar.soldQty === posSold) {
        nextSold = pp.soldQty;
      }
    }

    let nextCat = ar.category ?? pp.category;
    if (!sameCat) {
      if (base && base.category) {
        const arMoved = (ar.category ?? null) !== base.category;
        const ppMoved = (pp.category ?? null) !== base.category;
        if (ppMoved && !arMoved && pp.category) nextCat = pp.category;
        else if (arMoved && !ppMoved && ar.category) nextCat = ar.category;
        else if (pos && pos.category !== base.category && pos.category === pp.category) {
          nextCat = pp.category;
        }
      } else if (pos && ar.category === pos.category && pp.category) {
        nextCat = pp.category;
      }
    }

    return {
      ...ar,
      category: nextCat,
      originalPriceKHR: nextOrig,
      priceKHR: nextPrice,
      soldQty: nextSold,
    };
  });

  perProductRows.forEach((pp) => {
    const key = pp.name.trim().toLowerCase();
    if (!seenKeys.has(key)) {
      tabsDiffer = true;
      const existingPos = posByName.get(key);
      mergedRows.push({
        ...pp,
        totalStock: existingPos ? Math.round(existingPos.totalStock) : 0,
      });
    }
  });

  return { mergedRows, tabsDiffer };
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
    if (sheetRows.length === ordered.length) {
      const candidate = ordered[idx];
      if (
        candidate &&
        !sheetRows.some(
          (sr, srIdx) =>
            srIdx !== idx &&
            sr.name.trim().toLowerCase() === candidate.name.trim().toLowerCase()
        )
      ) {
        return candidate;
      }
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
      const nextStock =
        row.totalStock !== null ? row.totalStock : Math.round(matched.totalStock);

      const nameChanged = row.name !== matched.name.trim();
      const catChanged = nextCategory !== matched.category;
      const origChanged = row.originalPriceKHR !== null && nextOrig !== currentOrig;
      const priceChanged = row.priceKHR !== Math.round(matched.priceKHR);
      const stockChanged = nextStock !== Math.round(matched.totalStock);
      const soldChanged = row.soldQty !== Math.round(matched.soldQty);

      if (
        nameChanged ||
        catChanged ||
        origChanged ||
        priceChanged ||
        stockChanged ||
        soldChanged
      ) {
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
                      ((effectivePrice - (effectiveCost ?? currentOrig)) /
                        effectivePrice) *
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
          totalStock: nextStock,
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
        totalStock: row.totalStock ?? 0,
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
