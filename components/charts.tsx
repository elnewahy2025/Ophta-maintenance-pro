"use client";

import React, { useId } from "react";
import { cn } from "@/lib/utils";

export function Sparkline({ values, color = "#0E7C86", className }: { values: number[]; color?: string; className?: string }) {
  const width = 120;
  const height = 34;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = Math.max(1, max - min);
  const points = values.map((value, index) => `${(index / (values.length - 1)) * width},${height - ((value - min) / range) * (height - 6) - 3}`).join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={cn("h-8 w-[120px]", className)} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity=".85" />
    </svg>
  );
}

type Series = { name: string; color: string; values: number[] };

export function BarChart({ labels, series, height = 220, unit = "" }: { labels: string[]; series: Series[]; height?: number; unit?: string }) {
  const width = 720;
  const padding = { top: 18, right: 10, bottom: 30, left: 34 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;
  const max = Math.max(1, ...series.flatMap((item) => item.values));
  const ticks = 4;
  const groupW = innerW / labels.length;
  const barW = Math.min(18, (groupW - 14) / series.length);

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center gap-4">
        {series.map((item) => (
          <span key={item.name} className="flex items-center gap-1.5 text-[10.5px] font-medium text-muted">
            <span className="h-2 w-2 rounded-sm" style={{ background: item.color }} />
            {item.name}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ height }} role="img" aria-label="Bar chart">
        {Array.from({ length: ticks + 1 }).map((_, index) => {
          const y = padding.top + (innerH / ticks) * index;
          const value = Math.round(max - (max / ticks) * index);
          return (
            <g key={index}>
              <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="currentColor" className="text-line" strokeDasharray={index === ticks ? undefined : "3 5"} strokeWidth="1" />
              <text x={padding.left - 8} y={y + 3.5} textAnchor="end" className="fill-current text-[9px] text-muted" opacity=".8">{value}</text>
            </g>
          );
        })}
        {labels.map((label, labelIndex) => {
          const groupX = padding.left + labelIndex * groupW;
          const totalBarsW = barW * series.length + 3 * (series.length - 1);
          return (
            <g key={label}>
              {series.map((item, seriesIndex) => {
                const value = item.values[labelIndex] ?? 0;
                const barH = (value / max) * innerH;
                const x = groupX + (groupW - totalBarsW) / 2 + seriesIndex * (barW + 3);
                const y = padding.top + innerH - barH;
                return (
                  <rect key={item.name} x={x} y={y} width={barW} height={Math.max(2, barH)} rx={2.5} fill={item.color} opacity=".92">
                    <title>{`${label} · ${item.name}: ${value}${unit}`}</title>
                  </rect>
                );
              })}
              <text x={groupX + groupW / 2} y={height - 9} textAnchor="middle" className="fill-current text-[10px] font-medium text-muted">{label}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function LineChart({ labels, values, color = "#0E7C86", height = 190, unit = "" }: { labels: string[]; values: number[]; color?: string; height?: number; unit?: string }) {
  const id = useId().replace(/:/g, "");
  const width = 720;
  const padding = { top: 16, right: 10, bottom: 28, left: 34 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;
  const max = Math.max(...values) * 1.12;
  const min = Math.min(...values) * 0.85;
  const range = Math.max(1, max - min);
  const points = values.map((value, index) => {
    const x = padding.left + (index / Math.max(1, values.length - 1)) * innerW;
    const y = padding.top + innerH - ((value - min) / range) * innerH;
    return { x, y, value };
  });
  const path = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
  const area = `${path} L${points[points.length - 1].x},${padding.top + innerH} L${points[0].x},${padding.top + innerH} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ height }} role="img" aria-label="Line chart">
      <defs>
        <linearGradient id={`grad-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3].map((index) => {
        const y = padding.top + (innerH / 3) * index;
        return <line key={index} x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="currentColor" className="text-line" strokeDasharray="3 5" />;
      })}
      <path d={area} fill={`url(#grad-${id})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((point, index) => (
        <g key={index}>
          <circle cx={point.x} cy={point.y} r="3.2" fill="var(--surface)" stroke={color} strokeWidth="2">
            <title>{`${labels[index]}: ${point.value}${unit}`}</title>
          </circle>
          <text x={point.x} y={height - 8} textAnchor="middle" className="fill-current text-[10px] text-muted">{labels[index]}</text>
        </g>
      ))}
    </svg>
  );
}

export function Donut({ segments, size = 148, thickness = 14, centerLabel, centerValue }: { segments: { label: string; value: number; color: string }[]; size?: number; thickness?: number; centerLabel?: string; centerValue?: string }) {
  const total = Math.max(1, segments.reduce((sum, segment) => sum + segment.value, 0));
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" className="text-line" strokeWidth={thickness} />
          {segments.map((segment) => {
            const length = (segment.value / total) * circumference;
            const dash = `${Math.max(0, length - 2)} ${circumference - Math.max(0, length - 2)}`;
            const circle = (
              <circle
                key={segment.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={thickness}
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                strokeLinecap="round"
              >
                <title>{`${segment.label}: ${segment.value}`}</title>
              </circle>
            );
            offset += length;
            return circle;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[22px] font-semibold tracking-[-0.03em] text-ink">{centerValue ?? total}</span>
          <span className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted">{centerLabel ?? "Total"}</span>
        </div>
      </div>
      <div className="space-y-2">
        {segments.map((segment) => (
          <div key={segment.label} className="flex items-center gap-2 text-[11.5px]">
            <span className="h-2 w-2 rounded-full" style={{ background: segment.color }} />
            <span className="min-w-[92px] text-muted">{segment.label}</span>
            <span className="font-semibold tabular-nums text-ink">{segment.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HBar({ label, value, max, color = "#0E7C86", suffix = "" }: { label: string; value: number; max: number; color?: string; suffix?: string }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3 text-[11.5px]">
        <span className="truncate font-medium text-ink">{label}</span>
        <span className="shrink-0 font-semibold tabular-nums text-muted">{value}{suffix}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-line/70">
        <div className="h-full rounded-full" style={{ width: `${Math.max(2, (value / Math.max(1, max)) * 100)}%`, background: color }} />
      </div>
    </div>
  );
}

export function RingGauge({ value, size = 92, color = "#12805C", label }: { value: number; size?: number; color?: string; label?: string }) {
  const thickness = 8;
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (value / 100) * circumference;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" className="text-line" strokeWidth={thickness} />
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={thickness} strokeDasharray={`${dash} ${circumference}`} strokeLinecap="round" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink">{Math.round(value)}%</span>
        {label && <span className="text-[8.5px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</span>}
      </div>
    </div>
  );
}
