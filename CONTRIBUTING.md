# Bidra til GodGlid

[English below](#contributing-to-godglid)

**Du tester ski:** [Lag en sak](https://github.com/percw/Godglid/issues/new) og fortell hva du prøvde, hva som skjedde og hva du ventet. Skriv gjerne på norsk. Saker er åpne for alle, så ikke legg ved navn på utøvere eller lenken til arket ditt.

**Du koder:**

1. Lag en gren og gjør én ting om gangen.
2. Skriv en test i `tests/` når du endrer utregninger, synk eller lagring.
3. Kjør `npm run lint`, `npm test` og `npm run build`.
4. Åpne en pull request, og legg ved et skjermbilde fra mobil hvis noe ser annerledes ut.

**Dette holder vi fast ved:**

- Appen skal være gratis, og en skiløper skal kunne bruke den uten hjelp.
- Den skal virke uten dekning og med votter på.
- Appen dikter aldri opp tall. Det som ikke er målt, står tomt.
- Alle tekster finnes på norsk og engelsk, med `tx('norsk', 'engelsk')`.
- Eksempeldata er oppdiktet. Ekte tester fra andre hører bare hjemme i `src/lib/openTests.ts`, med kilde og en lisens som tillater gjenbruk. Avstander som er regnet ut, merkes som anslag.
- Kolonnene i Google-arket kan bare utvides på slutten, ellers slutter eldre ark å virke.

**Hvor ting ligger:** utregningene er i `src/lib/`, skjermbildene i `components/`, og `App.tsx` binder dem sammen. `src/lib/recommend.ts` velger ski, og `src/lib/workspaceMerge.ts` og `src/lib/googleSheetsService.ts` tar seg av synken.

---

# Contributing to GodGlid

**You test skis:** [Open an issue](https://github.com/percw/Godglid/issues/new) and say what you tried, what happened and what you expected. Issues are public, so leave out athletes' names and the link to your sheet.

**You write code:**

1. Make a branch and do one thing at a time.
2. Add a test in `tests/` when you change calculations, sync or storage.
3. Run `npm run lint`, `npm test` and `npm run build`.
4. Open a pull request, with a phone screenshot if something looks different.

**What we hold on to:**

- The app is free, and a skier can use it without help.
- It works without signal and with mittens on.
- The app never makes up numbers. What was not measured stays empty.
- Every text exists in Norwegian and English, with `tx('Norwegian', 'English')`.
- Sample data is invented. Real tests by others belong only in `src/lib/openTests.ts`, with a source and a licence that allows reuse. Calculated distances are marked as estimates.
- Columns in the Google Sheet are only added at the end, or older sheets stop working.

**Where things are:** calculations are in `src/lib/`, screens in `components/`, and `App.tsx` ties them together. `src/lib/recommend.ts` picks skis, and `src/lib/workspaceMerge.ts` and `src/lib/googleSheetsService.ts` handle sync.
