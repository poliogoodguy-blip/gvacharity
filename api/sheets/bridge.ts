import type { Request, Response } from 'express';

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const { scriptUrl, action, products, tipKHR } = (req.body ?? {}) as {
      scriptUrl?: string;
      action?: string;
      products?: unknown[];
      tipKHR?: number;
    };
    const cleanUrl = typeof scriptUrl === 'string' ? scriptUrl.trim() : '';
    if (
      !/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(
        cleanUrl
      )
    ) {
      res.status(400).json({
        error:
          'Invalid Apps Script URL. It must start with https://script.google.com/macros/s/... and end with /exec',
      });
      return;
    }

    if (action === 'pull') {
      const upstream = await fetch(cleanUrl, {
        method: 'GET',
        redirect: 'follow',
      });
      const text = await upstream.text();
      if (text.trimStart().startsWith('<')) {
        res.status(403).json({
          error:
            'Apps Script returned a login page. In Google Sheets Apps Script -> Deploy -> Who has access, set it to "Anyone".',
        });
        return;
      }
      res.json(JSON.parse(text));
      return;
    }

    if (action === 'push') {
      const upstream = await fetch(cleanUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          products: Array.isArray(products) ? products : [],
          tipKHR: typeof tipKHR === 'number' && Number.isFinite(tipKHR) ? tipKHR : 0,
        }),
        redirect: 'follow',
      });
      const text = await upstream.text();
      if (text.trimStart().startsWith('<')) {
        res.status(403).json({
          error:
            'Apps Script returned a login page. In Deploy settings, set Who has access to "Anyone".',
        });
        return;
      }
      res.json(JSON.parse(text));
      return;
    }

    res.status(400).json({ error: 'Unknown bridge action.' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network error';
    res.status(502).json({ error: `Apps Script bridge failed: ${msg}` });
  }
}
