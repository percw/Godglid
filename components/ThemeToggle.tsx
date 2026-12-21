import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useI18n } from '../src/lib/i18n';

interface ThemeToggleProps {
  theme: 'light' | 'dark';
  onToggle: () => void;
  compact?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ theme, onToggle, compact = false }) => {
  const { tx } = useI18n();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={onToggle}
      title={isDark ? tx('Bytt til lyst', 'Switch to light') : tx('Bytt til mørkt', 'Switch to dark')}
      aria-label={isDark ? tx('Bytt til lyst utseende', 'Switch to light theme') : tx('Bytt til mørkt utseende', 'Switch to dark theme')}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#161F30] text-[#0E1726] dark:text-[#F1F5F9] hover:border-[#0066FF]/50 dark:hover:border-[#00D2FF]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'h-9 w-9' : 'h-9 px-3 text-xs font-semibold'
      }`}
    >
      {isDark ? (
        <>
          <Sun size={15} className="text-[#F59E0B] shrink-0" />
          {!compact && <span>{tx('Lyst', 'Light')}</span>}
        </>
      ) : (
        <>
          <Moon size={15} className="text-[#0066FF] shrink-0" />
          {!compact && <span>{tx('Mørkt', 'Dark')}</span>}
        </>
      )}
    </button>
  );
};
