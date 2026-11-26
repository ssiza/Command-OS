import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Platform, PlatformTelemetry, TimeGranularity } from '../../../shared/types';
import { formatCompactNumber, formatMetricValue } from '../../lib/format';
import { DataBadge, PanelFrame } from '../ui/Primitives';

interface Props {
  platforms: Platform[];
  telemetry: Record<string, PlatformTelemetry>;
}

export const AnalyticsView: React.FC<Props> = ({ platforms, telemetry }) => {
  const [granularity, setGranularity] = useState<TimeGranularity>('daily');
  const [platformFilter, setPlatformFilter] = useState<string>('ALL');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');

  const activePlatforms = useMemo(
    () => platforms.filter((p) => telemetry[p.id] && telemetry[p.id].dataMode !== 'disconnected'),
    [platforms, telemetry]
  );

  const seriesKey = granularity === 'custom' ? 'daily' : granularity;

  const { mergedSeries, comparisonData, dataMode } = useMemo(() => {
    const targets =
      platformFilter === 'ALL'
        ? activePlatforms
        : activePlatforms.filter((p) => p.id === platformFilter);

    if (targets.length === 0) {
      return { mergedSeries: [], comparisonData: [], dataMode: 'disconnected' as const };
    }

    const modes = new Set(targets.map((p) => telemetry[p.id].dataMode));
    const mode = modes.has('live') && !modes.has('demo') ? ('live' as const) : ('demo' as const);

    const map = new Map<
      string,
      {
        label: string;
        revenue: number;
        transactions: number;
        users: number;
        orders: number;
        requests: number;
        engagement: number;
        count: number;
      }
    >();

    for (const p of targets) {
      const pts = telemetry[p.id]?.series[seriesKey] || [];
      for (const pt of pts) {
        if (granularity === 'custom') {
          const d = pt.timestamp.slice(0, 10);
          if (customStart && d < customStart) continue;
          if (customEnd && d > customEnd) continue;
        }
        const cur = map.get(pt.label) || {
          label: pt.label,
          revenue: 0,
          transactions: 0,
          users: 0,
          orders: 0,
          requests: 0,
          engagement: 0,
          count: 0,
        };
        cur.revenue += pt.revenue ?? 0;
        cur.transactions += pt.transactions ?? 0;
        cur.users += pt.users ?? 0;
        cur.orders += pt.orders ?? 0;
        cur.requests += pt.requests ?? 0;
        cur.engagement += pt.engagement ?? 0;
        cur.count += 1;
        map.set(pt.label, cur);
      }
    }

    const merged = Array.from(map.values()).map((r) => ({
      ...r,
      engagement: r.count > 0 ? Math.round(r.engagement / r.count) : 0,
    }));

    const comp = activePlatforms
      .map((p) => {
        const tel = telemetry[p.id];
        const rev = Object.values(tel.metrics).find((m) => (m.aggregationKey || m.key) === 'revenue')?.value ?? 0;
        const tx = Object.values(tel.metrics).find((m) => (m.aggregationKey || m.key) === 'transactions')?.value ?? 0;
        const usr = Object.values(tel.metrics).find((m) => (m.aggregationKey || m.key) === 'total_users')?.value ?? 0;
        return { name: p.name, revenue: rev, transactions: tx, users: usr };
      })
      .filter((c) => c.revenue > 0 || c.transactions > 0 || c.users > 0);

    return { mergedSeries: merged, comparisonData: comp, dataMode: mode };
  }, [activePlatforms, telemetry, platformFilter, seriesKey, granularity, customStart, customEnd]);

  return (
    <div className="space-y-3">
      {/* Analytics Filter Bar */}
      <div className="panel-surface p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-mono-tech font-semibold text-slate-300">SCOPE:</span>
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="bg-[#0B0F14] border border-[#2C3847] px-3 py-1.5 text-xs font-mono-tech text-white outline-none focus:border-[#55C7FF]"
          >
            <option value="ALL">AGGREGATED ECOSYSTEM ({activePlatforms.length} ACTIVE)</option>
            {activePlatforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.category})
              </option>
            ))}
          </select>

          <DataBadge mode={dataMode} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {granularity === 'custom' && (
            <div className="flex items-center gap-1.5 text-xs font-mono-tech">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="bg-[#0B0F14] border border-[#2C3847] px-2.5 py-1 text-slate-100"
              />
              <span className="text-slate-300">TO</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="bg-[#0B0F14] border border-[#2C3847] px-2.5 py-1 text-slate-100"
              />
            </div>
          )}
          <div className="flex border border-[#2C3847] bg-[#0B0F14]">
            {(['hourly', 'daily', 'weekly', 'monthly', 'custom'] as TimeGranularity[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`px-3 py-1.5 text-[11px] font-mono-tech uppercase ${
                  granularity === g
                    ? 'bg-[#B5F36B]/20 text-[#B5F36B] font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>

      {mergedSeries.length === 0 ? (
        <PanelFrame title="ANALYTICS ENGINE" code="ANA-00" badge={<DataBadge mode="disconnected" />}>
          <div className="p-12 text-center font-mono-tech text-xs text-slate-500">
            NO TELEMETRY SERIES AVAILABLE FOR THE SELECTED FILTER OR DATE RANGE.
          </div>
        </PanelFrame>
      ) : (
        <div className="grid grid-cols-12 gap-3">
          {/* Revenue Over Time */}
          <div className="col-span-12 lg:col-span-6">
            <PanelFrame title="REVENUE OVER TIME" code="FIN-REV" badge={<DataBadge mode={dataMode} />}>
              <div className="p-3 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={mergedSeries}>
                    <defs>
                      <linearGradient id="revArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#B5F36B" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#B5F36B" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#222B35" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" stroke="#94A3B8" tick={{ fontSize: 11, fill: '#94A3B8', fontFamily: 'JetBrains Mono' }} />
                    <YAxis
                      stroke="#94A3B8"
                      tick={{ fontSize: 11, fill: '#94A3B8', fontFamily: 'JetBrains Mono' }}
                      tickFormatter={(v) => `$${formatCompactNumber(Number(v))}`}
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0D1218', borderColor: '#3B4D63', color: '#F8FAFC', fontFamily: 'JetBrains Mono', fontSize: 12 }}
                      formatter={(v: number) => [formatMetricValue(v, 'currency'), 'REVENUE']}
                    />
                    <Area type="monotone" dataKey="revenue" stroke="#B5F36B" strokeWidth={2.5} fill="url(#revArea)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </PanelFrame>
          </div>

          {/* Transaction Volume */}
          <div className="col-span-12 lg:col-span-6">
            <PanelFrame title="TRANSACTION VOLUME" code="FIN-TX" badge={<DataBadge mode={dataMode} />}>
              <div className="p-3 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mergedSeries}>
                    <CartesianGrid stroke="#1C242E" strokeDasharray="2 3" vertical={false} />
                    <XAxis dataKey="label" stroke="#64748B" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                    <YAxis stroke="#64748B" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0A0D12', borderColor: '#314050', fontFamily: 'JetBrains Mono', fontSize: 11 }}
                    />
                    <Bar dataKey="transactions" name="TRANSACTIONS" fill="#55C7FF" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </PanelFrame>
          </div>

          {/* User Growth */}
          <div className="col-span-12 lg:col-span-6">
            <PanelFrame title="USER GROWTH TRAJECTORY" code="USR-GRO" badge={<DataBadge mode={dataMode} />}>
              <div className="p-3 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={mergedSeries}>
                    <CartesianGrid stroke="#1C242E" strokeDasharray="2 3" vertical={false} />
                    <XAxis dataKey="label" stroke="#64748B" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                    <YAxis
                      stroke="#64748B"
                      tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      tickFormatter={(v) => formatCompactNumber(Number(v))}
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0A0D12', borderColor: '#314050', fontFamily: 'JetBrains Mono', fontSize: 11 }}
                    />
                    <Line type="monotone" dataKey="users" name="REGISTERED USERS" stroke="#A78BFA" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </PanelFrame>
          </div>

          {/* Orders & Traffic/Engagement */}
          <div className="col-span-12 lg:col-span-6">
            <PanelFrame title="ORDERS & ENGAGEMENT INDEX" code="OPS-ENG" badge={<DataBadge mode={dataMode} />}>
              <div className="p-3 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={mergedSeries}>
                    <CartesianGrid stroke="#1C242E" strokeDasharray="2 3" vertical={false} />
                    <XAxis dataKey="label" stroke="#64748B" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                    <YAxis stroke="#64748B" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0A0D12', borderColor: '#314050', fontFamily: 'JetBrains Mono', fontSize: 11 }}
                    />
                    <Area type="monotone" dataKey="orders" name="ORDERS" stroke="#F59E0B" fill="#F59E0B22" strokeWidth={2} />
                    <Line type="monotone" dataKey="engagement" name="ENGAGEMENT %" stroke="#55C7FF" strokeWidth={1.5} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </PanelFrame>
          </div>

          {/* Revenue Comparison Between Businesses */}
          <div className="col-span-12">
            <PanelFrame title="REVENUE COMPARISON ACROSS BUSINESSES" code="CMP-BIZ" badge={<DataBadge mode={dataMode} />}>
              <div className="p-3 h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid stroke="#1C242E" strokeDasharray="2 3" horizontal={false} />
                    <XAxis
                      type="number"
                      stroke="#64748B"
                      tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      tickFormatter={(v) => `$${formatCompactNumber(Number(v))}`}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      stroke="#94A3B8"
                      tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0A0D12', borderColor: '#314050', fontFamily: 'JetBrains Mono', fontSize: 11 }}
                      formatter={(v: number) => [formatMetricValue(v, 'currency'), 'REVENUE']}
                    />
                    <Bar dataKey="revenue" fill="#B5F36B" radius={[0, 2, 2, 0]} barSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </PanelFrame>
          </div>
        </div>
      )}
    </div>
  );
};
