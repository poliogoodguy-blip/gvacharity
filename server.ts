import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORAGE_FILE = path.join(__dirname, 'data', 'onlinePresentationState.json');

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    summaryKhmer: {
      type: Type.STRING,
      description:
        'A clear, friendly 1-3 sentence explanation in natural Khmer summarizing the proposed adjustments and why they keep the plan realistic.',
    },
    warningsKhmer: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Optional short Khmer notes or warnings about tight budget, unsold stock risk, or margins.',
    },
    scenarioChanges: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          field: {
            type: Type.STRING,
            description:
              "One of: 'availableBudgetUSD' | 'totalPeople' | 'buyerPct' | 'returningRatePct' | 'durationDays' | 'profitFactor'",
          },
          newValue: {
            type: Type.NUMBER,
            description: 'The proposed numeric value for this field.',
          },
          reasonKhmer: {
            type: Type.STRING,
            description: 'Brief Khmer reason for changing this parameter.',
          },
        },
        required: ['field', 'newValue', 'reasonKhmer'],
      },
    },
    tierMixUpdate: {
      type: Type.OBJECT,
      properties: {
        apply: { type: Type.BOOLEAN },
        liquidPct: { type: Type.INTEGER },
        mediumPct: { type: Type.INTEGER },
        nonLiquidPct: { type: Type.INTEGER },
      },
      required: ['apply', 'liquidPct', 'mediumPct', 'nonLiquidPct'],
    },
    productChanges: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: 'Exact product ID from the provided products list.',
          },
          reasonKhmer: {
            type: Type.STRING,
            description: 'Short Khmer explanation for adjusting this product.',
          },
          updateQty: { type: Type.BOOLEAN },
          plannedQty: { type: Type.INTEGER },
          updateSellingPrice: { type: Type.BOOLEAN },
          sellingPrice: { type: Type.NUMBER },
          updateProfitMode: { type: Type.BOOLEAN },
          profitMode: {
            type: Type.STRING,
            description: "'percentage' or 'fixed'",
          },
          fixedProfitAmount: { type: Type.NUMBER },
          fixedProfitCurrency: {
            type: Type.STRING,
            description: "'KHR' or 'USD'",
          },
          updateCustomCost: { type: Type.BOOLEAN },
          customOriginalCostKHR: {
            type: Type.NUMBER,
            description: 'Actual unit cost in KHR (>= 0).',
          },
          updateDelivery: { type: Type.BOOLEAN },
          deliveryDeductionKHR: {
            type: Type.NUMBER,
            description: 'Per-unit delivery deduction in KHR (>= 0).',
          },
        },
        required: [
          'id',
          'reasonKhmer',
          'updateQty',
          'plannedQty',
          'updateSellingPrice',
          'sellingPrice',
          'updateProfitMode',
          'profitMode',
          'fixedProfitAmount',
          'fixedProfitCurrency',
          'updateCustomCost',
          'customOriginalCostKHR',
          'updateDelivery',
          'deliveryDeductionKHR',
        ],
      },
    },
  },
  required: [
    'summaryKhmer',
    'warningsKhmer',
    'scenarioChanges',
    'tierMixUpdate',
    'productChanges',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Online State: GET latest shared presentation state
  app.get('/api/presentation/online-state', async (_req, res) => {
    try {
      if (fs.existsSync(STORAGE_FILE)) {
        const raw = await fs.promises.readFile(STORAGE_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        res.json({ snapshot: parsed });
        return;
      }
      res.json({ snapshot: null });
    } catch (err: unknown) {
      console.error('Error reading online presentation state:', err);
      res.status(500).json({ error: 'បរាជ័យក្នុងការទាញយកទិន្នន័យអនឡាញ' });
    }
  });

  // Online State: POST save shared presentation state (Protected by password)
  app.post('/api/presentation/online-state', async (req, res) => {
    try {
      const { snapshot, password } = req.body ?? {};
      if (password !== 'GVA') {
        res.status(401).json({ error: 'លេខកូដសម្ងាត់មិនត្រឹមត្រូវទេ (Unauthorized)' });
        return;
      }
      if (!snapshot || typeof snapshot !== 'object') {
        res.status(400).json({ error: 'ទិន្នន័យមិនត្រឹមត្រូវ (Invalid payload)' });
        return;
      }

      const dir = path.dirname(STORAGE_FILE);
      if (!fs.existsSync(dir)) {
        await fs.promises.mkdir(dir, { recursive: true });
      }

      const nowStr = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const enrichedSnapshot = {
        ...snapshot,
        version: 5,
        savedAt: nowStr,
        updatedTimestamp: Date.now(),
      };

      await fs.promises.writeFile(
        STORAGE_FILE,
        JSON.stringify(enrichedSnapshot, null, 2),
        'utf-8'
      );

      res.json({
        success: true,
        savedAt: nowStr,
        message: 'បានរក្សាទុកលើប្រព័ន្ធអនឡាញជោគជ័យ!',
      });
    } catch (err: unknown) {
      console.error('Error saving online presentation state:', err);
      res.status(500).json({ error: 'បរាជ័យក្នុងការរក្សាទុកទិន្នន័យអនឡាញ' });
    }
  });

  app.post('/api/ai/reality-adjust', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error:
            'មិនទាន់មាន GEMINI_API_KEY នៅក្នុងប្រព័ន្ធទេ។ សូមពិនិត្យ Settings > Secrets។',
        });
        return;
      }

      const { slideContext, userPrompt, state } = req.body ?? {};
      if (!userPrompt || typeof userPrompt !== 'string' || !userPrompt.trim()) {
        res.status(400).json({
          error: 'សូមសរសេរស្ថានភាពជាក់ស្ដែង ឬការផ្លាស់ប្ដូរដែលអ្នកចង់ឱ្យ AI ជួយគណនា។',
        });
        return;
      }

      const systemInstruction = `You are a practical financial & inventory assistant for Grade 12AB's Christmas Charity Pop-up Stall presentation in Cambodia.
The user will describe real-world changes, surprises, or manual adjustments they want (e.g. actual stock counted is 50 units instead of 25, wanting to add/remove specific products while staying within their tier percentage & budget, actual customer turnout, supplier cost changes, or delivery fees).

CRITICAL RULES:
1. Return ONLY valid JSON matching the exact schema. All human-readable explanations MUST be in natural, polite, easy-to-read Khmer.
2. NEVER invent product IDs. Only use exact "id" values from the provided products list.
3. For boolean flags (updateQty, updateSellingPrice, updateProfitMode, updateCustomCost, updateDelivery, tierMixUpdate.apply): set true ONLY for the specific fields you genuinely recommend changing! Set false for unchanged fields.
4. BUDGET & "លុយនៅសល់" (Remaining Budget) ACCURACY:
   - Compute exact cost carefully using each product's "effectiveUnitCostKHR" (original cost + deliveryDeductionKHR).
   - Total inventory cost = sum(plannedQty * effectiveUnitCostKHR).
   - Remaining budget ("លុយនៅសល់") = availableBudgetKHR - totalInventoryCostKHR.
   - When the user changes one or more product quantities (for example, finding 50 units instead of 25, or increasing/decreasing an item), you MUST rebalance other products' plannedQty reasonably so that:
     a) Total cost stays <= availableBudgetKHR (remaining budget >= 0, NOT overspent!), AND
     b) The budget split across tiers stays as close as possible to the user's current tierMix (liquidPct / mediumPct / nonLiquidPct), unless the user explicitly asked to change tierMix.
   - Make minimal, reasonable tweaks to a few flexible items rather than drastically wiping out unrelated items unless necessary.
5. Slide Context Guidance:
   - slideContext = 'inventory' (Slide 06): Focus primarily on productChanges (plannedQty rebalancing so remaining budget >= 0 and tierMix is respected) and optional tierMixUpdate if requested.
   - slideContext = 'profit' (Slide 05): Focus on profitFactor (in scenarioChanges), profitMode ('percentage' vs 'fixed' in KHR/USD), customOriginalCostKHR, or deliveryDeductionKHR.
   - slideContext = 'analysis' (Slide 04): Focus on scenarioChanges (availableBudgetUSD, totalPeople, buyerPct, returningRatePct, durationDays, profitFactor) and optional inventory rebalancing if budget/turnout dropped sharply.
6. Never set negative quantities or negative prices. Keep durations strictly 2, 3, or 4.`;

      const contents = `Slide Context: ${slideContext}
User Request / Reality Update:
"${userPrompt.trim()}"

Current Presentation State (JSON):
${JSON.stringify(state)}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'AI បានបញ្ជូនទិន្នន័យមិនត្រឹមត្រូវ។ សូមសាកល្បងសួរម្ដងទៀត។',
        });
        return;
      }

      res.json({ proposal: parsed });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unknown Gemini API error';
      console.error('Gemini /api/ai/reality-adjust error:', message);
      res.status(500).json({
        error: `មានបញ្ហាក្នុងការតភ្ជាប់ AI៖ ${message}`,
      });
    }
  });

  // Dedicated AI Cozy Vector Illustration Generator (same style as drinks & candy, NOT photos)
  app.post('/api/ai/generate-art', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
        });
        return;
      }

      const { name, category } = req.body ?? {};
      const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';
      const cleanCategory =
        typeof category === 'string' ? category.trim().slice(0, 40) : 'Foods';

      if (!cleanName) {
        res.status(400).json({ error: 'Please enter a product name first.' });
        return;
      }

      const systemInstruction = `You are an expert minimalist flat-vector SVG illustrator designing cozy café POS icons.
