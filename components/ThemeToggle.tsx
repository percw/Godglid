import React from 'react';
import { Sun, Moon } from 'lucide-react';

interface ThemeToggleProps {
  theme: 'light' | 'dark';
  onToggle: () => void;
  compact?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ theme, onToggle, compact = false }) => {
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={onToggle}
      title={isDark ? 'Switch to Daylight Snow (Light)' : 'Switch to Wax Truck (Dark)'}
      aria-label={isDark ? 'Switch to Daylight Snow light theme' : 'Switch to Wax Truck dark theme'}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#161F30] text-[#0E1726] dark:text-[#F1F5F9] hover:border-[#0066FF]/50 dark:hover:border-[#00D2FF]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'h-9 w-9' : 'h-9 px-3 text-xs font-semibold'
      }`}
    >
      {isDark ? (
        <>
          <Sun size={15} className="text-[#F59E0B] shrink-0" />
          {!compact && <span>Daylight Snow</span>}
        </>
      ) : (
        <>
          <Moon size={15} className="text-[#0066FF] shrink-0" />
          {!compact && <span>Wax Truck</span>}
        </>
      )}
    </button>
  );
};
