import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  X,
  Sliders,
  Camera,
  FileSpreadsheet,
  Target,
  Activity,
  GitCompare,
  Printer,
  ShieldCheck,
  Globe,
  Code2,
  Sparkles,
} from 'lucide-react';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { GoogleSignInButton } from './GoogleSignInButton';
import { OpenSourceHub } from './OpenSourceHub';
import { LanguageToggle, useI18n } from '../src/lib/i18n';

interface LandingPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onStartDemo: () => void;
  onGoogleSignIn: () => Promise<void>;
  authLoading: boolean;
  authError: string | null;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onStartDemo,
  onGoogleSignIn,
  authLoading,
  authError,
}) => {
  const { lang } = useI18n();
  const [heroImgErr, setHeroImgErr] = useState(false);
  const [benchImgErr, setBenchImgErr] = useState(false);
  const [baseImgErr, setBaseImgErr] = useState(false);
  const [showOpenSourceModal, setShowOpenSourceModal] = useState(false);

  const comparisonRows = [
    {
      capability: lang === 'no' ? 'Årlig lisenskostnad' : 'Annual License Cost',
      godglid: lang === 'no' ? '0 kr for alltid (MIT Open Source)' : '$0 Forever (MIT Open Source)',
      legacy: lang === 'no' ? '250 000 – 600 000 kr / år' : '$25,000 – $60,000 / yr',
    },
    {
      capability: lang === 'no' ? 'Alt som kreves for å starte' : 'All You Need To Start',
      godglid:
        lang === 'no'
          ? 'Kun din vanlige Google-konto (eget Google-ark)'
          : 'Just a standard Google Account (your own Sheet)',
      legacy: lang === 'no' ? 'Kontrakt, onboarding & leverandørlås' : 'Enterprise contract & vendor lock-in',
    },
    {
      capability: lang === 'no' ? 'Felles testinnsikt (Gi-for-å-få)' : 'Open Community Insights (Give-to-Get)',
      godglid:
        lang === 'no'
          ? 'Del 1 anonymisert test → lås opp voks & slip fra hele nettverket'
          : 'Share 1 anonymized test → unlock network wax & grind winners',
      legacy: lang === 'no' ? 'Isolerte siloer uten fellesskap' : 'Isolated silos, zero shared knowledge',
    },
    {
      capability: lang === 'no' ? 'Valgfri AI (Google · ChatGPT · Claude)' : 'Optional AI (Google · ChatGPT · Claude)',
      godglid:
        lang === 'no'
          ? 'Innebygd Gemini + 1-klikk bro til din egen ChatGPT, Claude eller Gemini'
          : 'Built-in Gemini + 1-click bridge to your own ChatGPT, Claude, or Gemini',
      legacy: lang === 'no' ? 'Manuell inntasting eller dyrt tillegg' : 'Manual entry or paid add-on',
    },
    {
      capability: lang === 'no' ? 'Statistisk glidmotor (2027)' : 'Statistical Glide Engine',
      godglid: 'Empirical Bayes Z-Score + Elo + 6-Factor Kernel',
      legacy: lang === 'no' ? 'Enkle snitt eller lukket svart boks' : 'Basic averages or opaque black box',
    },
    {
      capability: lang === 'no' ? 'Digital tvilling & H2H-sammenligning' : 'Digital Twin Camber & H2H Compare',
      godglid: 'FA / HR / P1 / P2 + Re-grind era isolation + Blind A/B',
      legacy: lang === 'no' ? 'Separat desktop-programvare' : 'Separate hardware desktop app',
    },
    {
      capability: lang === 'no' ? 'Dataeierskap & Åpen SPA' : 'Data Ownership & Pure SPA',
      godglid:
        lang === 'no'
          ? 'MIT åpen kildekode · Google Sheets + CSV/JSON + Offline-kø'
          : 'MIT open source · Google Sheets + CSV/JSON + Offline Queue',
      legacy: lang === 'no' ? 'Proprietær database-innlåsing' : 'Proprietary database lock-in',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B0F17] text-[#0E1726] dark:text-[#F1F5F9]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-[#F7F9FC]/90 dark:bg-[#0B0F17]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Left: Brand Mark */}
          <a href="#" className="flex items-center gap-2.5 shrink-0">
            <Logo size={34} />
            <span className="font-display font-extrabold text-lg tracking-tight text-[#0E1726] dark:text-[#F1F5F9]">
              GodGlid
            </span>
          </a>

          {/* Center: 4 Concise Single-Line Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569] dark:text-[#94A3B8]">
            <a
              href="#capabilities"
              className="hover:text-[#0E1726] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#racelab"
              className="hover:text-[#0E1726] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              2027 Race Lab
            </a>
            <a
              href="#comparison"
              className="hover:text-[#0E1726] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              Free vs Paid
            </a>
            <a
              href="#workflow"
              className="hover:text-[#0E1726] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              Field Workflow
            </a>
          </nav>

          {/* Right: Language + Theme + Single Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <LanguageToggle compact />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} compact />
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="h-9 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'no' ? 'Start med Google' : 'Start with Google'}
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Full-Bleed Editorial Hero */}
        <section className="relative overflow-hidden bg-[#0B0F17]">
          <div className="absolute inset-0">
            {!heroImgErr ? (
              <img
                src="/src/assets/images/hero_nordic_stadium_1797877672538.jpg"
                alt="Nordic cross-country ski stadium groomed tracks at twilight"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgErr(true)}
                className="w-full h-full object-cover object-center opacity-55"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#0B1220] via-[#101C33] to-[#0B0F17]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B0F17]/95 via-[#0B0F17]/75 to-[#0B0F17]/40" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-transparent to-[#0B0F17]/30" />
          </div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-20 sm:py-28 lg:py-32">
            <div className="max-w-3xl space-y-6">
              <p className="text-xs sm:text-sm font-mono uppercase tracking-[0.18em] text-[#00D2FF] font-semibold">
                {lang === 'no'
                  ? 'MIT Åpen Kildekode · Kun Google-konto · Gi-for-å-få Testfellesskap · 0 kr'
                  : 'MIT Open Source · Google Account Only · Give-to-Get Network · $0 Forever'}
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.06] [text-wrap:balance]">
                {lang === 'no'
                  ? 'Verdenscup-skitesting. Åpen kildekode. Alt du trenger er Google.'
                  : 'World Cup Ski Telemetry. Open Source. All You Need Is Google.'}
              </h1>

              <p className="text-base sm:text-lg text-[#CBD5E1] max-w-2xl leading-relaxed">
                {lang === 'no'
                  ? 'Null lisenser på hundretusener av kroner og null serveroppsett. Privat skipark bor i ditt eget Google-ark, mens deling av én anonymisert test låser opp voks- og slipvinnere fra hele ski-Norge og verden.'
                  : 'No $50,000/year licenses and zero server setup. Your private ski park lives in your own Google Sheet, while sharing one anonymized test unlocks winning waxes and grinds across the global community.'}
              </p>

              {authError && (
                <div className="max-w-xl px-4 py-3 rounded-lg bg-red-500/15 border border-red-400/40 text-red-200 text-sm">
                  {authError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <GoogleSignInButton
                  onClick={onGoogleSignIn}
                  loading={authLoading}
                  label={
                    lang === 'no'
                      ? 'Logg inn med Google (Alt som kreves)'
                      : 'Sign in with Google (All You Need)'
                  }
                  className="h-12 px-6 text-sm sm:text-base"
                />

                <button
                  type="button"
                  onClick={onStartDemo}
                  className="h-12 px-6 rounded-xl bg-white/10 hover:bg-white/15 border border-white/25 text-white text-sm sm:text-base font-semibold inline-flex items-center gap-2 backdrop-blur-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'no' ? 'Prøv Demo uten innlogging' : 'Try Instant Demo'}
                  <ArrowRight size={17} />
                </button>

                <button
                  type="button"
                  onClick={() => setShowOpenSourceModal(true)}
                  className="h-12 px-5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-[#CBD5E1] hover:text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Code2 size={16} />
                  {lang === 'no' ? 'Åpen Kildekode & SPA' : 'Open Source & SPA'}
                </button>
              </div>

              <div className="pt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm font-mono text-[#94A3B8]">
                <span>{lang === 'no' ? 'Google-ark = Privat backend' : 'Google Sheet = Private Backend'}</span>
                <span aria-hidden="true">·</span>
                <span>{lang === 'no' ? 'Gi-for-å-få glidnettverk' : 'Give-to-Get Open Network'}</span>
                <span aria-hidden="true">·</span>
                <span>{lang === 'no' ? 'Valgfri AI: Gemini / ChatGPT / Claude' : 'Optional AI: Gemini / ChatGPT / Claude'}</span>
                <span aria-hidden="true">·</span>
                <span>MIT License</span>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Showcase */}
        <section id="capabilities" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#0066FF] dark:text-[#00D2FF] font-semibold">
              Pro-Grade Service Architecture
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
              Every instrument inside a World Cup wax truck, zero subscription walls.
            </h2>
            <p className="text-sm sm:text-base text-[#475569] dark:text-[#94A3B8]">
              Designed for minus-twenty start pens, gloved fingers, and race-morning calls where ten centimeters decides the podium.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Large Visual Feature 1: Wax Truck Field Mode & AI OCR */}
            <div className="lg:col-span-7 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl overflow-hidden flex flex-col">
              <div className="relative h-64 sm:h-72 bg-[#111827] overflow-hidden">
                {!benchImgErr ? (
                  <img
                    src="/src/assets/images/wax_truck_bench_1797877674682.jpg"
                    alt="World Cup wax truck technician bench with brushes and skis"
                    referrerPolicy="no-referrer"
                    onError={() => setBenchImgErr(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#0F172A] to-[#1E293B]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17]/80 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-white">
                  <span className="font-mono text-xs uppercase tracking-wider text-[#00D2FF] font-semibold">
                    Field Mode + AI OCR
                  </span>
                  <span className="font-mono text-xs text-[#CBD5E1]">
                    ≥48px Glove Targets
                  </span>
                </div>
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <h3 className="font-display text-xl font-bold">
                    Log a 12-pair glide test in seconds—or scan your clipboard sheet.
                  </h3>
                  <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    Tap-to-rank controls with ±5 cm steppers, 2/4/8/16 knockout brackets, live GPS weather from Open-Meteo, and server-side AI OCR that digitizes handwritten wax sheets directly into structured sessions.
                  </p>
                </div>
                <div className="pt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1.5">
                    <Camera size={13} className="text-[#0066FF] dark:text-[#00D2FF]" /> Multi-table OCR
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Sliders size={13} className="text-[#0066FF] dark:text-[#00D2FF]" /> Glide, Kick &amp; Product Protocols
                  </span>
                </div>
              </div>
            </div>

            {/* Large Visual Feature 2: Digital Twin Camber DNA & H2H */}
            <div className="lg:col-span-5 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl overflow-hidden flex flex-col">
              <div className="relative h-64 sm:h-72 bg-[#111827] overflow-hidden">
                {!baseImgErr ? (
                  <img
                    src="/src/assets/images/ski_base_grind_1797877673667.jpg"
                    alt="Macro view of precision stone-ground racing ski base structure"
                    referrerPolicy="no-referrer"
                    onError={() => setBaseImgErr(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#0F172A] to-[#1E293B]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17]/80 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-white">
                  <span className="font-mono text-xs uppercase tracking-wider text-[#00D2FF] font-semibold">
                    Digital Twin &amp; H2H
                  </span>
                  <span className="font-mono text-xs text-[#CBD5E1]">
                    FA · HR · P1 · P2
                  </span>
                </div>
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <h3 className="font-display text-xl font-bold">
                    Camber curve digital twins &amp; direct head-to-head comparison.
                  </h3>
                  <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    Visualize stiffness (FA), half-gap camber height (HR), and pressure zones (P1/P2) alongside stone grind history. Overlay 2–3 pairs head-to-head on shared test heats.
                  </p>
                </div>
                <div className="pt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1.5">
                    <GitCompare size={13} className="text-[#0066FF] dark:text-[#00D2FF]" /> Shared-heat Win/Loss &amp; cm delta
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom 3 Precision Cards */}
            <div
              id="racelab"
              className="lg:col-span-4 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6 space-y-3"
            >
              <div className="w-10 h-10 rounded-xl bg-[#0066FF]/10 dark:bg-[#00D2FF]/10 text-[#0066FF] dark:text-[#00D2FF] flex items-center justify-center">
                <Target size={20} />
              </div>
              <h3 className="font-display text-lg font-bold">Unified 2027 Race Lab</h3>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                Pre-configured for <strong>Falun 2027 (Lugnet Stadium, 190m)</strong> plus Holmenkollen, Ruka, Lillehammer, Davos, Toblach, Val di Fiemme, and Canmore. Rank skis, stone grinds, or fluor-free toppings in one engine.
              </p>
            </div>

            <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#059669]/10 dark:bg-[#10B981]/10 text-[#059669] dark:text-[#10B981] flex items-center justify-center">
                <Activity size={20} />
              </div>
              <h3 className="font-display text-lg font-bold">Empirical Bayes &amp; Elo Math</h3>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                No fragile raw averages. Every ranking combines Empirical Bayes shrunken Z-Scores, chronological pairwise Elo, exponential recency decay, and Gaussian kernels across temp, humidity, grain, and track state.
              </p>
            </div>

            <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#D97706]/10 dark:bg-[#F59E0B]/10 text-[#D97706] dark:text-[#F59E0B] flex items-center justify-center">
                <Printer size={20} />
              </div>
              <h3 className="font-display text-lg font-bold">Printable Briefs &amp; Cloud Sync</h3>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                Print crisp Race-Day Wax Cabin Briefs straight from the Race Lab, invite multiple technicians via 6-character team codes, and back up your entire database to JSON or CSV anytime.
              </p>
            </div>
          </div>
        </section>

        {/* Transparent Free vs Paid Comparison Matrix */}
        <section
          id="comparison"
          className="border-y border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#059669] dark:text-[#10B981] font-semibold">
                Transparent Market Comparison
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                $0 Forever vs. Legacy $50,000/yr Paid Systems.
              </h2>
              <p className="text-sm sm:text-base text-[#475569] dark:text-[#94A3B8]">
                Fast skis should be earned by testing discipline and wax craft, not budget monopolies.
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#1E293B]">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="bg-[#F7F9FC] dark:bg-[#161F30] border-b border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                    <th className="py-4 px-5 font-semibold">Capability</th>
                    <th className="py-4 px-5 font-bold text-[#0066FF] dark:text-[#00D2FF]">
                      GodGlid (2027)
                    </th>
                    <th className="py-4 px-5 font-semibold">Legacy Paid Systems</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] text-sm">
                  {comparisonRows.map((row) => (
                    <tr
                      key={row.capability}
                      className="hover:bg-[#F7F9FC]/60 dark:hover:bg-[#161F30]/60 transition-colors"
                    >
                      <td className="py-4 px-5 font-semibold text-[#0E1726] dark:text-[#F1F5F9]">
                        {row.capability}
                      </td>
                      <td className="py-4 px-5 font-medium text-[#0E1726] dark:text-[#F1F5F9]">
                        <span className="inline-flex items-start gap-2">
                          <Check
                            size={16}
                            className="text-[#059669] dark:text-[#10B981] shrink-0 mt-0.5"
                          />
                          <span>{row.godglid}</span>
                        </span>
                      </td>
                      <td className="py-4 px-5 text-[#475569] dark:text-[#94A3B8]">
                        <span className="inline-flex items-start gap-2">
                          <X size={16} className="text-[#94A3B8] shrink-0 mt-0.5" />
                          <span>{row.legacy}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Field Workflow Steps */}
        <section id="workflow" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-xl space-y-3">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#0066FF] dark:text-[#00D2FF] font-semibold">
                Built For The Start Pen
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                From test hill to race call in three steps.
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
              <ShieldCheck size={16} className="text-[#059669] dark:text-[#10B981]" />
              Private team workspaces · Dual Daylight Snow &amp; Wax Truck themes
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '01',
                title: 'Catalog Your Ski Park',
                body: 'Import CSVs or add pairs with stone grind, construction, and FA/HR/P1/P2 camber specs. Track every athlete fleet from one synced ledger.',
              },
              {
                num: '02',
                title: 'Test & Scan On Snow',
                body: 'Log glide heats, kick tests, knockout brackets, or fluor-free topping comparisons in Glove Mode—or snap a photo of your handwritten sheet.',
              },
              {
                num: '03',
                title: 'Call The Race Pair',
                body: 'Dial in Falun 2027 or any custom venue forecast. Inspect Empirical Bayes fit scores, compare top finalists head-to-head, and print the brief.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6 space-y-3"
              >
                <span className="font-mono text-xs font-bold text-[#0066FF] dark:text-[#00D2FF]">
                  {step.num}
                </span>
                <h3 className="font-display text-lg font-bold">{step.title}</h3>
                <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <Logo size={28} />
              <span className="font-display font-extrabold text-base">GodGlid</span>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              Free-forever Nordic ski testing &amp; 2027 race telemetry. Own your data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowOpenSourceModal(true)}
              className="h-10 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/50 text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Code2 size={15} />
              {lang === 'no' ? 'Åpen Kildekode (MIT)' : 'Open Source (MIT)'}
            </button>
            <button
              type="button"
              onClick={onStartDemo}
              className="h-10 px-5 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              {lang === 'no' ? 'Prøv Demo' : 'Try Instant Demo'}
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={authLoading}
              className="h-10 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/50 dark:hover:border-[#00D2FF]/50 text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Globe size={15} />
              {lang === 'no' ? 'Logg inn med Google' : 'Sign In with Google'}
            </button>
          </div>
        </div>
      </footer>

      {showOpenSourceModal && (
        <OpenSourceHub asModal onClose={() => setShowOpenSourceModal(false)} />
      )}
    </div>
  );
};
