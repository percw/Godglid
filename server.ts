import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

const SHEET_SCAN_SCHEMA = {
  type: 'object',
  properties: {
    header: {
      type: 'object',
      properties: {
        location: { type: 'string', description: 'Ski stadium or venue name if present.' },
        date: { type: 'string', description: 'Date in YYYY-MM-DD format if visible.' },
        air_temp: { type: 'number', description: 'Air temperature in Celsius if visible.' },
        snow_temp: { type: 'number', description: 'Snow temperature in Celsius if visible.' },
        humidity: { type: 'number', description: 'Relative humidity percentage if visible.' },
      },
    },
    tables: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string', description: 'Section title such as Fleet, Paraffin, Structure, Topping, or Kick.' },
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                rank: { type: 'integer', description: '1-based rank or finish position.' },
                ski_id: { type: 'string', description: 'Ski sticker number (e.g. 12, 102) for Fleet tests.' },
                bib: { type: 'string', description: 'Series or bib number (1-3 digits) for Product tests.' },
                product_name: { type: 'string', description: 'Wax, topping, or hand structure text description.' },
                diff_cm: { type: 'number', description: 'Gap behind winner in centimeters (0 for winner).' },
              },
              required: ['rank', 'diff_cm'],
            },
          },
        },
        required: ['category', 'rows'],
      },
    },
  },
  required: ['header', 'tables'],
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Server-side Gemini Interactions API endpoint for handwritten test sheet OCR
  app.post('/api/ai/scan-sheet', async (req, res) => {
    try {
      const { images, scanType } = req.body as {
        images?: { data: string; mimeType: string }[];
        scanType?: 'Glide' | 'Product';
      };

      if (!Array.isArray(images) || images.length === 0 || images.length > 6) {
        return res.status(400).json({ error: 'Provide between 1 and 6 sheet images.' });
      }

      const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
      const contentBlocks: Array<{ type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }> = [];

      for (const img of images) {
        if (!img?.data || typeof img.data !== 'string' || !img?.mimeType || !allowedMime.has(img.mimeType)) {
          return res.status(400).json({ error: 'Invalid image payload or unsupported MIME type.' });
        }
        contentBlocks.push({
          type: 'image',
          mime_type: img.mimeType,
          data: img.data,
        });
      }

      const mode = scanType === 'Product' ? 'Product' : 'Glide';
      const prompt =
        mode === 'Product'
          ? `Analyze these Nordic ski product test sheets (Paraffin, Structure, Topping, or Kick).
Extract:
1. header: location, date (YYYY-MM-DD), air_temp (°C), snow_temp (°C), humidity (%).
2. tables: ALL distinct test tables found on the sheet. For each row:
   - rank: integer finish position (1, 2, 3...)
   - bib: short series/bib number (e.g. "1", "21", "104")
   - product_name: exact text product name (e.g. "Swix TSP10", "Rode RXL", "Linear 1mm"). Never put the bib number in product_name.
   - diff_cm: numeric gap behind winner in cm (0 for rank 1).`
          : `Analyze these Nordic ski fleet glide/kick test sheets.
Extract:
1. header: location, date (YYYY-MM-DD), air_temp (°C), snow_temp (°C), humidity (%).
2. tables: array with category "Fleet" and rows containing:
   - rank: integer finish position (1, 2, 3...)
   - ski_id: ski sticker identifier (e.g. "12", "14", "15")
   - diff_cm: numeric gap behind winner in cm (0 for rank 1; convert meters to cm if marked in meters).`;

      contentBlocks.push({ type: 'text', text: prompt });

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: contentBlocks,
        system_instruction:
          'You are an expert World Cup Nordic cross-country ski technician digitizing handwritten snow-side test clipboards with strict numeric accuracy.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SHEET_SCAN_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'No structured extraction returned from Gemini.' });
      }

      const parsed = JSON.parse(rawText);
      return res.json(parsed);
    } catch (err: any) {
      const message = err?.message || 'Failed to scan test sheet.';
      const status = err?.status && Number.isInteger(err.status) ? err.status : 500;
      console.error('AI sheet scan error:', message);
      return res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.use((_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GodGlid server running on http://localhost:${PORT}`);
  });
}

startServer();
