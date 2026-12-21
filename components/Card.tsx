import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  noPadding?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  onClick,
  title,
  subtitle,
  action,
  noPadding = false,
}) => {
  return (
    <div
      onClick={onClick}
      className={`bg-white dark:bg-[#111827] rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] transition-colors ${
        onClick
          ? 'cursor-pointer hover:border-[#0066FF]/40 dark:hover:border-[#00D2FF]/40'
          : ''
      } ${className}`}
    >
      {(title || action) && (
        <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            {title && (
              <h3 className="text-sm font-bold text-[#0E1726] dark:text-[#F1F5F9] tracking-tight">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </div>
  );
};