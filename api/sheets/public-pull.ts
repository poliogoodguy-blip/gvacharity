import type { Request, Response } from 'express';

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

    const csvUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
      rawId
    )}/gviz/tq?tqx=out:csv`;
    const upstream = await fetch(csvUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 GVA-Charity-POS' },
    });

    if (!upstream.ok) {
      res.status(403).json({
        error:
          'Could not read sheet publicly. Set Share -> "Anyone with the link" (Viewer) and try again.',
      });
      return;
    }

    const csv = await upstream.text();
    if (csv.trimStart().startsWith('<!DOCTYPE') || csv.trimStart().startsWith('<html')) {
      res.status(403).json({
        error:
          'This Google Sheet is private. Set Share -> "Anyone with the link" (Viewer) to enable public pull.',
      });
      return;
    }

    res.json({ csv });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network error';
    res.status(502).json({ error: `Failed to fetch public sheet: ${msg}` });
  }
}
