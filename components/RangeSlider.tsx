import React from 'react';

interface RangeSliderProps {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (val: number) => void;
  label?: string;
  unit?: string;
  helper?: string;
}

export const RangeSlider: React.FC<RangeSliderProps> = ({
  min,
  max,
  step = 1,
  value,
  onChange,
  label,
  unit = '',
  helper,
}) => {
  return (
    <div className="space-y-1.5">
      {(label || helper) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
              {label}
            </label>
          )}
          <span className="font-mono text-sm font-bold tabular-nums text-[#0E1726] dark:text-[#F1F5F9]">
            {value > 0 && unit === '°C' ? `+${value}` : value}
            {unit}
          </span>
        </div>
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-2 rounded-lg bg-[#E2E8F0] dark:bg-[#1E293B] cursor-pointer"
      />
      <div className="flex justify-between text-[10px] font-mono text-[#94A3B8] tabular-nums">
        <span>
          {min}
          {unit}
        </span>
        {helper && <span className="text-[#475569] dark:text-[#94A3B8]">{helper}</span>}
        <span>
          {max}
          {unit}
        </span>
      </div>
    </div>
  );
};
