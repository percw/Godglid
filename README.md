# GodGlid — Open-Source Nordic Ski Telemetry & Open Glide Network (2027)

**MIT Licensed · 100% Free Forever · Pure SPA · Google Account Only**

GodGlid is an open-source, World Cup-grade cross-country ski testing, wax telemetry, and race-day prediction platform built to eliminate $50,000/year software lock-in.

All any club, wax technician, or national team needs is a **standard Google account**—nothing else.

---

## Core Architecture

1. **Private Data = Your Own Google Sheet**
   - Your ski fleet, camber DNA (`FA / HR / P1 / P2`), re-grind eras, athletes, blind A/B test heats, and race-day ski bags live directly inside **your own Google Spreadsheet** (`GodGlid_Config`, `GodGlid_Athletes`, `GodGlid_Testers`, `GodGlid_Skis`, `GodGlid_Sessions`).
   - Built-in **Offline Draft Queue** keeps logging fast in cold stadiums with patchy signal and syncs to your Google Sheet with one click.
   - Share your spreadsheet using Google Sheets' native Share button so your whole wax team collaborates live with zero extra accounts.

2. **Open Glide Network (Give-to-Get Community Hub)**
   - Authenticated with the **exact same Google sign-in**.
   - **Database-enforced Give-to-Get**: Visitors see live anonymized stadium teasers (venue, date, temperature, snow type). Publishing at least **1 anonymized test session** atomically unlocks full community wax/product leaderboards, stone grind rankings, and venue/temperature filters.
   - **Zero-Secret Anonymizer**: Athlete names, emails, private ski sticker IDs (`#12`), technician names, and internal notes are strictly stripped before anything leaves your workspace.

3. **Optional Multi-AI Support (Google Gemini · ChatGPT · Anthropic Claude)**
   - **Zero API-Key UI**: Users never paste raw API keys into the browser.
   - **1-Click AI Bridge (Works in 100% Static SPA)**: Choose your own logged-in **Google Gemini**, **ChatGPT (OpenAI)**, or **Anthropic Claude** account. GodGlid generates structured OCR and Race-Day Wax Brief prompts and parses pasted JSON responses straight into the Field Logger.
   - **Optional Built-In Server Proxy**: Self-hosters running the included Express server can set `GEMINI_API_KEY` in `.env` for instant direct-camera sheet OCR via `/api/ai/scan-sheet`.

---

## Quick Start (Local Development)

```bash
npm install
npm run dev
```

App runs on `http://localhost:3000`.

---

## Pure Static SPA Deployment (GitHub Pages / Netlify / Vercel)

GodGlid builds cleanly to a static `dist/` folder with **zero required backend server**:

```bash
npm run build
```

Deploy the generated `dist/` folder to **GitHub Pages**, **Cloudflare Pages**, **Netlify**, or **Vercel**:

1. Ensure your Firebase Web Config + Google OAuth Authorized JavaScript Origins include your static domain.
2. All core features work 100% client-side:
   - Google Sign-In & Google Sheets Read/Write
   - Offline Stadium Draft Queue (`localStorage`)
   - Live 5-day Open-Meteo Venue Forecasts
   - 2027 Empirical Bayes + Elo Race Lab (Falun 2027 & World Cup presets)
   - Blind A/B Testing, Re-Grind Era Isolation, Race-Day Ski Bags, QR Stickers & Camera Scanner, Bulk CSV/JSON Importer
   - Give-to-Get Open Glide Network (Firestore)
   - 1-Click AI Bridge to ChatGPT, Claude, or Gemini

---

## Open Google Sheets Schema

| Tab Name | Columns |
| --- | --- |
| `GodGlid_Config` | `team_id`, `team_name`, `wax_inventory_json`, `race_bags_json`, `updated_at` |
| `GodGlid_Athletes` | `id`, `name`, `avatar_initials`, `team` |
| `GodGlid_Testers` | `id`, `name`, `initials` |
| `GodGlid_Skis` | `id`, `nickname`, `owner_id`, `brand`, `model`, `technique`, `construction`, `grind`, `structure`, `is_active`, `fa`, `hr`, `p1`, `p2`, `created_at`, `current_grind_since`, `grind_history_json` |
| `GodGlid_Sessions` | `id`, `date`, `location`, `session_type`, `product_category`, `test_mode`, `protocol`, `tester_name`, `air_temp`, `snow_temp`, `humidity`, `snow_type`, `grain_shape`, `track_state`, `notes`, `results_json`, `is_blind_test` |

---

## Contributing

Pull requests, Norwegian/international translations, stone-grind presets, and statistical model improvements are warmly welcome under the **MIT License**.
