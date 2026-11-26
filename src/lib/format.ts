import type { MetricFormat } from '../../shared/types';

export function formatMetricValue(value: number | null | undefined, format: MetricFormat): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  switch (format) {
    case 'currency':
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: value >= 1000 ? 0 : 2,
      }).format(value);
    case 'percent':
      return `${value.toFixed(2)}%`;
    case 'ms':
      return `${Math.round(value)}ms`;
    case 'number':
    default:
      return new Intl.NumberFormat('en-US').format(Math.round(value));
  }
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}K`;
  return new Intl.NumberFormat('en-US').format(Math.round(value));
}

export function formatTimestampShort(iso?: string): string {
  if (!iso) return 'NEVER';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatRelativeTime(iso?: string): string {
  if (!iso) return 'NEVER';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 5) return 'JUST NOW';
  if (diffSec < 60) return `${diffSec}s AGO`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m AGO`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h AGO`;
  return `${Math.floor(diffSec / 86400)}d AGO`;
}
