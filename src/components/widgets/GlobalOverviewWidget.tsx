import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { Integration, Platform, PlatformTelemetry } from '../../../shared/types';
import { computeGlobalKPIs } from '../../lib/aggregation';
import { formatMetricValue, formatRelativeTime } from '../../lib/format';
import { AnimatedNumber, DataBadge, PanelFrame } from '../ui/Primitives';

interface Props {
  platforms: Platform[];
  integrations: Integration[];
  telemetry: Record<string, PlatformTelemetry>;
  demoEnabled: boolean;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
}

export const GlobalOverviewWidget: React.FC<Props> = ({
  platforms,
  integrations,
  telemetry,
  demoEnabled,
  dragHandleProps,
}) => {
  const kpis = computeGlobalKPIs(platforms, integrations, telemetry);
  const anyLive = integrations.some((i) => i.status === 'connected' && i.dataSourceKind === 'live');
  const overallMode = anyLive ? 'live' : demoEnabled ? 'demo' : 'disconnected';

  return (
    <PanelFrame
      title="GLOBAL ECOSYSTEM TELEMETRY"
      code="SEC-01"
      badge={<DataBadge mode={overallMode} />}
      dragHandleProps={dragHandleProps}
      actions={
        <span className="text-[11px] font-mono-tech text-slate-300">
          {platforms.length} NODES // COMPATIBLE METRIC AGGREGATION
        </span>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#222B35]">
        {kpis.map((kpi) => {
          const isPositive = (kpi.changePct ?? 0) > 0;
          const isNegative = (kpi.changePct ?? 0) < 0;
          const isPending = kpi.id === 'kpi-pending';
          const trendColor = isPending
            ? isNegative
              ? 'text-[#B5F36B]'
              : isPositive
                ? 'text-amber-300'
                : 'text-slate-300'
            : isPositive
              ? 'text-[#B5F36B]'
              : isNegative
                ? 'text-red-400'
                : 'text-slate-300';

          return (
            <div
              key={kpi.id}
              className="relative p-4 bg-[#10151B] hover:bg-[#151D26] transition-colors flex flex-col justify-between min-h-[118px]"
            >
              {/* Left color indicator bar */}
              <div
                className="absolute left-0 top-3 bottom-3 w-[3px]"
                style={{
                  backgroundColor:
                    kpi.dataMode === 'disconnected' ? '#334155' : kpi.accentColor,
                }}
              />

              <div className="flex items-center justify-between gap-2 pl-2">
                <span className="text-[11px] font-mono-tech font-semibold tracking-wider text-slate-300">
                  {kpi.label}
                </span>
                <span className="text-[10px] font-mono-tech text-slate-400 shrink-0">
                  {kpi.lastUpdatedAt ? formatRelativeTime(kpi.lastUpdatedAt) : '—'}
                </span>
              </div>

              <div className="my-2 pl-2">
                {kpi.value !== null ? (
                  <div className="text-2xl font-bold tracking-tight text-white">
                    <AnimatedNumber value={kpi.value} format={kpi.format} />
                  </div>
                ) : (
                  <div className="text-sm font-mono-tech text-slate-400 py-1">NO TELEMETRY</div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pl-2 text-xs font-mono-tech">
                {kpi.id === 'kpi-platforms' ? (
                  <span className="text-[#7CD6FF] truncate">
                    {kpi.contributingNames[0]}
                  </span>
                ) : kpi.changePct !== undefined && kpi.value !== null ? (
                  <span className={`inline-flex items-center gap-1 font-medium ${trendColor}`}>
                    {isPositive ? (
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    ) : isNegative ? (
                      <ArrowDownRight className="w-3.5 h-3.5" />
                    ) : (
                      <Minus className="w-3.5 h-3.5" />
                    )}
                    {Math.abs(kpi.changePct)}%
                    {kpi.previousValue !== undefined && (
                      <span className="text-slate-400 ml-1 text-[11px]">
                        vs {formatMetricValue(kpi.previousValue, kpi.format)}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-slate-400 text-[11px]">AWAITING LINK</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </PanelFrame>
  );
};
