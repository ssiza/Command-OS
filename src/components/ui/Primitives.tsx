import React, { useEffect, useRef, useState } from 'react';
import type { DataMode, MetricFormat } from '../../../shared/types';
import { formatMetricValue } from '../../lib/format';

export const AnimatedNumber: React.FC<{
  value: number | null | undefined;
  format?: MetricFormat;
  className?: string;
}> = ({ value, format = 'number', className = '' }) => {
  const [display, setDisplay] = useState<number>(value ?? 0);
  const prevRef = useRef<number>(value ?? 0);

  useEffect(() => {
    if (value === null || value === undefined || Number.isNaN(value)) return;
    const startVal = prevRef.current;
    const endVal = value;
    if (startVal === endVal) {
      setDisplay(endVal);
      return;
    }
    const duration = 520;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(startVal + (endVal - startVal) * eased);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  if (value === null || value === undefined) {
    return <span className={`font-mono-tech text-slate-400 ${className}`}>—</span>;
  }

  return <span className={`font-mono-tech ${className}`}>{formatMetricValue(display, format)}</span>;
};

export const DataBadge: React.FC<{
  mode: DataMode | 'system' | 'error';
  label?: string;
}> = ({ mode, label }) => {
  const styles: Record<string, { border: string; text: string; bg: string; dot: string; textLabel: string }> = {
    live: {
      border: 'border-[#B5F36B]/55',
      text: 'text-[#B5F36B]',
      bg: 'bg-[#B5F36B]/15',
      dot: 'bg-[#B5F36B]',
      textLabel: 'LIVE',
    },
    demo: {
      border: 'border-[#55C7FF]/50',
      text: 'text-[#7CD6FF]',
      bg: 'bg-[#55C7FF]/15',
      dot: 'bg-[#55C7FF]',
      textLabel: 'DEMO DATA',
    },
    cached: {
      border: 'border-amber-400/55',
      text: 'text-amber-300',
      bg: 'bg-amber-500/15',
      dot: 'bg-amber-400',
      textLabel: 'CACHED',
    },
    disconnected: {
      border: 'border-[#334155]',
      text: 'text-slate-300',
      bg: 'bg-[#17202A]',
      dot: 'bg-slate-400',
      textLabel: 'DISCONNECTED',
    },
    system: {
      border: 'border-[#A78BFA]/50',
      text: 'text-[#C4B5FD]',
      bg: 'bg-[#A78BFA]/15',
      dot: 'bg-[#A78BFA]',
      textLabel: 'SYS',
    },
    error: {
      border: 'border-red-400/60',
      text: 'text-red-300',
      bg: 'bg-red-500/15',
      dot: 'bg-red-400',
      textLabel: 'ERROR',
    },
  };

  const s = styles[mode] || styles.disconnected;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-mono-tech font-medium uppercase tracking-wider border ${s.border} ${s.text} ${s.bg} shrink-0`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${s.dot} ${mode === 'live' || mode === 'demo' ? 'animate-pulse-dot' : ''}`}
      />
      {label || s.textLabel}
    </span>
  );
};

interface PanelFrameProps {
  title: string;
  code?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  accentColor?: string;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
}

export const PanelFrame: React.FC<PanelFrameProps> = ({
  title,
  code,
  badge,
  actions,
  children,
  className = '',
  accentColor,
  dragHandleProps,
}) => {
  return (
    <section
      className={`relative panel-surface flex flex-col overflow-hidden transition-colors hover:border-[#394A5E] ${className}`}
    >
      {/* Micro corner markers */}
      <span className="pointer-events-none absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-[#55C7FF]/70" />
      <span className="pointer-events-none absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-[#55C7FF]/70" />
      <span className="pointer-events-none absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[#394A5E]" />
      <span className="pointer-events-none absolute bottom-0 right-0 w-2 h-2 border-b border-r border-[#394A5E]" />

      {accentColor && (
        <div
          className="h-[3px] w-full"
          style={{ backgroundColor: accentColor }}
        />
      )}

      <header
        {...dragHandleProps}
        className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#222B35] bg-[#141B24] ${
          dragHandleProps ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {code && (
            <span className="text-[11px] font-mono-tech font-semibold text-[#7CD6FF] bg-[#55C7FF]/12 px-2 py-0.5 border border-[#55C7FF]/35 shrink-0">
              {code}
            </span>
          )}
          <h2 className="text-xs font-mono-tech font-bold tracking-[0.1em] text-slate-100 uppercase truncate">
            {title}
          </h2>
          {badge}
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </header>

      <div className="flex-1 min-h-0">{children}</div>
    </section>
  );
};

export const MiniSparkline: React.FC<{
  values: number[];
  color?: string;
  height?: number;
}> = ({ values, color = '#B5F36B', height = 26 }) => {
  if (!values || values.length < 2) {
    return <div style={{ height }} className="w-full border-b border-dashed border-[#2C3847]" />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = 120;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = height - 3 - ((v - min) / span) * (height - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const last = pts[pts.length - 1].split(',');
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full overflow-visible" style={{ height }}>
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
        points={pts.join(' ')}
      />
      <circle cx={last[0]} cy={last[1]} r="2.8" fill={color} />
    </svg>
  );
};
