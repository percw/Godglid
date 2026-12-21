import React, { useState } from 'react';
import {
  Code2,
  ShieldCheck,
  FileSpreadsheet,
  Globe,
  Sparkles,
  Copy,
  Check,
  Terminal,
  Scale,
  X,
} from 'lucide-react';
import { AiProviderId } from '../types';
import {
  AI_PROVIDERS,
  getPreferredAiProvider,
  setPreferredAiProvider,
} from '../src/lib/aiBridgeService';
import { useI18n } from '../src/lib/i18n';
import { Card } from './Card';

interface OpenSourceHubProps {
  asModal?: boolean;
  onClose?: () => void;
  onOpenAiBridge?: () => void;
}

const SHEET_SCHEMA_ROWS = [
  {
    tab: 'GodGlid_Config',
    cols: 'team_id, team_name, wax_inventory_json, race_bags_json, updated_at',
  },
  {
    tab: 'GodGlid_Athletes',
    cols: 'id, name, avatar_initials, team',
  },
  {
    tab: 'GodGlid_Testers',
    cols: 'id, name, initials',
  },
  {
    tab: 'GodGlid_Skis',
    cols: 'id, nickname, owner_id, brand, model, technique, construction, grind, structure, is_active, fa, hr, p1, p2, current_grind_since, grind_history_json',
  },
  {
    tab: 'GodGlid_Sessions',
    cols: 'id, date, location, session_type, product_category, test_mode, protocol, air_temp, snow_temp, humidity, snow_type, grain_shape, track_state, is_blind_test, results_json',
  },
];

