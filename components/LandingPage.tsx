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
import heroImage from '../src/assets/images/hero_nordic_stadium.webp';
import baseImage from '../src/assets/images/ski_base_grind.webp';
import type { GoogleProblem } from '../src/lib/googleErrors';
import { GoogleProblemText } from './GoogleProblemText';
import benchImage from '../src/assets/images/wax_truck_bench.webp';

interface LandingPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onStartDemo: () => void;
  onStartLocal: () => void;
  hasLocalData: boolean;
  onGoogleSignIn: () => Promise<void>;
  authLoading: boolean;
  authError: GoogleProblem | null;
  /** Opened from a teammate's invite link. */
  isInvited: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onStartDemo,
  onStartLocal,
  hasLocalData,
  onGoogleSignIn,
  authLoading,
  authError,
  isInvited,
}) => {
  const { lang, tx } = useI18n();
  const [heroImgErr, setHeroImgErr] = useState(false);
  const [benchImgErr, setBenchImgErr] = useState(false);
  const [baseImgErr, setBaseImgErr] = useState(false);
  const [showOpenSourceModal, setShowOpenSourceModal] = useState(false);

  const comparisonRows = [
    {
      capability: lang === 'no' ? 'Årlig lisenskostnad' : 'Annual License Cost',
      godglid: lang === 'no' ? '0 kr for alltid (MIT Open Source)' : '$0 Forever (MIT Open Source)',
      legacy: tx('Lisens eller abonnement', 'License or subscription'),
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
              {tx('Funksjoner', 'Features')}
            </a>
            <a
              href="#racelab"
              className="hover:text-[#0E1726] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              {tx('Rennlab 2027', '2027 Race Lab')}
            </a>
            <a
              href="#comparison"
              className="hover:text-[#0E1726] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              {tx('Gratis eller betalt', 'Free vs Paid')}
            </a>
            <a
              href="#workflow"
              className="hover:text-[#0E1726] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              {tx('Slik virker det', 'How it works')}
            </a>
          </nav>

          {/* Right: Language + Theme + Single Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <LanguageToggle compact />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} compact />
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="hidden sm:inline-flex h-9 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs sm:text-sm font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                src={heroImage}
                alt={tx('Oppkjørte løyper på et skistadion i skumringen', 'Nordic cross-country ski stadium groomed tracks at twilight')}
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
                  ? 'Gratis · Åpen kildekode · Ingen konto for å starte'
                  : 'Free · Open source · No account to start'}
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.06] [text-wrap:balance]">
                {lang === 'no'
                  ? 'Test ski som et verdenscuplag. Gratis.'
                  : 'Test skis like a World Cup team. Free.'}
              </h1>

              <p className="text-base sm:text-lg text-[#CBD5E1] max-w-2xl leading-relaxed">
                {lang === 'no'
                  ? 'Logg glid, feste og struktur på mobilen og finn ut hvilke ski som er raskest i dagens føre. Start på denne enheten, og koble til ditt eget Google-ark når du vil dele med teamet.'
                  : 'Log glide, kick and structure on your phone and find the fastest skis for today\'s conditions. Start on this device, then connect your own Google Sheet when you want to share with your team.'}
              </p>

              {isInvited && (
                <div className="max-w-xl px-4 py-3 rounded-lg bg-[#059669]/25 border border-[#34D399]/50 text-white text-sm">
                  {tx(
                    'Du er invitert til et felles Google-ark. Logg inn med Google for å bli med.',
                    'You are invited to a shared Google Sheet. Sign in with Google to join.'
                  )}
                </div>
              )}

              {authError && (
                <div className="max-w-xl px-4 py-3 rounded-lg bg-red-500/15 border border-red-400/40 text-red-200 text-sm">
                  <GoogleProblemText problem={authError} />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onStartLocal}
                  className="h-12 px-6 rounded-xl bg-[#00D2FF] hover:bg-[#33DBFF] text-[#0B0F17] text-sm sm:text-base font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {hasLocalData
                    ? tx('Fortsett der du slapp', 'Continue where you left off')
                    : tx('Start uten konto', 'Start without an account')}
                  <ArrowRight size={17} />
                </button>
                <GoogleSignInButton
                  onClick={onGoogleSignIn}
                  loading={authLoading}
                  label={
                    lang === 'no'
                      ? 'Logg inn med Google'
                      : 'Sign in with Google'
                  }
                  className={`h-12 px-6 text-sm sm:text-base ${isInvited ? 'order-first' : ''}`}
                />

                <button
                  type="button"
                  onClick={onStartDemo}
                  className="h-12 px-6 rounded-xl bg-white/10 hover:bg-white/15 border border-white/25 text-white text-sm sm:text-base font-semibold inline-flex items-center gap-2 backdrop-blur-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'no' ? 'Se demo med testdata' : 'See the demo'}
                  <ArrowRight size={17} />
                </button>
              </div>

              <div className="pt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm font-mono text-[#94A3B8]">
                <span>{lang === 'no' ? 'Dataene ligger i ditt eget Google-ark' : 'Your data lives in your own Google Sheet'}</span>
                <span aria-hidden="true">·</span>
                <span>{lang === 'no' ? 'Del en test og se andres' : 'Share a test and see others'}</span>
                <span aria-hidden="true">·</span>
                <span>{lang === 'no' ? 'Bruk din egen AI om du vil' : 'Use your own AI if you like'}</span>
                <span aria-hidden="true">·</span>
                <span>{tx('MIT-lisens', 'MIT License')}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Showcase */}
        <section id="capabilities" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#0066FF] dark:text-[#00D2FF] font-semibold">
              {tx('Hele testjobben på ett sted', 'The whole testing job in one place')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
              {tx('Alt du trenger i smørebua, uten abonnement.', 'Everything you need in the wax cabin, no subscription.')}
            </h2>
            <p className="text-sm sm:text-base text-[#475569] dark:text-[#94A3B8]">
              {tx('Laget for minus tjue, votter på hendene og valget av renn-ski på konkurransedagen.', 'Made for minus twenty, gloved hands and choosing the race pair on the morning.')}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Large Visual Feature 1: Wax Truck Field Mode & AI OCR */}
            <div className="lg:col-span-7 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl overflow-hidden flex flex-col">
              <div className="relative h-64 sm:h-72 bg-[#111827] overflow-hidden">
                {!benchImgErr ? (
                  <img
                    src={benchImage}
                    loading="lazy"
                    alt={tx('Smørebenk med børster og ski', 'Wax bench with brushes and skis')}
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
                    {tx('Testlogg ute i løypa', 'Logging on snow')}
                  </span>
                  <span className="font-mono text-xs text-[#CBD5E1]">
                    {tx('Vottemodus', 'Glove mode')}
                  </span>
                </div>
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <h3 className="font-display text-xl font-bold">
                    {tx('Logg glid, feste og struktur, eller les inn testarket fra papir.', 'Log glide, kick and structure, or read in your paper test sheet.')}
                  </h3>
                  <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    {tx('Ranger med ett trykk, juster med ±5 cm, kjør utslagstest med 2, 4 eller 8 par og hent lufttemperatur der du står. Håndskrevne ark leses med din egen ChatGPT, Claude eller Gemini.', 'Rank with a tap, adjust by ±5 cm, run 2, 4 or 8 pair knockouts and load the air temperature where you stand. Handwritten sheets are read with your own ChatGPT, Claude or Gemini.')}
                  </p>
                </div>
                <div className="pt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1.5">
                    <Camera size={13} className="text-[#0066FF] dark:text-[#00D2FF]" /> {tx('Les testark fra bilde', 'Read test sheets from a photo')}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Sliders size={13} className="text-[#0066FF] dark:text-[#00D2FF]" /> {tx('Glid, feste og produkt', 'Glide, kick and product')}
                  </span>
                </div>
              </div>
            </div>

            {/* Large Visual Feature 2: Digital Twin Camber DNA & H2H */}
            <div className="lg:col-span-5 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl overflow-hidden flex flex-col">
              <div className="relative h-64 sm:h-72 bg-[#111827] overflow-hidden">
                {!baseImgErr ? (
                  <img
                    src={baseImage}
                    loading="lazy"
                    alt={tx('Nærbilde av strukturen i en skisåle', 'Macro view of precision stone-ground racing ski base structure')}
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
                    {tx('Skiprofil og sammenligning', 'Ski profile and comparison')}
                  </span>
                  <span className="font-mono text-xs text-[#CBD5E1]">
                    FA · HR · P1 · P2
                  </span>
                </div>
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <h3 className="font-display text-xl font-bold">
                    {tx('Se spennkurven og sett to par opp mot hverandre.', 'See the camber curve and put two pairs head to head.')}
                  </h3>
                  <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    {tx('Stivhet (FA), spennhøyde (HR) og trykksoner (P1/P2) sammen med sliphistorikken. Sammenlign to eller tre par på testene de har kjørt sammen.', 'Stiffness (FA), camber height (HR) and pressure zones (P1/P2) next to the grind history. Compare two or three pairs on the tests they shared.')}
                  </p>
                </div>
                <div className="pt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1.5">
                    <GitCompare size={13} className="text-[#0066FF] dark:text-[#00D2FF]" /> {tx('Seire og cm i felles tester', 'Wins and cm in shared tests')}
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
              <h3 className="font-display text-lg font-bold">{tx('Rennlab for 2027', '2027 Race Lab')}</h3>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                {tx(
                  'Ferdig oppsett for VM i Falun 2027, Holmenkollen, Ruka, Lillehammer, Davos, Toblach, Val di Fiemme og Canmore. Ranger ski, slip eller smøring etter været som er meldt.',
                  'Ready for the Falun 2027 World Championships, Holmenkollen, Ruka, Lillehammer, Davos, Toblach, Val di Fiemme and Canmore. Rank skis, grinds or wax for the forecast weather.'
                )}
              </p>
            </div>

            <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#059669]/10 dark:bg-[#10B981]/10 text-[#059669] dark:text-[#10B981] flex items-center justify-center">
                <Activity size={20} />
              </div>
              <h3 className="font-display text-lg font-bold">{tx('Rangering som tåler få tester', 'Rankings that handle few tests')}</h3>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                {tx('Ett heldig drag gir ikke førsteplass. Tester i likt føre og nyere tester teller mest, og par med få tester trekkes mot midten.', 'One lucky run does not win. Tests in similar conditions and recent tests count most, and pairs with few tests are pulled toward the middle.')}
              </p>
            </div>

            <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#D97706]/10 dark:bg-[#F59E0B]/10 text-[#D97706] dark:text-[#F59E0B] flex items-center justify-center">
                <Printer size={20} />
              </div>
              <h3 className="font-display text-lg font-bold">{tx('Utskrift og sikkerhetskopi', 'Print and back up')}</h3>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                {tx('Skriv ut planen for renndagen, del Google-arket med resten av teamet og eksporter alt til JSON eller CSV når du vil.', 'Print the race-day plan, share the Google Sheet with your team and export everything to JSON or CSV whenever you want.')}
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
                {tx('Hva det koster', 'What it costs')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                {tx('Gratis, åpen kildekode og dine egne data.', 'Free, open source and your own data.')}
              </h2>
              <p className="text-sm sm:text-base text-[#475569] dark:text-[#94A3B8]">
                {tx('Raske ski skal komme av god testing, ikke av stort budsjett.', 'Fast skis should come from good testing, not a big budget.')}
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#1E293B]">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="bg-[#F7F9FC] dark:bg-[#161F30] border-b border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                    <th className="py-4 px-5 font-semibold">{tx('Hva', 'What')}</th>
                    <th className="py-4 px-5 font-bold text-[#0066FF] dark:text-[#00D2FF]">
                      GodGlid (2027)
                    </th>
                    <th className="py-4 px-5 font-semibold">{tx('Betalte systemer', 'Paid systems')}</th>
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
                {tx('Fra testbakke til start', 'From test hill to start line')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                {tx('Tre steg til riktig par på renndagen.', 'Three steps to the right pair on race day.')}
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
              <ShieldCheck size={16} className="text-[#059669] dark:text-[#10B981]" />
              {tx('Dataene ligger i ditt eget Google-ark', 'Your data stays in your own Google Sheet')}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '01',
                title: tx('Legg inn skiene', 'Add your skis'),
                body: tx('Importer fra CSV eller legg inn par med slip, konstruksjon og spennmål.', 'Import a CSV or add pairs with grind, construction and camber numbers.'),
              },
              {
                num: '02',
                title: tx('Test på snø', 'Test on snow'),
                body: tx('Logg glid, feste, struktur og smøring. Det virker også uten dekning.', 'Log glide, kick, structure and wax. It also works without signal.'),
              },
              {
                num: '03',
                title: tx('Velg renn-ski', 'Choose the race pair'),
                body: tx('Hent værvarselet for arenaen, sammenlign de beste parene og skriv ut planen.', 'Load the venue forecast, compare the best pairs and print the plan.'),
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
              {tx('Gratis skitesting. Du eier dataene dine.', 'Free ski testing. You own your data.')}{' '}
              <a href="./privacy.html" className="underline">
                {tx('Personvern', 'Privacy')}
              </a>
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
