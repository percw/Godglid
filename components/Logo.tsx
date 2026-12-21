import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
}

export const Logo: React.FC<LogoProps> = ({ className = '', size = 36 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="GodGlid Logo"
    >
      <rect width="64" height="64" rx="14" className="fill-[#0E1726] dark:fill-[#111827]" />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="13"
        className="stroke-[#1E293B] dark:stroke-[#334155]"
        strokeWidth="1.5"
      />
      {/* Twin glide tracks forming an alpine peak & precision camber arc */}
      <path
        d="M15 45L29 20C30.4 17.5 33.6 17.5 35 20L49 45"
        stroke="#00D2FF"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 45C26 39 38 39 43 45"
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="32" cy="30" r="3" fill="#FFFFFF" />
    </svg>
  );
};
