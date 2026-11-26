import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { Integration, Platform, PlatformTelemetry } from '../../../shared/types';
import { formatRelativeTime } from '../../lib/format';
import { DataBadge, PanelFrame } from '../ui/Primitives';

interface Props {
  platforms: Platform[];
  integrations: Integration[];
  telemetry: Record<string, PlatformTelemetry>;
  onSyncPlatform: (platformId: string) => void;
  onInspectPlatform: (platformId: string) => void;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
}

export const SystemMonitorWidget: React.FC<Props> = ({
  platforms,
  integrations,
  telemetry,
  onSyncPlatform,
  onInspectPlatform,
  dragHandleProps,
}) => {
  const nominalCount = platforms.filter((p) => telemetry[p.id]?.health.status === 'nominal').length;

  return (
    <PanelFrame
      title="LIVE SYSTEM & INTEGRATION MONITOR"
      code="SYS-03"
      badge={
        <span className="text-[11px] font-mono-tech font-semibold text-[#B5F36B] bg-[#B5F36B]/12 border border-[#B5F36B]/40 px-2 py-0.5">
          {nominalCount}/{platforms.length} NOMINAL
        </span>
      }
      dragHandleProps={dragHandleProps}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#222B35] bg-[#0D1218] text-[11px] font-mono-tech text-slate-300 uppercase tracking-wider">
              <th className="py-2.5 px-3.5">NODE</th>
              <th className="py-2.5 px-2">STATE</th>
              <th className="py-2.5 px-2 text-right">AVAIL</th>
              <th className="py-2.5 px-2 text-right">LATENCY</th>
              <th className="py-2.5 px-2 text-right">REQ/M</th>
              <th className="py-2.5 px-2 text-right">FAIL</th>
              <th className="py-2.5 px-3.5 text-right">SYNC</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D2630] text-xs font-mono-tech">
            {platforms.map((plat) => {
              const tel = telemetry[plat.id];
              const int = integrations.find((i) => i.platformId === plat.id);
              const health = tel?.health;
              const status = health?.status || 'unlinked';

              const statusColor =
                status === 'nominal'
                  ? 'text-[#B5F36B]'
                  : status === 'degraded'
                    ? 'text-amber-300'
                    : status === 'offline'
                      ? 'text-red-400'
                      : 'text-slate-400';

              const dotColor =
                status === 'nominal'
                  ? 'bg-[#B5F36B]'
                  : status === 'degraded'
                    ? 'bg-amber-400'
                    : status === 'offline'
                      ? 'bg-red-500'
                      : 'bg-slate-500';

              return (
                <tr
                  key={plat.id}
                  onClick={() => onInspectPlatform(plat.id)}
                  className="hover:bg-[#161F29] cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-3.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${dotColor} ${
                          status === 'nominal' ? 'animate-pulse-dot' : ''
                        }`}
                      />
                      <span className="font-bold text-slate-100">{plat.name}</span>
                      <DataBadge mode={tel?.dataMode || 'disconnected'} />
                    </div>
                  </td>
                  <td className={`py-2.5 px-2 uppercase text-[11px] font-semibold ${statusColor}`}>
                    {status}
                  </td>
                  <td className="py-2.5 px-2 text-right text-slate-100">
                    {health?.availabilityPct !== null && health?.availabilityPct !== undefined
                      ? `${health.availabilityPct.toFixed(2)}%`
                      : '—'}
                  </td>
                  <td className="py-2.5 px-2 text-right font-semibold">
                    {health?.latencyMs !== null && health?.latencyMs !== undefined ? (
                      <span
                        className={
                          health.latencyMs < 60
                            ? 'text-[#B5F36B]'
                            : health.latencyMs < 150
                              ? 'text-[#7CD6FF]'
                              : 'text-amber-300'
                        }
                      >
                        {health.latencyMs}ms
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-right text-slate-200">
                    {health?.requestsPerMin !== null && health?.requestsPerMin !== undefined
                      ? health.requestsPerMin
                      : '—'}
                  </td>
                  <td className="py-2.5 px-2 text-right">
                    {health?.failedRequests24h !== null && health?.failedRequests24h !== undefined ? (
                      <span className={health.failedRequests24h > 5 ? 'text-amber-300' : 'text-slate-300'}>
                        {health.failedRequests24h}
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                      <span>{formatRelativeTime(health?.lastSyncAt)}</span>
                      {int?.endpointUrl && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSyncPlatform(plat.id);
                          }}
                          title="Force Sync Now"
                          className="p-1 border border-[#2C3847] hover:border-[#55C7FF] text-slate-200 hover:text-[#55C7FF]"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </PanelFrame>
  );
};