export const OpenSourceHub: React.FC<OpenSourceHubProps> = ({
  asModal = false,
  onClose,
  onOpenAiBridge,
}) => {
  const { lang, tx } = useI18n();
  const [preferredAi, setPreferredAi] = useState<AiProviderId>(() => getPreferredAiProvider());
  const [copiedCmd, setCopiedCmd] = useState(false);

  const deploySnippet = `git clone https://github.com/godglid/godglid-spa.git
cd godglid-spa
npm install
npm run build   # Deploy dist/ to GitHub Pages, Netlify, or Vercel`;

  const handleCopyCmd = () => {
    navigator.clipboard?.writeText(deploySnippet);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  const handleSelectAi = (id: AiProviderId) => {
    setPreferredAi(id);
    setPreferredAiProvider(id);
  };

  const content = (
    <div className="space-y-6">
      {/* Architecture & License Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] space-y-2">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
            <Scale size={16} className="text-[#059669] dark:text-[#10B981]" />
            {lang === 'no' ? 'MIT Open Source-lisens' : 'MIT Open Source License'}
          </div>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            {lang === 'no'
              ? '100 % gratis for alltid for alle klubber, kretser, skigymnas og landslag. Fork, tilpass eller drift din egen statiske kopi fritt.'
              : '100% free forever for every club, academy, and national team. Fork, inspect, or host your own static copy freely.'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] space-y-2">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
            <FileSpreadsheet size={16} className="text-[#0066FF] dark:text-[#00D2FF]" />
            {lang === 'no' ? 'Kun Google-konto kreves' : 'Google Account Only'}
          </div>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            {lang === 'no'
              ? 'Ingen egen database-konto, ingen abonnement, ingen innlåsing. Ditt private Google-ark + felles Gi-for-å-få glidnettverk bruker samme Google-innlogging.'
              : 'No database server setup, no subscriptions, zero lock-in. Your private Google Sheet + shared Give-to-Get network run on one Google sign-in.'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] space-y-2">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
            <ShieldCheck size={16} className="text-[#059669] dark:text-[#10B981]" />
            {lang === 'no' ? 'Garanti mot hemmelighetslekkasje' : 'Zero-Secret Privacy Guarantee'}
          </div>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            {lang === 'no'
              ? 'Skipark, ski-ID-er, utøvernavn og kurver forlater aldri ditt Google-ark. Kun anonymisert voks/slip og cm-marginer deles når du selv velger det.'
              : 'Ski IDs, athlete names, and camber curves never leave your Google Sheet. Only anonymized wax, grind, and cm deltas are shared when you opt in.'}
          </p>
        </div>
      </div>

      {/* Preferred Multi-AI Provider Selector */}
      <Card
        title={
          lang === 'no'
            ? 'Valgfri AI-leverandør (Google · ChatGPT · Anthropic)'
            : 'Optional AI Provider (Google · ChatGPT · Anthropic)'
        }
        subtitle={
          lang === 'no'
            ? 'AI er helt frivillig. Velg din foretrukne konto uten manuelle API-nøkler.'
            : 'AI is strictly optional. Pick your preferred account with zero manual API keys.'
        }
        action={
          onOpenAiBridge && (
            <button
              type="button"
              onClick={onOpenAiBridge}
              className="h-8 px-3 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={13} />
              {lang === 'no' ? 'Åpne AI-bro' : 'Open AI Bridge'}
            </button>
          )
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(['gemini', 'chatgpt', 'claude'] as AiProviderId[]).map((id) => {
            const p = AI_PROVIDERS[id];
            const active = preferredAi === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectAi(id)}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0066FF]/10 dark:bg-[#00D2FF]/10 border-[#0066FF] dark:border-[#00D2FF]'
                    : 'bg-[#F7F9FC] dark:bg-[#161F30] border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-sm">{p.name}</span>
                  {active && (
                    <span className="text-[10px] font-mono font-bold text-[#0066FF] dark:text-[#00D2FF]">
                      {lang === 'no' ? 'VALGT' : 'ACTIVE'}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-1 leading-relaxed">
                  {lang === 'no' ? p.descriptionNo : p.descriptionEn}
                </p>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Open Google Sheets Data Schema + Pure SPA Deploy Guide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <Card
            title={lang === 'no' ? 'Åpent Google Sheets-dataskjema' : 'Open Google Sheets Data Schema'}
            subtitle={
              lang === 'no'
                ? '100 % lesbare regnearkfaner — eksporter, del eller rediger direkte i Google Sheets'
                : '100% human-readable spreadsheet tabs — inspect, edit, or export directly in Google Sheets'
            }
            noPadding
          >
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] text-xs">
              {SHEET_SCHEMA_ROWS.map((row) => (
                <div key={row.tab} className="px-4 py-3 space-y-1">
                  <div className="font-mono font-bold text-[#0066FF] dark:text-[#00D2FF]">
                    {row.tab}
                  </div>
                  <div className="font-mono text-[11px] text-[#475569] dark:text-[#94A3B8] break-words">
                    {row.cols}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card
            title={lang === 'no' ? '1-klikk Statisk SPA-drift' : 'Pure Static SPA Deployment'}
            subtitle={
              lang === 'no'
                ? 'Bygges til ren statisk HTML/JS — null serverkostnad'
                : 'Builds to pure static assets — zero server cost'
            }
            action={
              <button
                type="button"
                onClick={handleCopyCmd}
                className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedCmd ? (
                  <>
                    <Check size={12} className="text-[#059669]" /> {lang === 'no' ? 'Kopiert' : 'Copied'}
                  </>
                ) : (
                  <>
                    <Copy size={12} /> {lang === 'no' ? 'Kopier' : 'Copy'}
                  </>
                )}
              </button>
            }
          >
            <div className="space-y-3">
              <pre className="p-3 rounded-xl bg-[#0B0F17] text-[#E2E8F0] text-[11px] font-mono overflow-x-auto leading-relaxed">
                {deploySnippet}
              </pre>
              <div className="space-y-1.5 text-xs text-[#475569] dark:text-[#94A3B8]">
                <div className="flex items-center gap-2">
                  <Terminal size={13} className="text-[#059669] dark:text-[#10B981] shrink-0" />
                  <span>
                    {lang === 'no'
                      ? 'Kompatibel med GitHub Pages, Cloudflare Pages, Netlify & Vercel.'
                      : 'Ready for GitHub Pages, Cloudflare Pages, Netlify & Vercel.'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Globe size={13} className="text-[#0066FF] dark:text-[#00D2FF] shrink-0" />
                  <span>
                    {lang === 'no'
                      ? 'Offline-kø, Open-Meteo vær, QR, CSV og 1-klikk AI-bro kjører 100 % i nettleseren.'
                      : 'Offline queue, Open-Meteo weather, QR, CSV, and 1-click AI Bridge run 100% client-side.'}
                  </span>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );

  if (!asModal) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Code2 size={18} className="text-[#0066FF] dark:text-[#00D2FF]" />
          <h2 className="font-display text-lg font-extrabold tracking-tight">
            {lang === 'no'
              ? 'Åpen Kildekode (MIT) & Personvern'
              : 'Open Source (MIT) & Architecture'}
          </h2>
        </div>
        {content}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 px-6 py-4 bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Code2 size={20} className="text-[#0066FF] dark:text-[#00D2FF]" />
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-tight">
                {lang === 'no'
                  ? 'GodGlid Open Source · MIT · Kun Google-konto'
                  : 'GodGlid Open Source · MIT · Google Account Only'}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {lang === 'no'
                  ? 'Ren SPA-arkitektur uten innlåsing eller API-nøkler.'
                  : 'Pure SPA architecture with zero vendor lock-in or manual API keys.'}
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="h-9 w-9 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
              aria-label={tx('Lukk', 'Close')}
            >
              <X size={18} />
            </button>
          )}
        </div>
        <div className="p-6">{content}</div>
      </div>
    </div>
  );
};
