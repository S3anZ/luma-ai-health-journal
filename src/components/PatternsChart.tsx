"use client";

import React, { useState } from "react";

export interface ChartEntry {
  id: string;
  dateLabel: string;
  intensity: number; // 1 to 5
  sleepHours: string;
  note: string;
}

interface PatternsChartProps {
  entries: ChartEntry[];
}

const Y_BY_INTENSITY: Record<number, number> = {
  5: 20,
  4: 55,
  3: 90,
  2: 125,
  1: 160,
};

export function PatternsChart({ entries }: PatternsChartProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (entries.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <div className="w-full overflow-x-auto">
          <svg
            className="w-full min-w-[520px] h-44"
            fill="none"
            viewBox="0 0 680 180"
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label="Empty symptom intensity chart on a 1 to 5 scale"
          >
            <line stroke="#DDE3DE" strokeDasharray="3 3" strokeWidth="1" x1="40" x2="660" y1="20" y2="20" />
            <line stroke="#DDE3DE" strokeDasharray="3 3" strokeWidth="1" x1="40" x2="660" y1="55" y2="55" />
            <line stroke="#DDE3DE" strokeDasharray="3 3" strokeWidth="1" x1="40" x2="660" y1="90" y2="90" />
            <line stroke="#DDE3DE" strokeDasharray="3 3" strokeWidth="1" x1="40" x2="660" y1="125" y2="125" />
            <line stroke="#DDE3DE" strokeWidth="1.5" x1="40" x2="660" y1="160" y2="160" />

            <text className="font-mono text-[11px]" fill="#68716C" textAnchor="end" x="28" y="24">5</text>
            <text className="font-mono text-[11px]" fill="#68716C" textAnchor="end" x="28" y="59">4</text>
            <text className="font-mono text-[11px]" fill="#68716C" textAnchor="end" x="28" y="94">3</text>
            <text className="font-mono text-[11px]" fill="#68716C" textAnchor="end" x="28" y="129">2</text>
            <text className="font-mono text-[11px]" fill="#68716C" textAnchor="end" x="28" y="164">1</text>

            <text className="font-sans text-[13px]" fill="#68716C" textAnchor="middle" x="350" y="95">
              Log a check-in with an intensity rating (1–5) to plot your pattern
            </text>
          </svg>
        </div>
      </div>
    );
  }

  const total = entries.length;
  const startX = 65;
  const endX = 640;
  const positioned = entries.map((entry, idx) => {
    const x = total === 1 ? (startX + endX) / 2 : startX + (idx / (total - 1)) * (endX - startX);
    const clampedIntensity = Math.min(5, Math.max(1, Math.round(entry.intensity)));
    const y = Y_BY_INTENSITY[clampedIntensity] ?? 160;
    return { ...entry, x, y, intensity: clampedIntensity };
  });

  const polylinePoints = positioned.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPath =
    positioned.length > 1
      ? `M ${positioned[0].x} 160 ${positioned.map((p) => `L ${p.x} ${p.y}`).join(" ")} L ${
          positioned[positioned.length - 1].x
        } 160 Z`
      : "";

  const activePoint = positioned.find((p) => p.id === selectedId) ?? positioned[positioned.length - 1];

  return (
    <div className="flex flex-col gap-3">
      <div className="w-full overflow-x-auto">
        <svg
          className="w-full min-w-[520px] h-48"
          fill="none"
          viewBox="0 0 680 185"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={`Symptom intensity chart with ${entries.length} logged ${
            entries.length === 1 ? "entry" : "entries"
          }`}
        >
          <line stroke="#DDE3DE" strokeDasharray="3 3" strokeWidth="1" x1="40" x2="660" y1="20" y2="20" />
          <line stroke="#DDE3DE" strokeDasharray="3 3" strokeWidth="1" x1="40" x2="660" y1="55" y2="55" />
          <line stroke="#DDE3DE" strokeDasharray="3 3" strokeWidth="1" x1="40" x2="660" y1="90" y2="90" />
          <line stroke="#DDE3DE" strokeDasharray="3 3" strokeWidth="1" x1="40" x2="660" y1="125" y2="125" />
          <line stroke="#DDE3DE" strokeWidth="1.5" x1="40" x2="660" y1="160" y2="160" />

          <text className="font-mono text-[11px]" fill="#68716C" textAnchor="end" x="28" y="24">5</text>
          <text className="font-mono text-[11px]" fill="#68716C" textAnchor="end" x="28" y="59">4</text>
          <text className="font-mono text-[11px]" fill="#68716C" textAnchor="end" x="28" y="94">3</text>
          <text className="font-mono text-[11px]" fill="#68716C" textAnchor="end" x="28" y="129">2</text>
          <text className="font-mono text-[11px]" fill="#68716C" textAnchor="end" x="28" y="164">1</text>

          {areaPath && <path d={areaPath} fill="#39745F" fillOpacity="0.06" />}

          {positioned.length > 1 && (
            <polyline
              fill="none"
              points={polylinePoints}
              stroke="#39745F"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.5"
            />
          )}

          {positioned.map((point) => {
            const isSelected = activePoint?.id === point.id;
            const isHigh = point.intensity >= 4;
            const radius = isHigh ? 5.5 : 4.5;
            const fill = isHigh ? "#A94F43" : point.intensity >= 3 ? "#39745F" : "#FFFFFF";
            const stroke = isHigh || point.intensity >= 3 ? "#FFFFFF" : "#39745F";

            return (
              <g key={point.id}>
                {isSelected && (
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={radius + 4}
                    fill="none"
                    stroke={isHigh ? "#A94F43" : "#39745F"}
                    strokeOpacity="0.35"
                    strokeWidth="2"
                  />
                )}
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={radius}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth="2"
                />
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="14"
                  fill="transparent"
                  className="cursor-pointer outline-none"
                  tabIndex={0}
                  role="button"
                  aria-label={`${point.dateLabel}: intensity ${point.intensity} of 5${
                    point.sleepHours ? `, sleep ${point.sleepHours}h` : ""
                  }. ${point.note}`}
                  onMouseEnter={() => setSelectedId(point.id)}
                  onFocus={() => setSelectedId(point.id)}
                  onClick={() => setSelectedId(point.id)}
                />
                <text
                  className="font-mono text-[10px]"
                  fill="#68716C"
                  textAnchor="middle"
                  x={point.x}
                  y="178"
                >
                  {point.dateLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {activePoint && (
        <div
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-surface-paper border border-hairline-sage/80 text-xs"
        >
          <div className="flex items-center gap-2">
            <span className="font-mono font-medium text-ink-graphite">{activePoint.dateLabel}</span>
            <span className="text-hairline-sage">•</span>
            <span
              className={`font-mono font-medium ${
                activePoint.intensity >= 4 ? "text-alert-soft" : "text-thyme-deep"
              }`}
            >
              Intensity {activePoint.intensity}/5
            </span>
            {activePoint.sleepHours && (
              <>
                <span className="text-hairline-sage">•</span>
                <span className="font-mono text-slate-quiet">
                  Sleep {activePoint.sleepHours}h
                </span>
              </>
            )}
          </div>
          <span className="text-slate-quiet truncate max-w-full">{activePoint.note}</span>
        </div>
      )}
    </div>
  );
}
