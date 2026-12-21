import React from 'react';
import { CheckCircle2, AlertTriangle, X, Info } from 'lucide-react';
import { useI18n } from '../src/lib/i18n';

interface FeedbackModalProps {
  isOpen: boolean;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  onClose: () => void;
  onConfirm?: () => void;
  confirmLabel?: string;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  isOpen,
  type,
  title,
  message,
  onClose,
  onConfirm,
  confirmLabel,
}) => {
  const { tx } = useI18n();
  if (!isOpen) return null;

  const iconMap = {
    success: <CheckCircle2 size={24} className="text-[#059669] dark:text-[#10B981]" />,
    error: <AlertTriangle size={24} className="text-red-600 dark:text-red-400" />,
    warning: <AlertTriangle size={24} className="text-[#D97706] dark:text-[#F59E0B]" />,
    info: <Info size={24} className="text-[#0066FF] dark:text-[#00D2FF]" />,
  };

  const bgMap = {
    success: 'bg-[#059669]/10 dark:bg-[#10B981]/15',
    error: 'bg-red-500/10 dark:bg-red-500/15',
    warning: 'bg-[#D97706]/10 dark:bg-[#F59E0B]/15',
    info: 'bg-[#0066FF]/10 dark:bg-[#00D2FF]/15',
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${bgMap[type]}`}>
              {iconMap[type]}
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-[#0E1726] dark:text-[#F1F5F9]">
                {title}
              </h3>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed whitespace-pre-line">
                {message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
            aria-label={tx('Lukk', 'Close')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          {onConfirm && (
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold text-[#475569] dark:text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
            >
              {tx('Avbryt', 'Cancel')}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onConfirm) onConfirm();
            }}
            className={`h-9 px-4 rounded-lg text-xs font-bold text-white transition-colors cursor-pointer ${
              type === 'error' || type === 'warning'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#0066FF] hover:bg-[#0052CC]'
            }`}
          >
            {onConfirm ? confirmLabel || tx('Bekreft', 'Confirm') : 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
};
