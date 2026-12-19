import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured in environment variables.',
      });
      return;
    }

    const { name, category } = (req.body ?? {}) as {
      name?: string;
      category?: string;
    };
    const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';
    const cleanCategory =
      typeof category === 'string' ? category.trim().slice(0, 40) : 'Foods';

    if (!cleanName) {
      res.status(400).json({ error: 'Please enter a product name first.' });
      return;
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const systemInstruction = `You are an expert minimalist flat-vector SVG illustrator designing cozy café POS icons.
Every illustration MUST match this exact cohesive style:
- Canvas: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180">
- Background: a <defs><radialGradient> dark moody navy-tinted backdrop matching the item's warm/cool flavor (outer stop always #0D172B, inner stop a subtle dark muted shade like #163122, #2A1D24, #3B211E, #132B3D, #2B1F3D, #31291A).
- Soft ground shadow: <ellipse cx="120" cy="146" rx="48..68" ry="10..12" fill="#060C18" opacity="0.55" />
- Main subject: ALWAYS draw the EXACT recognizable object requested. NEVER draw a generic covered plate!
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
    const parsed = JSON.parse(rawText) as { svg?: string };
    let svg = typeof parsed.svg === 'string' ? parsed.svg.trim() : '';
    svg = svg
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/<image[\s\S]*?>/gi, '')
      .replace(/<text[\s\S]*?<\/text>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(?:xlink:)?href\s*=\s*("(?!(?:#))[^"]*"|'(?!(?:#))[^']*')/gi, '')
      .replace(/javascript:/gi, '');

    if (!svg.startsWith('<svg') || !svg.includes('</svg>')) {
      res.status(502).json({ error: 'AI did not return a valid SVG graphic.' });
      return;
    }
    if (!/xmlns\s*=/.test(svg)) {
      svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf-8').toString('base64')}`;
    if (dataUrl.length > 90000) {
      res.status(502).json({ error: 'Generated illustration was too large.' });
      return;
    }

    res.json({ dataUrl });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: `Failed to generate art: ${message}` });
  }
}
