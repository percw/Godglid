import { AiProviderId } from '../../types';

const AI_PROVIDER_KEY = 'godglid_ai_provider_v1';

export interface AiProviderInfo {
  id: AiProviderId;
  name: string;
  company: string;
  webUrl: string;
  badgeText: string;
  descriptionEn: string;
  descriptionNo: string;
}

export const AI_PROVIDERS: Record<AiProviderId, AiProviderInfo> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    company: 'Google',
    webUrl: 'https://gemini.google.com/app',
    badgeText: 'Built-in + Own Google Account',
    descriptionEn:
      'Use built-in zero-config Gemini sheet OCR when hosted, or launch your own logged-in Google Gemini tab in pure static SPA mode.',
    descriptionNo:
      'Bruk innebygd Gemini-skanning når serverproxy er aktiv, eller åpne din egen innloggede Google Gemini-konto i 100 % statisk SPA-modus.',
  },
  chatgpt: {
    id: 'chatgpt',
    name: 'ChatGPT',
    company: 'OpenAI',
    webUrl: 'https://chatgpt.com/',
    badgeText: 'Log in with ChatGPT Account',
    descriptionEn:
      'Zero API keys required. Copy a precision GodGlid telemetry prompt, upload your sheet photo in your own ChatGPT account, and paste the JSON reply back.',
    descriptionNo:
      'Ingen API-nøkler trengs. Kopier ferdig GodGlid-prompt, last opp bilde av testarket i din egen ChatGPT-konto, og lim JSON-svaret rett tilbake.',
  },
  claude: {
    id: 'claude',
    name: 'Anthropic Claude',
    company: 'Anthropic',
    webUrl: 'https://claude.ai/new',
    badgeText: 'Log in with Claude Account',
    descriptionEn:
      'Zero API keys required. Copy a structured GodGlid prompt into your own Claude session for handwritten OCR or World Cup wax strategy briefs.',
    descriptionNo:
      'Ingen API-nøkler trengs. Kopier strukturert GodGlid-prompt inn i din egen Claude-økt for håndskrevet skanning eller rennbrief-analyse.',
  },
};

