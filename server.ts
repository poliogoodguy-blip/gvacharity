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
      if (password !== 'GVACharity2027') {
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
