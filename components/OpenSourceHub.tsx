import React, { useState } from 'react';
import {
  Code2,
  ShieldCheck,
  FileSpreadsheet,
  Sparkles,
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

const REPO_URL = 'https://github.com/percw/Godglid';

export const OpenSourceHub: React.FC<OpenSourceHubProps> = ({
  asModal = false,
  onClose,
  onOpenAiBridge,
}) => {
  const { lang, tx } = useI18n();
  const [preferredAi, setPreferredAi] = useState<AiProviderId>(() => getPreferredAiProvider());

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
            {lang === 'no' ? 'Åpen kildekode, MIT-lisens' : 'Open source, MIT license'}
          </div>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            {lang === 'no'
              ? 'GodGlid er gratis for alle. Du kan bruke, endre og dele koden fritt.'
              : 'GodGlid is free for everyone. Use, change and share the code freely.'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] space-y-2">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
            <FileSpreadsheet size={16} className="text-[#0066FF] dark:text-[#00D2FF]" />
            {lang === 'no' ? 'Lagres i ditt eget Google-ark' : 'Stored in your own Google Sheet'}
          </div>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            {lang === 'no'
              ? 'Du trenger bare en Google-konto. Slutter du å bruke appen, har du fortsatt alle testene i arket.'
              : 'All you need is a Google account. If you stop using the app, every test is still in the sheet.'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] space-y-2">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
            <ShieldCheck size={16} className="text-[#059669] dark:text-[#10B981]" />
            {lang === 'no' ? 'Dine data er private' : 'Your data is private'}
          </div>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            {lang === 'no'
              ? 'Ingenting deles før du selv trykker på det. Da følger sted, dato, føre, smøring, slip, cm og kallenavnet du velger med, men ikke skinummer eller navn på utøvere.'
              : 'Nothing is shared until you press share. Then place, date, conditions, wax, grind, cm and the alias you choose are included, but not ski numbers or athlete names.'}
          </p>
        </div>
      </div>

      {/* Preferred Multi-AI Provider Selector */}
      <Card
        title={
          lang === 'no'
            ? 'AI du vil bruke'
            : 'Your AI service'
        }
        subtitle={
          lang === 'no'
            ? 'Helt frivillig. Brukes til å lese bilder av testark og lage rennbrief.'
            : 'Entirely optional. Used to read photos of test sheets and write race briefs.'
        }
        action={
          onOpenAiBridge && (
            <button
              type="button"
              onClick={onOpenAiBridge}
              className="h-8 px-3 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={13} />
              {lang === 'no' ? 'Åpne' : 'Open'}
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

      <Card
        title={tx('Vær med og gjør GodGlid bedre', 'Help make GodGlid better')}
        subtitle={tx(
          'Si fra om noe er feil eller mangler. Meldinger på GitHub er åpne for alle.',
          'Tell us if something is wrong or missing. Messages on GitHub are public.'
        )}
      >
        <div className="flex flex-wrap gap-2">
          {[
            [`${REPO_URL}/issues/new`, tx('Meld en feil eller en idé', 'Report a problem or an idea')],
            [REPO_URL, tx('Se koden', 'See the code')],
            [`${REPO_URL}/blob/main/docs/google-sheet.md`, tx('Slik er arket bygd opp', 'How the sheet is laid out')],
            [`${REPO_URL}/blob/main/docs/hosting.md`, tx('Sett opp din egen utgave', 'Run your own copy')],
          ].map(([href, label], index) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noreferrer"
              className={`min-h-11 px-3.5 rounded-lg text-sm font-semibold inline-flex items-center ${
                index === 0
                  ? 'bg-[#0066FF] hover:bg-[#0052CC] text-white'
                  : 'border border-[#E2E8F0] dark:border-[#1E293B]'
              }`}
            >
              {label}
            </a>
          ))}
        </div>
      </Card>
    </div>
  );

  if (!asModal) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Code2 size={18} className="text-[#0066FF] dark:text-[#00D2FF]" />
          <h2 className="font-display text-lg font-extrabold tracking-tight">
            {lang === 'no'
              ? 'Åpen kildekode og personvern'
              : 'Open source and privacy'}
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