export function getPreferredAiProvider(): AiProviderId {
  try {
    const saved = localStorage.getItem(AI_PROVIDER_KEY);
    if (saved === 'gemini' || saved === 'chatgpt' || saved === 'claude') {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'gemini';
}

export function setPreferredAiProvider(provider: AiProviderId): void {
  try {
    localStorage.setItem(AI_PROVIDER_KEY, provider);
  } catch {
    // ignore
  }
}

export interface ParsedAiSheetResult {
  header?: {
    location?: string;
    date?: string;
    air_temp?: number;
    snow_temp?: number;
    humidity?: number;
  };
  tables: Array<{
    category: string;
    rows: Array<{
      rank: number;
      ski_id?: string;
      bib?: string;
      product_name?: string;
      diff_cm: number;
    }>;
  }>;
}

export function buildSheetOcrPrompt(scanType: 'Glide' | 'Product'): string {
  if (scanType === 'Product') {
    return `You are a World Cup Nordic ski wax technician digitizing a handwritten or printed WAX / PRODUCT test sheet photo that I am attaching.
Extract every test table and return ONLY a valid JSON block (no extra prose) matching this exact schema:

\`\`\`json
{
  "header": {
    "location": "Venue name",
    "date": "YYYY-MM-DD",
    "air_temp": -5.0,
    "snow_temp": -6.5,
    "humidity": 80
  },
  "tables": [
    {
      "category": "Topping",
      "rows": [
        { "rank": 1, "bib": "1", "product_name": "Swix TSP10", "diff_cm": 0 },
        { "rank": 2, "bib": "4", "product_name": "Rex NFX 21G", "diff_cm": 15 }
      ]
    }
  ]
}
\`\`\`

Rules:
- Convert meters to centimeters (e.g. 0.4m = 40). Winner has diff_cm = 0.
- Keep bib separate from product_name.
- Omit null/unknown header fields if unreadable.`;
  }

  return `You are a World Cup Nordic ski technician digitizing a handwritten or printed SKI FLEET GLIDE/KICK test sheet photo that I am attaching.
Extract the ranked ski pairs and return ONLY a valid JSON block (no extra prose) matching this exact schema:

\`\`\`json
{
  "header": {
    "location": "Venue name",
    "date": "YYYY-MM-DD",
    "air_temp": -5.0,
    "snow_temp": -6.5,
    "humidity": 78
  },
  "tables": [
    {
      "category": "Fleet",
      "rows": [
        { "rank": 1, "ski_id": "12", "diff_cm": 0 },
        { "rank": 2, "ski_id": "14", "diff_cm": 15 }
      ]
    }
  ]
}
\`\`\`

Rules:
- Convert meters to centimeters (e.g. 0.35m = 35). Winner has diff_cm = 0.
- Keep ski_id as a short string without "#" (e.g. "12").
- Omit unreadable header fields.`;
}

export function buildRaceStrategyPrompt(context: {
  venue: string;
  airTemp: number;
  snowTemp: number;
  humidity: number;
  grainShape: string;
  trackState: string;
  topSkis: Array<{
    label: string;
    grind: string;
    construction: string;
    score: number;
    tests: number;
  }>;
  topProducts: Array<{ label: string; score: number; tests: number }>;
  lang: 'en' | 'no';
}): string {
  const skiLines =
    context.topSkis.length > 0
      ? context.topSkis
          .map(
            (s, i) =>
              `${i + 1}. ${s.label} — Grind: ${s.grind}, Construction: ${s.construction}, Fit Score: ${s.score}, Sample: ${s.tests} heats`
          )
          .join('\n')
      : 'No fleet test matches yet.';

  const prodLines =
    context.topProducts.length > 0
      ? context.topProducts
          .map((p, i) => `${i + 1}. ${p.label} — Fit Score: ${p.score} (${p.tests} tests)`)
          .join('\n')
      : 'No product test matches yet.';

  const langInstruction =
    context.lang === 'no'
      ? 'Svar på konsist, praktisk norsk smørespråk med konkrete anbefalinger.'
      : 'Respond in concise, practical World Cup wax-truck English.';

  return `You are a Head World Cup Cross-Country Ski Technician preparing a fluor-free 2027 Race-Day Brief.
${langInstruction}

RACE CONDITIONS:
- Venue: ${context.venue}
- Air Temp: ${context.airTemp}°C | Snow Temp: ${context.snowTemp}°C | Humidity: ${context.humidity}%
- Snow Grain: ${context.grainShape} | Track State: ${context.trackState}

TOP RANKED SKIS FROM GODGLID EMPIRICAL BAYES ENGINE:
${skiLines}

TOP RANKED FLUOR-FREE PRODUCTS / WAXES:
${prodLines}

Provide:
1. Recommended primary race ski + backup pair & why.
2. Fluor-free glide wax stack (base paraffin, race layer, liquid/powder topping) + brush sequence.
3. Recommended hand structure (roller/rill pattern & pressure) for ${context.airTemp}°C / ${context.humidity}% humidity / ${context.trackState}.
4. Last-minute morning snow-transition risk check.`;
}

/**
 * Robustly parses JSON returned from ChatGPT, Claude, or Gemini (even if wrapped in markdown fences).
 */
export function parseAiSheetResponse(rawText: string): ParsedAiSheetResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Paste the JSON response from ChatGPT, Claude, or Gemini first.');
  }

  // Extract fenced ```json ... ``` block if present
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  // Fallback: locate first '{' to last '}'
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('No valid JSON object found in the pasted AI response.');
  }

  const parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1));

  if (!parsed || !Array.isArray(parsed.tables) || parsed.tables.length === 0) {
    throw new Error('JSON must contain a non-empty "tables" array.');
  }

  const tables = parsed.tables
    .map((tbl: any) => ({
      category: String(tbl?.category || 'Fleet').slice(0, 60),
      rows: Array.isArray(tbl?.rows)
        ? tbl.rows
            .map((r: any, idx: number) => ({
              rank: Number.isFinite(Number(r?.rank)) ? Number(r.rank) : idx + 1,
              ski_id: r?.ski_id !== undefined && r?.ski_id !== null ? String(r.ski_id).replace(/^#/, '').trim() : undefined,
              bib: r?.bib !== undefined && r?.bib !== null ? String(r.bib).trim() : undefined,
              product_name:
                r?.product_name !== undefined && r?.product_name !== null
                  ? String(r.product_name).trim()
                  : undefined,
              diff_cm: Number.isFinite(Number(r?.diff_cm)) ? Math.max(0, Number(r.diff_cm)) : 0,
            }))
            .filter((r: any) => r.ski_id || r.product_name || r.bib)
        : [],
    }))
    .filter((t: any) => t.rows.length > 0);

  if (tables.length === 0) {
    throw new Error('No valid ski or product rows found in the JSON tables.');
  }

  const header = parsed.header && typeof parsed.header === 'object' ? parsed.header : undefined;
  return {
    header: header
      ? {
          location: typeof header.location === 'string' ? header.location : undefined,
          date: typeof header.date === 'string' ? header.date : undefined,
          air_temp: Number.isFinite(Number(header.air_temp)) ? Number(header.air_temp) : undefined,
          snow_temp: Number.isFinite(Number(header.snow_temp)) ? Number(header.snow_temp) : undefined,
          humidity: Number.isFinite(Number(header.humidity)) ? Number(header.humidity) : undefined,
        }
      : undefined,
    tables,
  };
}
