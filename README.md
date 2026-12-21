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
npm ci
npm run dev
```

App runs on `http://localhost:3000`. Requires Node 24.12 or newer. Run `npm test` before opening a pull request.

---

## Pure Static SPA Deployment (GitHub Pages / Netlify / Vercel)

GodGlid builds cleanly to a static `dist/` folder with **zero required backend server**:

```bash
npm run build
```

Deploy the generated `dist/` folder to **GitHub Pages**, **Cloudflare Pages**, **Netlify**, or **Vercel**:

The hosted version runs on Vercel, which builds every push to `main` using `vercel.json`. Each host's domain must be listed under **Firebase Authentication > Settings > Authorized domains**, or sign-in fails.

Google access uses the `drive.file` scope, so GodGlid only sees sheets it created or the user picked. In the Google Cloud project behind your Firebase app:

- Enable the **Google Sheets API**, the **Google Drive API** (finds the user's existing sheet) and the **Google Picker API**.
- If the API key in `firebase-applet-config.json` is restricted, allow the Picker API and add your domain and `https://docs.google.com/*` as websites. Keep the APIs that Firebase needs.
- Add `https://www.googleapis.com/auth/drive.file` under the consent screen's data access, and set the app to **In production**.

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

One row per test result: a session with eight pairs takes eight rows that share `session_id`.

| Tab Name | Columns |
| --- | --- |
| `GodGlid_Config` | `key`, `value` (rows: `team_name`, `created_at`, `wax_inventory_json`, `race_bags_json`) |
| `GodGlid_Athletes` | `id`, `name`, `avatar_initials`, `team` |
| `GodGlid_Testers` | `id`, `name`, `initials` |
| `GodGlid_Skis` | `id`, `nickname`, `owner_id`, `brand`, `model`, `technique`, `construction`, `grind`, `structure`, `fa`, `hr`, `p1`, `p2`, `is_active`, `created_at`, `current_grind_since`, `grind_history_json` |
| `GodGlid_Sessions` | `session_id`, `date`, `location`, `session_type`, `product_category`, `test_mode`, `protocol`, `tester_name`, `air_temp`, `snow_temp`, `humidity`, `snow_type`, `grain_shape`, `track_state`, `notes`, `result_id`, `rank`, `ski_id`, `product_name`, `bib`, `diff_cm`, `grind`, `structure`, `is_race_pair`, `feeling`, `kick_score`, `glide_score`, `is_blind_test`, `blind_code`, `kick_base`, `kick_middle`, `kick_top` |

GodGlid also writes `GodGlid_Oversikt`, a first tab with one line per active pair: glide tests, wins, average gap, grip score and last test date. It is rebuilt after every sync, so edits there are overwritten.

Columns are found by position. Keep the header row and the column order in the other tabs; rows can be sorted and values edited freely.

Sync compares three versions: the sheet as it was last read, this device, and the sheet now. Only your own changes are written on top of teammates' rows. If both sides changed the same record, yours is kept and the app names the record.

---

## Contributing

Pull requests, Norwegian/international translations, and statistical model improvements are warmly welcome under the **MIT License**.
