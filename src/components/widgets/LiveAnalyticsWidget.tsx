import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Platform, PlatformTelemetry, TimeGranularity } from '../../../shared/types';
import { formatCompactNumber, formatMetricValue } from '../../lib/format';
import { DataBadge, PanelFrame } from '../ui/Primitives';

type ChartMetric = 'revenue' | 'transactions' | 'users' | 'orders' | 'requests' | 'engagement' | 'comparison';

interface Props {
  platforms: Platform[];
  telemetry: Record<string, PlatformTelemetry>;
  initialMetric?: ChartMetric;
  initialGranularity?: TimeGranularity;
  heightMode?: 'compact' | 'standard' | 'tall';
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
}

export const LiveAnalyticsWidget: React.FC<Props> = ({
  platforms,
  telemetry,
  initialMetric = 'revenue',
  initialGranularity = 'hourly',
  heightMode = 'standard',
  dragHandleProps,
}) => {
  const [metric, setMetric] = useState<ChartMetric>(initialMetric);
  const [granularity, setGranularity] = useState<TimeGranularity>(initialGranularity);
  const [selectedPlatformId, setSelectedPlatformId] = useState<string>('ALL');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');

  const activePlatforms = useMemo(
    () =>
      platforms.filter((p) => {
        const t = telemetry[p.id];
        return t && t.dataMode !== 'disconnected';
      }),
    [platforms, telemetry]
  );

  const seriesKey = granularity === 'custom' ? 'daily' : granularity;

  const { chartData, dataMode } = useMemo(() => {
    const targets =
      selectedPlatformId === 'ALL'
        ? activePlatforms
        : activePlatforms.filter((p) => p.id === selectedPlatformId);

    if (targets.length === 0) {
      return { chartData: [], dataMode: 'disconnected' as const };
    }

    const modes = new Set(targets.map((p) => telemetry[p.id].dataMode));
    const mode = modes.has('live') && !modes.has('demo') ? ('live' as const) : ('demo' as const);

    if (metric === 'comparison') {
      const rows = targets
        .map((p) => {
          const tel = telemetry[p.id];
          const revMetric = Object.values(tel.metrics).find(
            (m) => (m.aggregationKey || m.key) === 'revenue'
          );
          const txMetric = Object.values(tel.metrics).find(
            (m) => (m.aggregationKey || m.key) === 'transactions'
          );
          return {
            name: p.name,
            revenue: revMetric?.value ?? 0,
            transactions: txMetric?.value ?? 0,
            color: p.accentColor,
          };
        })
        .filter((r) => r.revenue > 0 || r.transactions > 0);
      return { chartData: rows, dataMode: mode };
    }

    const bucketMap = new Map<string, { label: string; timestamp: string; value: number; secondary: number }>();

    for (const plat of targets) {
      const pts = telemetry[plat.id]?.series[seriesKey] || [];
      for (const pt of pts) {
        if (granularity === 'custom') {
          const d = pt.timestamp.slice(0, 10);
          if (customStart && d < customStart) continue;
          if (customEnd && d > customEnd) continue;
        }
        const existing = bucketMap.get(pt.label) || {
          label: pt.label,
          timestamp: pt.timestamp,
          value: 0,
          secondary: 0,
        };
        const rawVal =
          metric === 'revenue'
            ? pt.revenue ?? 0
            : metric === 'transactions'
              ? pt.transactions ?? 0
              : metric === 'users'
                ? pt.users ?? 0
                : metric === 'orders'
                  ? pt.orders ?? 0
                  : metric === 'requests'
                    ? pt.requests ?? 0
                    : pt.engagement ?? 0;

        existing.value += rawVal;
        existing.secondary += pt.activeUsers ?? pt.latencyMs ?? 0;
        bucketMap.set(pt.label, existing);
      }
    }

    const list = Array.from(bucketMap.values());
    if (metric === 'engagement' && targets.length > 1) {
      for (const row of list) row.value = Math.round(row.value / targets.length);
    }

    return { chartData: list, dataMode: mode };
  }, [activePlatforms, telemetry, selectedPlatformId, metric, seriesKey, granularity, customStart, customEnd]);

  const activeColor =
    selectedPlatformId !== 'ALL'
      ? platforms.find((p) => p.id === selectedPlatformId)?.accentColor || '#B5F36B'
      : metric === 'revenue'
        ? '#B5F36B'
        : metric === 'users'
          ? '#A78BFA'
          : '#55C7FF';

  const chartHeight = heightMode === 'tall' ? 340 : heightMode === 'compact' ? 220 : 290;

  return (
    <PanelFrame
      title="LIVE MULTI-PLATFORM ANALYTICS"
      code="ANA-02"
      badge={<DataBadge mode={dataMode} />}
      dragHandleProps={dragHandleProps}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedPlatformId}
            onChange={(e) => setSelectedPlatformId(e.target.value)}
            className="bg-[#0B0F14] border border-[#2C3847] text-[11px] font-mono-tech text-slate-100 px-2 py-1 outline-none focus:border-[#55C7FF]"
          >
            <option value="ALL">AGGREGATED (ALL)</option>
            {activePlatforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as ChartMetric)}
            className="bg-[#0B0F14] border border-[#2C3847] text-[11px] font-mono-tech text-slate-100 px-2 py-1 outline-none focus:border-[#B5F36B]"
          >
            <option value="revenue">REVENUE</option>
            <option value="transactions">TRANSACTIONS</option>
            <option value="users">USER GROWTH</option>
            <option value="orders">ORDERS</option>
            <option value="requests">REQUEST VOLUME</option>
            <option value="engagement">ENGAGEMENT INDEX</option>
            <option value="comparison">BUSINESS COMPARISON</option>
          </select>

          <div className="flex border border-[#2C3847] bg-[#0B0F14]">
            {(['hourly', 'daily', 'weekly', 'monthly', 'custom'] as TimeGranularity[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`px-2 py-1 text-[11px] font-mono-tech uppercase transition-colors ${
                  granularity === g
                    ? 'bg-[#B5F36B]/20 text-[#B5F36B] font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {g === 'custom' ? 'RNG' : g.slice(0, 1)}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <div className="p-4">
        {granularity === 'custom' && (
          <div className="flex items-center gap-2 mb-3 text-xs font-mono-tech text-slate-300">
            <span>RANGE:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="bg-[#0B0F14] border border-[#2C3847] px-2 py-1 text-slate-100"
            />
            <span>→</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="bg-[#0B0F14] border border-[#2C3847] px-2 py-1 text-slate-100"
            />
          </div>
        )}

        {chartData.length === 0 ? (
          <div
            style={{ height: chartHeight }}
            className="flex flex-col items-center justify-center border border-dashed border-[#2C3847] text-xs font-mono-tech text-slate-400"
          >
            <span>NO COMPATIBLE TELEMETRY AVAILABLE FOR SELECTION</span>
            <span className="text-[11px] mt-1 text-slate-500">
              CONNECT AN INTEGRATION OR ENABLE DEMO DATA IN SETTINGS
            </span>
          </div>
        ) : (
          <div style={{ width: '100%', height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              {metric === 'comparison' ? (
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                  <CartesianGrid stroke="#222B35" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    stroke="#94A3B8"
                    tick={{ fontSize: 11, fill: '#CBD5E1', fontFamily: 'JetBrains Mono' }}
                  />
                  <YAxis
                    stroke="#94A3B8"
                    tick={{ fontSize: 11, fill: '#94A3B8', fontFamily: 'JetBrains Mono' }}
                    tickFormatter={(v) => formatCompactNumber(Number(v))}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D1218',
                      borderColor: '#3B4D63',
                      color: '#F8FAFC',
                      fontFamily: 'JetBrains Mono',
                      fontSize: '12px',
                    }}
                    formatter={(val: number, name: string) => [
                      name === 'revenue' ? formatMetricValue(val, 'currency') : formatCompactNumber(val),
                      name.toUpperCase(),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono' }} />
                  <Bar dataKey="revenue" name="REVENUE ($)" fill="#B5F36B" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="transactions" name="TRANSACTIONS" fill="#55C7FF" radius={[2, 2, 0, 0]} />
                </BarChart>
              ) : (
                <AreaChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                  <defs>
                    <linearGradient id={`grad-${metric}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={activeColor} stopOpacity={0.38} />
                      <stop offset="95%" stopColor={activeColor} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#222B35" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#94A3B8"
                    tick={{ fontSize: 11, fill: '#94A3B8', fontFamily: 'JetBrains Mono' }}
                    minTickGap={18}
                  />
                  <YAxis
                    stroke="#94A3B8"
                    tick={{ fontSize: 11, fill: '#94A3B8', fontFamily: 'JetBrains Mono' }}
                    tickFormatter={(v) =>
                      metric === 'revenue' ? `$${formatCompactNumber(Number(v))}` : formatCompactNumber(Number(v))
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D1218',
                      borderColor: '#3B4D63',
                      color: '#F8FAFC',
                      fontFamily: 'JetBrains Mono',
                      fontSize: '12px',
                    }}
                    formatter={(val: number) => [
                      metric === 'revenue'
                        ? formatMetricValue(val, 'currency')
                        : formatCompactNumber(val),
                      metric.toUpperCase(),
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={activeColor}
                    strokeWidth={2.5}
                    fill={`url(#grad-${metric})`}
                    animationDuration={450}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </PanelFrame>
  );
};
