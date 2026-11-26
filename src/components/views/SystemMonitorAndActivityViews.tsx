import React, { useMemo, useState } from 'react';
import { Pause, Play, RefreshCw, Search } from 'lucide-react';
import type {
  ActivityEvent,
  EventCategory,
  EventSeverity,
  Integration,
  Platform,
  PlatformTelemetry,
} from '../../../shared/types';
import { formatRelativeTime, formatTimestampShort } from '../../lib/format';
import { DataBadge, MiniSparkline, PanelFrame } from '../ui/Primitives';

export const SystemMonitorView: React.FC<{
  platforms: Platform[];
  integrations: Integration[];
  telemetry: Record<string, PlatformTelemetry>;
  onSyncPlatform: (platformId: string) => void;
  onGoToIntegration: (platformId: string) => void;
}> = ({ platforms, integrations, telemetry, onSyncPlatform, onGoToIntegration }) => {
  const nominal = platforms.filter((p) => telemetry[p.id]?.health.status === 'nominal').length;
  const degraded = platforms.filter((p) => telemetry[p.id]?.health.status === 'degraded').length;
  const offline = platforms.filter((p) => telemetry[p.id]?.health.status === 'offline').length;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono-tech">
        <div className="bg-[#10151B] border border-[#222B35] p-3">
          <div className="text-[10px] text-slate-400">NOMINAL NODES</div>
          <div className="text-2xl font-bold text-[#B5F36B] mt-1">{nominal}</div>
        </div>
        <div className="bg-[#10151B] border border-[#222B35] p-3">
          <div className="text-[10px] text-slate-400">DEGRADED NODES</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{degraded}</div>
        </div>
        <div className="bg-[#10151B] border border-[#222B35] p-3">
          <div className="text-[10px] text-slate-400">OFFLINE / ERROR</div>
          <div className="text-2xl font-bold text-red-400 mt-1">{offline}</div>
        </div>
        <div className="bg-[#10151B] border border-[#222B35] p-3">
          <div className="text-[10px] text-slate-400">LIVE INTEGRATIONS</div>
          <div className="text-2xl font-bold text-[#55C7FF] mt-1">
            {integrations.filter((i) => i.status === 'connected').length}
          </div>
        </div>
      </div>

      <PanelFrame title="INFRASTRUCTURE, API AVAILABILITY & SYNC HEALTH" code="MON-01">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 p-3">
          {platforms.map((plat) => {
            const tel = telemetry[plat.id];
            const int = integrations.find((i) => i.platformId === plat.id);
            const h = tel?.health;
            const latSeries = tel?.series.hourly.slice(-12).map((s) => s.latencyMs || 0) || [];

            return (
              <div
                key={plat.id}
                className="bg-[#151C25] border border-[#2B3746] p-3.5 space-y-3 font-mono-tech"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: plat.accentColor }}
                    />
                    <span className="font-bold text-sm text-white">{plat.name}</span>
                  </div>
                  <DataBadge mode={tel?.dataMode || 'disconnected'} />
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="bg-[#0D1218] border border-[#24303D] p-2">
                    <div className="text-slate-400">AVAIL</div>
                    <div className="text-white font-bold mt-0.5">
                      {h?.availabilityPct !== null && h?.availabilityPct !== undefined
                        ? `${h.availabilityPct.toFixed(2)}%`
                        : '—'}
                    </div>
                  </div>
                  <div className="bg-[#0D1218] border border-[#24303D] p-2">
                    <div className="text-slate-400">LATENCY</div>
                    <div className="text-[#7CD6FF] font-bold mt-0.5">
                      {h?.latencyMs !== null && h?.latencyMs !== undefined ? `${h.latencyMs}ms` : '—'}
                    </div>
                  </div>
                  <div className="bg-[#0D1218] border border-[#24303D] p-2">
                    <div className="text-slate-400">ERR RATE</div>
                    <div className="text-amber-300 font-bold mt-0.5">
                      {h?.errorRatePct !== null && h?.errorRatePct !== undefined
                        ? `${h.errorRatePct}%`
                        : '—'}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-[9px] text-slate-500 mb-1">LATENCY PROFILE (12H)</div>
                  <MiniSparkline values={latSeries} color={plat.accentColor} height={24} />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#1A222B] text-[10px]">
                  <span className="text-slate-500">
                    SYNC: {formatRelativeTime(h?.lastSyncAt)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {int?.endpointUrl && (
                      <button
                        type="button"
                        onClick={() => onSyncPlatform(plat.id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#222B35] hover:border-[#55C7FF] text-slate-200"
                      >
                        <RefreshCw className="w-2.5 h-2.5" />
                        SYNC
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onGoToIntegration(plat.id)}
                      className="px-2 py-0.5 border border-[#A78BFA]/40 text-[#A78BFA] hover:bg-[#A78BFA]/10"
                    >
                      CONFIG
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </PanelFrame>
    </div>
  );
};

export const ActivityView: React.FC<{
  events: ActivityEvent[];
  platforms: Platform[];
  paused: boolean;
  onTogglePause: () => void;
}> = ({ events, platforms, paused, onTogglePause }) => {
  const [search, setSearch] = useState('');
  const [platformId, setPlatformId] = useState('ALL');
  const [category, setCategory] = useState<'ALL' | EventCategory>('ALL');
  const [severity, setSeverity] = useState<'ALL' | EventSeverity>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (platformId !== 'ALL' && e.platformId !== platformId) return false;
      if (category !== 'ALL' && e.category !== category) return false;
      if (severity !== 'ALL' && e.severity !== severity) return false;
      if (!q) return true;
      return (
        e.description.toLowerCase().includes(q) ||
        e.platformName.toLowerCase().includes(q) ||
        (e.code || '').toLowerCase().includes(q)
      );
    });
  }, [events, search, platformId, category, severity]);

  return (
    <div className="space-y-3">
      <div className="bg-[#10151B] border border-[#222B35] p-3 flex flex-wrap items-center justify-between gap-2 font-mono-tech">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="FILTER EVENT LOGS..."
              className="bg-[#080A0D] border border-[#222B35] pl-8 pr-3 py-1 text-xs text-slate-200 outline-none w-60"
            />
          </div>
          <select
            value={platformId}
            onChange={(e) => setPlatformId(e.target.value)}
            className="bg-[#080A0D] border border-[#222B35] px-2 py-1 text-xs text-slate-200 outline-none"
          >
            <option value="ALL">ALL PLATFORMS</option>
            {platforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as any)}
            className="bg-[#080A0D] border border-[#222B35] px-2 py-1 text-xs text-slate-200 outline-none"
          >
            <option value="ALL">ALL CATEGORIES</option>
            <option value="transaction">TRANSACTION</option>
            <option value="registration">REGISTRATION</option>
            <option value="order">ORDER</option>
            <option value="payment">PAYMENT</option>
            <option value="failed_op">FAILED OP</option>
            <option value="api">API</option>
            <option value="integration">INTEGRATION</option>
            <option value="warning">WARNING</option>
            <option value="sync">SYNC</option>
          </select>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value as any)}
            className="bg-[#080A0D] border border-[#222B35] px-2 py-1 text-xs text-slate-200 outline-none"
          >
            <option value="ALL">ALL SEVERITIES</option>
            <option value="success">SUCCESS</option>
            <option value="info">INFO</option>
            <option value="warning">WARNING</option>
            <option value="error">ERROR</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onTogglePause}
          className="inline-flex items-center gap-1.5 px-3 py-1 text-xs border border-[#222B35] hover:border-[#55C7FF] bg-[#080A0D] text-slate-200"
        >
          {paused ? <Play className="w-3.5 h-3.5 text-[#B5F36B]" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
          {paused ? 'RESUME STREAM' : 'PAUSE STREAM'}
        </button>
      </div>

      <PanelFrame title={`EVENT TELEMETRY LOG (${filtered.length} ENTRIES)`} code="ACT-01">
        <div className="max-h-[640px] overflow-y-auto divide-y divide-[#1E2733] font-mono-tech text-xs">
          {filtered.map((ev) => (
            <div key={ev.id} className="px-3.5 py-2.5 flex items-center gap-3 hover:bg-[#161F2A]">
              <span className="text-[11px] text-slate-300 shrink-0">
                {formatTimestampShort(ev.timestamp)}
              </span>
              <span
                className="px-2 py-0.5 text-[11px] font-bold border shrink-0 w-32 text-center truncate"
                style={{
                  color: ev.platformColor,
                  borderColor: `${ev.platformColor}60`,
                  backgroundColor: `${ev.platformColor}18`,
                }}
              >
                {ev.platformName}
              </span>
              <span className="text-[11px] uppercase text-slate-300 w-28 shrink-0">
                {ev.category}
              </span>
              <span className="text-slate-100 flex-1">{ev.description}</span>
              <DataBadge mode={ev.dataMode} />
            </div>
          ))}
        </div>
      </PanelFrame>
    </div>
  );
};
