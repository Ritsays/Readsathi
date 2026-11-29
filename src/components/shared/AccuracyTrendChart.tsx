import React, { useState } from 'react';

export interface ChartPoint {
  label: string;
  value: number;
  secondaryValue?: number;
  count?: number;
}

interface AccuracyTrendChartProps {
  data: ChartPoint[];
  height?: number;
  primaryLabel?: string;
  unit?: string;
}

export const AccuracyTrendChart: React.FC<AccuracyTrendChartProps> = ({
  data,
  height = 220,
  primaryLabel = 'Accuracy',
  unit = '%',
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-[#E8EDF2] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/40 text-sm text-[#64748B] dark:text-slate-400">
        No historical data available yet.
      </div>
    );
  }

  const width = 640;
  const padLeft = 42;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;

  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (data.length - 1)) * innerW;
    const clamped = Math.max(0, Math.min(100, d.value));
    const y = padTop + innerH - (clamped / 100) * innerH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
          padTop + innerH
        ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 25, 50, 75, 100];

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`${primaryLabel} trend line chart`}
      >
        <defs>
          <linearGradient id="readSaathiArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0D9488" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#0D9488" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = padTop + innerH - (tick / 100) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                className="stroke-[#E8EDF2] dark:stroke-slate-800"
                strokeDasharray={tick === 0 ? undefined : '3 3'}
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#64748B] dark:fill-slate-500 text-[11px] font-mono-num"
              >
                {tick}
                {unit}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#readSaathiArea)" />}

        {points.length > 1 && (
          <path
            d={linePath}
            fill="none"
            className="stroke-[#0D9488] dark:stroke-teal-400"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {points.map((p, idx) => {
          const isHovered = hoverIndex === idx;
          return (
            <g
              key={p.label}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIndex(idx)}
              onMouseLeave={() => setHoverIndex(null)}
            >
              <circle cx={p.x} cy={p.y} r="18" fill="transparent" />

              {isHovered && (
                <line
                  x1={p.x}
                  y1={padTop}
                  x2={p.x}
                  y2={padTop + innerH}
                  className="stroke-[#94A3B8] dark:stroke-slate-600"
                  strokeDasharray="2 2"
                  strokeWidth="1"
                />
              )}

              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? 6 : 4.5}
                className="fill-white dark:fill-slate-900 stroke-[#0D9488] dark:stroke-teal-400"
                strokeWidth={isHovered ? 3 : 2.5}
              />

              <text
                x={p.x}
                y={height - 10}
                textAnchor="middle"
                className="fill-[#64748B] dark:fill-slate-400 text-[11px]"
              >
                {p.label}
              </text>
            </g>
          );
        })}

        {hoverIndex !== null && points[hoverIndex] && (
          <g
            transform={`translate(${Math.min(
              Math.max(points[hoverIndex].x - 62, padLeft),
              width - 140
            )}, ${Math.max(points[hoverIndex].y - 52, 4)})`}
          >
            <rect width="128" height="40" rx="8" className="fill-[#172033] dark:fill-slate-800" />
            <text x="10" y="17" className="fill-slate-300 text-[10px]">
              {points[hoverIndex].label}
              {points[hoverIndex].count !== undefined
                ? ` · ${points[hoverIndex].count} tests`
                : ''}
            </text>
            <text
              x="10"
              y="32"
              className="fill-white text-[12px] font-semibold font-mono-num"
            >
              {primaryLabel}: {points[hoverIndex].value}
              {unit}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
