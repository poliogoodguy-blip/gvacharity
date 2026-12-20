import type { Request, Response } from 'express';

const UA_HEADERS = { 'User-Agent': 'Mozilla/5.0 GVA-Charity-POS' };

function normTabKey(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function discoverPublicTabs(spreadsheetId: string): Promise<Map<string, string>> {
  const tabs = new Map<string, string>();
  try {
    const htmlUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
      spreadsheetId
    )}/htmlview`;
    const res = await fetch(htmlUrl, { headers: UA_HEADERS });
    if (!res.ok) return tabs;
    const html = await res.text();
    const regex = /items\.push\(\{name:\s*"([^"]+)"[\s\S]*?gid:\s*"(\d+)"/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(html)) !== null) {
      tabs.set(normTabKey(m[1]), m[2]);
    }
  } catch {
    // Fallback to gviz if htmlview is unavailable
  }
  return tabs;
}

async function fetchCsvByGid(spreadsheetId: string, gid: string): Promise<string> {
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
    spreadsheetId
  )}/export?format=csv&gid=${encodeURIComponent(gid)}`;
  const res = await fetch(url, { headers: UA_HEADERS });
  if (!res.ok) {
    throw new Error('Could not read sheet publicly.');
  }
  const csv = await res.text();
  if (csv.trimStart().startsWith('<!DOCTYPE') || csv.trimStart().startsWith('<html')) {
    throw new Error(
      'This Google Sheet is private. Set Share -> "Anyone with the link" (Viewer) to enable public pull.'
    );
  }
  return csv;
}

async function fetchSheetCsvGviz(spreadsheetId: string, sheetName?: string): Promise<string> {
  const sheetParam = sheetName ? `&sheet=${encodeURIComponent(sheetName)}` : '';
  const csvUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
    spreadsheetId
  )}/gviz/tq?tqx=out:csv${sheetParam}`;
  const upstream = await fetch(csvUrl, { headers: UA_HEADERS });

  if (!upstream.ok) {
    throw new Error(
      'Could not read sheet publicly. Set Share -> "Anyone with the link" (Viewer) and try again.'
    );
  }

  const csv = await upstream.text();
  if (csv.trimStart().startsWith('<!DOCTYPE') || csv.trimStart().startsWith('<html')) {
    throw new Error(
      'This Google Sheet is private. Set Share -> "Anyone with the link" (Viewer) to enable public pull.'
    );
  }
  return csv;
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const rawId = String(req.query.spreadsheetId ?? '').trim();
    if (!/^[a-zA-Z0-9_-]{15,80}$/.test(rawId)) {
      res.status(400).json({ error: 'Invalid Google Spreadsheet ID.' });
      return;
    }

    const tabs = await discoverPublicTabs(rawId);
    const requestedSheet = String(req.query.sheet ?? '').trim();

    if (requestedSheet) {
      const gid = tabs.get(normTabKey(requestedSheet));
      const csv = gid
        ? await fetchCsvByGid(rawId, gid)
        : await fetchSheetCsvGviz(rawId, requestedSheet);
      res.json({ csv });
      return;
    }

    const allGid = tabs.get('all') ?? tabs.values().next().value;
    const ppGid = tabs.get('perproduct');

    const [allCsv, perProductCsv] = await Promise.all([
      allGid ? fetchCsvByGid(rawId, allGid) : fetchSheetCsvGviz(rawId, 'All'),
      ppGid ? fetchCsvByGid(rawId, ppGid) : fetchSheetCsvGviz(rawId, 'Per Product'),
    ]);

    res.json({
      csv: allCsv,
      allCsv,
      perProductCsv,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network error';
    const status = msg.includes('private') || msg.includes('Anyone') ? 403 : 502;
    res.status(status).json({ error: `Failed to fetch public sheet: ${msg}` });
  }
}
