import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'outline';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className = '',
}) => {
  const variants = {
    default:
      'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#475569] dark:text-[#CBD5E1]',
    primary:
      'bg-[#0066FF]/10 dark:bg-[#00D2FF]/15 text-[#0066FF] dark:text-[#00D2FF]',
    success:
      'bg-[#059669]/10 dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981]',
    warning:
      'bg-[#D97706]/10 dark:bg-[#F59E0B]/15 text-[#D97706] dark:text-[#F59E0B]',
    danger:
      'bg-red-500/10 dark:bg-red-500/15 text-red-600 dark:text-red-400',
    outline:
      'border border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-[#94A3B8]',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${variants[variant]} ${className}`}
    >
      {children}
    </span>
  );
};