import React, { useMemo, useState } from 'react';
import {
  X,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  ArrowDownToLine,
  ShieldCheck,
} from 'lucide-react';
import { AiProviderId } from '../types';
import {
  AI_PROVIDERS,
  getPreferredAiProvider,
  parseAiSheetResponse,
  ParsedAiSheetResult,
  setPreferredAiProvider,
} from '../src/lib/aiBridgeService';
import { useI18n } from '../src/lib/i18n';

interface AiBridgeModalProps {
  mode: 'ocr' | 'strategy';
  promptText: string;
  title?: string;
  onClose: () => void;
  onImportParsedSheet?: (result: ParsedAiSheetResult) => void;
}

export const AiBridgeModal: React.FC<AiBridgeModalProps> = ({
  mode,
  promptText,
  title,
  onClose,
  onImportParsedSheet,
}) => {
  const { lang, tx } = useI18n();
  const [provider, setProvider] = useState<AiProviderId>(() => getPreferredAiProvider());
  const [copied, setCopied] = useState(false);
  const [pastedReply, setPastedReply] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);

  const activeInfo = AI_PROVIDERS[provider];

  const handleSelectProvider = (next: AiProviderId) => {
    setProvider(next);
    setPreferredAiProvider(next);
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard API blocked
      setCopied(false);
    }
  };

  const handleParseAndImport = () => {
    setParseError(null);
    try {
      const parsed = parseAiSheetResponse(pastedReply);
      onImportParsedSheet?.(parsed);
      onClose();
    } catch (err: any) {
      setParseError(err?.message || tx('Klarte ikke å lese svaret. Kopier hele svaret og prøv igjen.', 'Could not read the answer. Copy all of it and try again.'));
    }
  };

  const providerList = useMemo(
    () => [AI_PROVIDERS.gemini, AI_PROVIDERS.chatgpt, AI_PROVIDERS.claude],
    []
  );

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 px-6 py-4 bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold tracking-tight flex items-center gap-2">
              <Sparkles size={18} className="text-[#0066FF] dark:text-[#00D2FF] shrink-0" />
              {title ||
                (mode === 'ocr'
                  ? lang === 'no'
                    ? '1-klikk AI-bro for testark-skanning'
                    : '1-Click AI Bridge for Test Sheet OCR'
                  : lang === 'no'
                  ? '1-klikk AI-bro for 2027 Rennbrief'
                  : '1-Click AI Bridge for 2027 Race Brief')}
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-0.5">
              {lang === 'no'
                ? 'Bruk din egen innloggede Google Gemini, ChatGPT eller Anthropic Claude — helt uten API-nøkler.'
                : 'Use your own logged-in Google Gemini, ChatGPT, or Anthropic Claude account — zero API keys needed.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
            aria-label={tx('Lukk', 'Close')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Provider Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
              {lang === 'no'
                ? '1. Velg din AI-konto (Google, OpenAI eller Anthropic)'
                : '1. Choose Your AI Account (Google, OpenAI, or Anthropic)'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {providerList.map((p) => {
                const active = provider === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProvider(p.id)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0066FF]/10 dark:bg-[#00D2FF]/10 border-[#0066FF] dark:border-[#00D2FF]'
                        : 'bg-[#F7F9FC] dark:bg-[#161F30] border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/40'
                    }`}
                  >
                    <div className="font-display font-bold text-sm">{p.name}</div>
                    <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] mt-0.5">
                      {p.company}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              {lang === 'no' ? activeInfo.descriptionNo : activeInfo.descriptionEn}
            </p>
          </div>

          {/* Step 2: Copy Prompt & Launch Provider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                {lang === 'no'
                  ? `2. Kopier ferdig prompt og åpne ${activeInfo.name}`
                  : `2. Copy Structured Prompt & Open ${activeInfo.name}`}
              </label>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="h-8 px-3 rounded-lg bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check size={13} /> {lang === 'no' ? 'Kopiert!' : 'Copied!'}
                  </>
                ) : (
                  <>
                    <Copy size={13} /> {lang === 'no' ? 'Kopier prompt' : 'Copy Prompt'}
                  </>
                )}
              </button>
            </div>

            <pre className="p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-[11px] font-mono text-[#0E1726] dark:text-[#CBD5E1] max-h-44 overflow-y-auto whitespace-pre-wrap leading-relaxed">
              {promptText}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[#475569] dark:text-[#94A3B8] inline-flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-[#059669] dark:text-[#10B981]" />
                {lang === 'no'
                  ? 'Fungerer i 100 % statisk SPA uten API-nøkler.'
                  : 'Works in 100% static SPA mode with zero API keys.'}
              </span>
              <a
                href={activeInfo.webUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleCopyPrompt()}
                className="h-9 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {lang === 'no' ? `Kopier & åpne ${activeInfo.name}` : `Copy & Open ${activeInfo.name}`}
                <ExternalLink size={13} />
              </a>
            </div>
          </div>

          {/* Step 3: Paste-back JSON Parser (for OCR mode) */}
          {mode === 'ocr' && onImportParsedSheet && (
            <div className="space-y-2.5 pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B]">
              <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                {lang === 'no'
                  ? `3. Lim inn JSON-svaret fra ${activeInfo.name} for direkte import`
                  : `3. Paste the JSON Reply From ${activeInfo.name} for Instant Import`}
              </label>
              <textarea
                rows={5}
                value={pastedReply}
                onChange={(e) => {
                  setPastedReply(e.target.value);
                  setParseError(null);
                }}
                placeholder='{"header": {"location": "Falun", "air_temp": -5}, "tables": [...]}'
                className="w-full p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono"
              />
              {parseError && (
                <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-medium">
                  {parseError}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold cursor-pointer"
                >
                  {lang === 'no' ? 'Lukk' : 'Close'}
                </button>
                <button
                  type="button"
                  disabled={!pastedReply.trim()}
                  onClick={handleParseAndImport}
                  className="h-9 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ArrowDownToLine size={14} />
                  {lang === 'no' ? 'Importer i Feltlogger' : 'Import Into Field Logger'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
