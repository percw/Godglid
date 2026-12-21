import React, { useMemo, useState } from 'react';
import {
  X,
  ShieldCheck,
  Lock,
  Globe,
  CheckCircle2,
  Loader2,
  EyeOff,
  Share2,
} from 'lucide-react';
import { CommunityContributor, CommunityTest, Ski, TestSession } from '../types';
import {
  buildAnonymizedCommunityPayload,
  COMMUNITY_REGIONS,
  getSavedCommunityIdentity,
  publishAnonymizedCommunityTest,
} from '../src/lib/communityService';
import { useI18n } from '../src/lib/i18n';

interface PublishCommunityModalProps {
  sessions: TestSession[];
  initialSessionId?: string | null;
  skis: Ski[];
  currentUid: string | null;
  existingContributor: CommunityContributor | null;
  onClose: () => void;
  onPublished: (result: { test: CommunityTest; contributor: CommunityContributor }) => void;
  onRequireSignIn?: () => void;
}

export const PublishCommunityModal: React.FC<PublishCommunityModalProps> = ({
  sessions,
  initialSessionId,
  skis,
  currentUid,
  existingContributor,
  onClose,
  onPublished,
  onRequireSignIn,
}) => {
  const { lang, tx, term } = useI18n();
  const savedIdentity = useMemo(() => getSavedCommunityIdentity(), []);

  const validSessions = useMemo(
    () => sessions.filter((s) => Array.isArray(s.results) && s.results.length > 0),
    [sessions]
  );

  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    initialSessionId || validSessions[0]?.id || ''
  );
  const [alias, setAlias] = useState<string>(
    existingContributor?.alias ||
      savedIdentity.alias ||
      (lang === 'no' ? 'Nordisk Smøreteam' : 'Nordic Service Tech')
  );
  const [region, setRegion] = useState<string>(
    existingContributor?.region || savedIdentity.region || COMMUNITY_REGIONS[0]
  );
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeSession = useMemo(
    () => validSessions.find((s) => s.id === selectedSessionId) || validSessions[0] || null,
    [validSessions, selectedSessionId]
  );

  const preview = useMemo(() => {
    if (!activeSession) return null;
    try {
      return buildAnonymizedCommunityPayload(activeSession, skis, {
        contributorUid: currentUid || 'preview',
        contributorAlias: alias.trim() || 'Nordic Service Tech',
        region,
      }).communityTest;
    } catch {
      return null;
    }
  }, [activeSession, skis, currentUid, alias, region]);

  const handlePublish = async () => {
    if (!currentUid) {
      onRequireSignIn?.();
      return;
    }
    if (!activeSession) return;
    setError(null);
    setPublishing(true);
    try {
      const result = await publishAnonymizedCommunityTest(activeSession, skis, {
        contributorUid: currentUid,
        contributorAlias: alias.trim() || 'Nordic Service Tech',
        region,
        existingContributor,
      });
      onPublished(result);
    } catch (err: any) {
      setError(
        err?.message ||
          (lang === 'no'
            ? 'Kunne ikke publisere testen. Sjekk internettforbindelsen og prøv igjen.'
            : 'Could not publish anonymized test. Check your connection and retry.')
      );
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 px-6 py-4 bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold tracking-tight flex items-center gap-2">
              <Globe size={18} className="text-[#0066FF] dark:text-[#00D2FF] shrink-0" />
              {lang === 'no'
                ? 'Del anonymisert test til fellesskapet'
                : 'Share Anonymized Test to Open Glide Network'}
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-0.5">
              {lang === 'no'
                ? 'Utøvernavn, private ski-ID-er, e-post og interne notater fjernes automatisk før deling.'
                : 'Athlete names, private ski sticker IDs, emails, and internal notes are stripped automatically.'}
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
          {validSessions.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-center space-y-2">
              <p className="text-sm font-bold">
                {lang === 'no' ? 'Ingen testøkter klare ennå' : 'No logged sessions yet'}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {lang === 'no'
                  ? 'Logg minst én glid-, feste- eller produkttest i Feltlogger først, så kan du dele den anonymt og låse opp hele fellesskapet.'
                  : 'Log at least one glide, kick, or wax test in Field Logger first, then share it anonymously to unlock the full Open Glide Network.'}
              </p>
            </div>
          ) : (
            <>
              {/* Session & Contributor Identity */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                    {lang === 'no' ? 'Velg testøkt å anonymisere' : 'Select Test Session to Anonymize'}
                  </label>
                  <select
                    value={activeSession?.id || ''}
                    onChange={(e) => setSelectedSessionId(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold"
                  >
                    {validSessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.date} · {s.location} ·{' '}
                        {s.session_type === 'Product'
                          ? tx(`${term(s.product_category || 'Product')} (${s.results.length})`, `${s.product_category || 'Product'} (${s.results.length})`)
                          : tx(`${term(s.protocol || 'Glide')} (${s.results.length} par)`, `${s.protocol || 'Glide'} (${s.results.length} pairs)`)}
                        {s.air_temp !== null ? ` · ${s.air_temp}°C` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                    {lang === 'no'
                      ? 'Pseudonymt visningsnavn (valgfritt, ingen e-post)'
                      : 'Pseudonymous Display Alias (No Email Shared)'}
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder={lang === 'no' ? 'f.eks. Klubbsmører · Innlandet' : 'e.g. Club Tech · Lillehammer'}
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                    {lang === 'no' ? 'Region' : 'Region'}
                  </label>
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
                  >
                    {COMMUNITY_REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Side-by-Side Privacy Audit */}
              {preview && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  {/* Private / Stripped Column */}
                  <div className="md:col-span-5 p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#0E1726] dark:text-[#F1F5F9]">
                      <EyeOff size={14} className="text-[#D97706] dark:text-[#F59E0B]" />
                      {lang === 'no' ? 'Forblir 100 % privat i Google-arket' : 'Stays 100% Private in Your Sheet'}
                    </div>
                    <ul className="space-y-1.5 text-xs text-[#475569] dark:text-[#94A3B8]">
                      <li className="flex items-center gap-2">
                        <Lock size={12} className="shrink-0" />
                        {lang === 'no' ? 'Utøvernavn og skipark-eier' : 'Athlete names & ski owners'}
                      </li>
                      <li className="flex items-center gap-2">
                        <Lock size={12} className="shrink-0" />
                        {lang === 'no'
                          ? 'Private ski-ID-er og kallenavn (f.eks. #12)'
                          : 'Private ski sticker IDs & nicknames'}
                      </li>
                      <li className="flex items-center gap-2">
                        <Lock size={12} className="shrink-0" />
                        {lang === 'no' ? 'Google-konto e-post & tester-navn' : 'Google email & technician name'}
                      </li>
                      <li className="flex items-center gap-2">
                        <Lock size={12} className="shrink-0" />
                        {lang === 'no' ? 'Interne smørenotater & FA/HR-kurver' : 'Internal notes & camber DNA specs'}
                      </li>
                    </ul>
                  </div>

                  {/* Public Anonymized Preview Column */}
                  <div className="md:col-span-7 p-4 rounded-xl bg-[#059669]/5 dark:bg-[#10B981]/10 border border-[#059669]/30 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#059669] dark:text-[#10B981]">
                        <ShieldCheck size={14} />
                        {lang === 'no' ? 'Eksakt forhåndsvisning av delt data' : 'Exact Anonymized Payload Preview'}
                      </div>
                      <span className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                        {preview.entries.length} {lang === 'no' ? 'linjer' : 'entries'}
                      </span>
                    </div>

                    <div className="text-xs font-mono text-[#0E1726] dark:text-[#F1F5F9] space-y-1">
                      <div>
                        <strong>{preview.location}</strong> · {preview.date} · {term(preview.technique)}
                      </div>
                      <div className="text-[#475569] dark:text-[#94A3B8] tabular-nums">
                        {tx('Luft ', 'Air ')}{preview.airTemp ?? '—'}{tx('°C · Snø ', '°C · Snow ')}{preview.snowTemp ?? '—'}°C ·{' '}
                        {preview.humidity ?? '—'}% RH · {preview.snowType}
                        {preview.trackState ? ` · ${preview.trackState}` : ''}
                      </div>
                    </div>

                    <div className="space-y-1 max-h-40 overflow-y-auto pt-1 border-t border-[#059669]/20">
                      {preview.entries.map((entry, idx) => (
                        <div
                          key={`${entry.rank}_${idx}`}
                          className="flex items-center justify-between gap-2 text-xs font-mono py-1"
                        >
                          <span className="truncate">
                            <strong className="tabular-nums">#{entry.rank}</strong> · {entry.label}
                          </span>
                          <span className="tabular-nums shrink-0 font-bold text-[#059669] dark:text-[#10B981]">
                            {entry.diffCm === 0 ? 'WIN' : `+${entry.diffCm}cm`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-medium">
                  {error}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                <div className="text-xs text-[#475569] dark:text-[#94A3B8] flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[#059669] dark:text-[#10B981] shrink-0" />
                  {existingContributor
                    ? lang === 'no'
                      ? `Du har allerede låst opp fellesskapet (${existingContributor.contributionCount} delte tester).`
                      : `You already have full access (${existingContributor.contributionCount} shared tests).`
                    : lang === 'no'
                    ? 'Publisering låser umiddelbart opp hele Åpent Glidnettverk.'
                    : 'Publishing immediately unlocks the entire Open Glide Network.'}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-10 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold cursor-pointer"
                  >
                    {lang === 'no' ? 'Avbryt' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={publishing || !preview}
                    onClick={handlePublish}
                    className="h-10 px-5 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {publishing ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        {lang === 'no' ? 'Publiserer...' : 'Publishing...'}
                      </>
                    ) : !currentUid ? (
                      <>
                        <Globe size={14} />
                        {lang === 'no' ? 'Logg inn med Google for å dele' : 'Sign In with Google to Share'}
                      </>
                    ) : (
                      <>
                        <Share2 size={14} />
                        {lang === 'no' ? 'Publiser anonymt & lås opp' : 'Publish Anonymously & Unlock'}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