Every illustration MUST match this exact cohesive style:
- Canvas: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180">
- Background: a <defs><radialGradient> dark moody navy-tinted backdrop matching the item's warm/cool flavor (outer stop always #0D172B, inner stop a subtle dark muted shade like #163122, #2A1D24, #3B211E, #132B3D, #2B1F3D, #31291A).
- Soft ground shadow: <ellipse cx="120" cy="146" rx="48..68" ry="10..12" fill="#060C18" opacity="0.55" />
- Main subject: ALWAYS draw the EXACT recognizable object requested (e.g. a real lobster with claws/antennae/tail if "lobster", a clear blue-tinted water bottle with cap & wave label if "water", a cozy yogurt cup with creamy swirl & spoon if "yogurt", a cute strawberry boba cup if "strawberry boba", etc.). NEVER draw a generic covered plate!
- Style: plump rounded geometric shapes, soft solid/gradient fills, subtle white gloss highlights (opacity 0.25-0.6), cozy kawaii-minimalist charm, 12 to 40 clean SVG elements, centered cleanly inside the 240x180 frame with generous padding.
- STRICT: NO text elements (<text>), NO <image>, NO <script>, NO external URLs, NO event attributes (onclick etc.), NO <foreignObject>. Keep SVG under 8000 characters.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Draw a cozy minimalist flat-vector SVG illustration for this POS product: "${cleanName}" (Category: ${cleanCategory}). Make it unmistakably look like "${cleanName}".`,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              svg: {
                type: 'string',
                description:
                  'Complete valid standalone SVG markup starting with <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180"> and ending with </svg>.',
              },
            },
            required: ['svg'],
          },
        },
      });

      const rawText = (interaction.output_text ?? '').trim();
      let parsed: { svg?: string } = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'AI returned an invalid illustration format. Please try again.',
        });
        return;
      }

      let svg = typeof parsed.svg === 'string' ? parsed.svg.trim() : '';
      // Strict sanitization before encoding as an isolated image data URI
      svg = svg
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
        .replace(/<image[\s\S]*?>/gi, '')
        .replace(/<text[\s\S]*?<\/text>/gi, '')
        .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/(?:xlink:)?href\s*=\s*("(?!(?:#))[^"]*"|'(?!(?:#))[^']*')/gi, '')
        .replace(/javascript:/gi, '');

      if (!svg.startsWith('<svg') || !svg.includes('</svg>')) {
        res.status(502).json({
          error: 'AI did not return a valid SVG graphic. Please try again.',
        });
        return;
      }
      if (!/xmlns\s*=/.test(svg)) {
        svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
      }

      const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf-8').toString('base64')}`;
      if (dataUrl.length > 90000) {
        res.status(502).json({
          error: 'Generated illustration was too large. Please try again.',
        });
        return;
      }

      res.json({ dataUrl });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unknown Gemini API error';
      console.error('Gemini /api/ai/generate-art error:', message);
      res.status(500).json({
        error: `Failed to generate art: ${message}`,
      });
    }
  });

  // Read-only public CSV pull fallback when Google Sign-In popup is blocked
  app.get('/api/sheets/public-pull', async (req, res) => {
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
            'Could not read sheet publicly. Set Share → "Anyone with the link" (Viewer) and try again.',
        });
        return;
      }
      const csv = await upstream.text();
      if (csv.trimStart().startsWith('<!DOCTYPE') || csv.trimStart().startsWith('<html')) {
        res.status(403).json({
          error:
            'This Google Sheet is private. Set Share → "Anyone with the link" (Viewer) to enable public pull.',
        });
        return;
      }
      res.json({ csv });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error';
      res.status(502).json({ error: `Failed to fetch public sheet: ${msg}` });
    }
  });

  // Zero-block Apps Script Web App bridge for full two-way sync without OAuth popups
  app.post('/api/sheets/bridge', async (req, res) => {
    try {
      const { scriptUrl, action, products } = req.body ?? {};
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
        const parsed = JSON.parse(text);
        res.json(parsed);
        return;
      }

      if (action === 'push') {
        const upstream = await fetch(cleanUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ products: Array.isArray(products) ? products : [] }),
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
        const parsed = JSON.parse(text);
        res.json(parsed);
        return;
      }

      res.status(400).json({ error: 'Unknown bridge action.' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error';
      res.status(502).json({ error: `Apps Script bridge failed: ${msg}` });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
