import React from 'react';
import { Ski } from '../types';
import { useI18n } from '../src/lib/i18n';

interface CamberCurveSvgProps {
  skis: Ski[];
  height?: number;
}

const SERIES_COLORS = ['#0066FF', '#10B981', '#F59E0B'];

/**
 * Digital Twin SVG visualizer of cross-country ski camber profile:
 * - HR (Half-Gap Height in mm) drives central bridge arch clearance.
 * - FA (Stiffness / Force Amplitude) modulates arch firmness and profile tension.
 * - P1 / P2 (Front & Rear pressure zone lengths/peaks) render shaded contact pressure zones.
 */
export const CamberCurveSvg: React.FC<CamberCurveSvgProps> = ({ skis, height = 190 }) => {
  const { tx } = useI18n();
  const width = 560;
  const baselineY = 148;

  const buildSkiGeometry = (ski: Ski) => {
    const hr = typeof ski.hr === 'number' && ski.hr > 0 ? ski.hr : 2.3;
    const fa = typeof ski.fa === 'number' && ski.fa > 0 ? ski.fa : 80;
    const p1 = typeof ski.p1 === 'number' && ski.p1 > 0 ? ski.p1 : 19;
    const p2 = typeof ski.p2 === 'number' && ski.p2 > 0 ? ski.p2 : 20;

    // Arch peak height scaled cleanly from HR (1.5mm..3.4mm -> 28..76px)
    const archPx = Math.max(24, Math.min(82, (hr - 1.0) * 32 + (fa - 75) * 0.4));

    // Pressure zone widths derived from P1 (front/right) and P2 (rear/left)
    const rearStart = 58;
    const rearWidth = Math.max(38, Math.min(108, p2 * 3.4));
    const frontEnd = 502;
    const frontWidth = Math.max(38, Math.min(108, p1 * 3.4));
    const frontStart = frontEnd - frontWidth;
    const rearEnd = rearStart + rearWidth;

    const midX = (rearEnd + frontStart) / 2;
    const peakY = baselineY - archPx;

    // Smooth cubic ski curve: tail -> rear pressure zone -> camber bridge -> front pressure zone -> tip kick
    const path = [
      `M 24 ${baselineY - 6}`,
      `Q 40 ${baselineY - 1} ${rearStart} ${baselineY}`,
      `L ${rearEnd} ${baselineY}`,
      `C ${rearEnd + 36} ${baselineY}, ${midX - 42} ${peakY}, ${midX} ${peakY}`,
      `C ${midX + 42} ${peakY}, ${frontStart - 36} ${baselineY}, ${frontStart} ${baselineY}`,
      `L ${frontEnd} ${baselineY}`,
      `Q 524 ${baselineY - 2} 540 ${baselineY - 26}`,
    ].join(' ');

    return {
      path,
      rearStart,
      rearWidth,
      frontStart,
      frontWidth,
      midX,
      peakY,
      hr,
      fa,
      p1,
      p2,
    };
  };

  return (
    <div className="w-full space-y-2">
      <div className="w-full rounded-xl bg-[#F7F9FC] dark:bg-[#0B0F17] border border-[#E2E8F0] dark:border-[#1E293B] p-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label={tx('Spenn og trykksoner på skiene', 'Ski camber profile and pressure zones')}
        >
          {/* Reference Snow Plane & Grid */}
          {[40, 80, 115].map((y) => (
            <line
              key={y}
              x1="20"
              y1={y}
              x2={width - 20}
              y2={y}
              className="stroke-[#E2E8F0] dark:stroke-[#1E293B]"
              strokeDasharray="3 4"
              strokeWidth="1"
            />
          ))}
          <line
            x1="18"
            y1={baselineY + 1}
            x2={width - 18}
            y2={baselineY + 1}
            className="stroke-[#94A3B8] dark:stroke-[#475569]"
            strokeWidth="1.5"
          />

          {/* Pressure Zones + Camber Curves */}
          {skis.slice(0, 3).map((ski, idx) => {
            const color = SERIES_COLORS[idx % SERIES_COLORS.length];
            const g = buildSkiGeometry(ski);
            return (
              <g key={ski.id}>
                {/* Rear (P2) & Front (P1) Contact Zones */}
                <rect
                  x={g.rearStart}
                  y={baselineY + 2}
                  width={g.rearWidth}
                  height={6}
                  rx={3}
                  fill={color}
                  fillOpacity={skis.length > 1 ? 0.35 : 0.45}
                />
                <rect
                  x={g.frontStart}
                  y={baselineY + 2}
                  width={g.frontWidth}
                  height={6}
                  rx={3}
                  fill={color}
                  fillOpacity={skis.length > 1 ? 0.35 : 0.45}
                />

                {/* Camber Curve */}
                <path
                  d={g.path}
                  fill="none"
                  stroke={color}
                  strokeWidth={skis.length === 1 ? 3 : 2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Apex HR Marker */}
                <line
                  x1={g.midX}
                  y1={g.peakY}
                  x2={g.midX}
                  y2={baselineY}
                  stroke={color}
                  strokeWidth="1"
                  strokeDasharray="2 3"
                  strokeOpacity="0.65"
                />
                <circle cx={g.midX} cy={g.peakY} r={3.5} fill={color} />
              </g>
            );
          })}

          {/* Axis Annotations */}
          <text
            x="24"
            y={baselineY + 24}
            className="fill-[#64748B] dark:fill-[#94A3B8] text-[10px] font-mono"
          >
            {tx('BAK · P2', 'REAR · P2')}
          </text>
          <text
            x={width / 2}
            y={baselineY + 24}
            textAnchor="middle"
            className="fill-[#64748B] dark:fill-[#94A3B8] text-[10px] font-mono"
          >
            {tx('FESTESONE / HR', 'KICK ZONE / HR')}
          </text>
          <text
            x={width - 24}
            y={baselineY + 24}
            textAnchor="end"
            className="fill-[#64748B] dark:fill-[#94A3B8] text-[10px] font-mono"
          >
            {tx('P1 · FORAN', 'P1 · FRONT')}
          </text>
        </svg>
      </div>

      {/* Legend Strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-mono">
        {skis.slice(0, 3).map((ski, idx) => (
          <div key={ski.id} className="inline-flex items-center gap-2">
            <span
              className="w-3 h-1 rounded-full shrink-0"
              style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
            />
            <span className="font-bold text-[#0E1726] dark:text-[#F1F5F9]">
              {ski.nickname || `#${ski.id}`}
            </span>
            <span className="text-[#475569] dark:text-[#94A3B8] tabular-nums">
              FA {ski.fa ?? '—'} · HR {ski.hr ? `${ski.hr.toFixed(1)}mm` : '—'} · P1/P2{' '}
              {ski.p1 ?? '—'}/{ski.p2 ?? '—'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
