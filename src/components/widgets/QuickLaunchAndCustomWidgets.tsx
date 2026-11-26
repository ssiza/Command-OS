import React from 'react';
import { AlertTriangle, Check, ExternalLink, Pin, Star } from 'lucide-react';
import type {
  AlertRule,
  AlertTrigger,
  Integration,
  Platform,
  PlatformTelemetry,
} from '../../../shared/types';
import { formatMetricValue, formatRelativeTime } from '../../lib/format';
import { DataBadge, MiniSparkline, PanelFrame } from '../ui/Primitives';

export const QuickLaunchWidget: React.FC<{
  platforms: Platform[];
  telemetry: Record<string, PlatformTelemetry>;
  onLaunch: (p: Platform) => void;
  onNavigatePlatforms: () => void;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
}> = ({ platforms, telemetry, onLaunch, onNavigatePlatforms, dragHandleProps }) => {
  const sorted = [...platforms].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
    return a.sortOrder - b.sortOrder;
  });

  return (
    <PanelFrame
      title="PLATFORM QUICK LAUNCH MATRIX"
      code="OPS-06"
      dragHandleProps={dragHandleProps}
      actions={
        <button
          type="button"
          onClick={onNavigatePlatforms}
          className="text-[11px] font-mono-tech font-semibold text-[#7CD6FF] hover:underline"
        >
          MANAGE ALL ({platforms.length}) →
        </button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3">
        {sorted.slice(0, 6).map((plat) => {
          const tel = telemetry[plat.id];
          const pts = tel?.series.hourly.slice(-10).map((s) => s.revenue || s.requests || 0) || [];
          return (
            <button
              key={plat.id}
              type="button"
              onClick={() => onLaunch(plat)}
              className="group text-left bg-[#151C25] border border-[#2B3746] hover:border-[#55C7FF] hover:bg-[#19222D] p-3 transition-all flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: plat.accentColor }}
                    />
                    <span className="font-mono-tech font-bold text-sm text-white truncate">
                      {plat.name}
                    </span>
                    {plat.isPinned && <Pin className="w-3 h-3 text-[#B5F36B]" />}
                    {plat.isFavorite && <Star className="w-3 h-3 text-amber-400 fill-amber-400" />}
                  </div>
                  <div className="text-[11px] font-mono-tech text-slate-300 mt-1 truncate">
                    {plat.category} · {plat.adminDashboardUrl.replace(/^https?:\/\//, '')}
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-[#B5F36B] shrink-0 transition-colors" />
              </div>

              <div className="flex items-end justify-between gap-2">
                <DataBadge mode={tel?.dataMode || 'disconnected'} />
                <div className="w-24">
                  <MiniSparkline values={pts} color={plat.accentColor} height={22} />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </PanelFrame>
  );
};

export const CustomMetricsWidget: React.FC<{
  platforms: Platform[];
  integrations: Integration[];
  telemetry: Record<string, PlatformTelemetry>;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
}> = ({ platforms, integrations, telemetry, dragHandleProps }) => {
  const customCards = platforms.flatMap((plat) => {
    const int = integrations.find((i) => i.platformId === plat.id);
    const tel = telemetry[plat.id];
    if (!int || !tel || tel.dataMode === 'disconnected') return [];
    return int.approvedMetrics
      .filter((m) => m.approved && m.showOnHomepage)
      .map((m) => ({
        platform: plat,
        def: m,
        val: tel.metrics[m.key],
      }))
      .filter((item) => item.val !== undefined);
  });

  return (
    <PanelFrame
      title="APPROVED HOMEPAGE METRIC MODULES"
      code="CUS-07"
      dragHandleProps={dragHandleProps}
    >
      {customCards.length === 0 ? (
        <div className="p-6 text-center text-xs font-mono-tech text-slate-400">
          NO APPROVED METRICS PINNED TO HOMEPAGE — CONFIGURE IN INTEGRATIONS
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3">
          {customCards.map(({ platform, def, val }) => (
            <div
              key={`${platform.id}-${def.key}`}
              className="bg-[#151C25] border border-[#2B3746] p-3 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-mono-tech font-bold">
                <span style={{ color: def.accentColor || platform.accentColor }}>{platform.name}</span>
                <DataBadge mode={val.dataMode} />
              </div>
              <div className="text-xs font-mono-tech text-slate-300 mt-1.5 truncate">{def.label}</div>
              <div className="text-xl font-mono-tech font-bold text-white mt-1">
                {formatMetricValue(val.value, def.format)}
              </div>
            </div>
          ))}
        </div>
      )}
    </PanelFrame>
  );
};

export const AlertsFeedWidget: React.FC<{
  rules: AlertRule[];
  triggers: AlertTrigger[];
  onAck: (id: string) => void;
  onNavigateSettings: () => void;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
}> = ({ rules, triggers, onAck, onNavigateSettings, dragHandleProps }) => {
  const activeCount = triggers.filter((t) => !t.acknowledged).length;

  return (
    <PanelFrame
      title="ALERTS & THRESHOLD WATCH"
      code="ALT-08"
      badge={
        activeCount > 0 ? (
          <span className="text-[11px] font-mono-tech font-semibold text-red-300 border border-red-400/50 bg-red-500/15 px-2 py-0.5">
            {activeCount} ACTIVE
          </span>
        ) : (
          <span className="text-[11px] font-mono-tech font-semibold text-[#B5F36B] border border-[#B5F36B]/40 bg-[#B5F36B]/15 px-2 py-0.5">
            ALL CLEAR
          </span>
        )
      }
      dragHandleProps={dragHandleProps}
      actions={
        <button
          type="button"
          onClick={onNavigateSettings}
          className="text-[11px] font-mono-tech font-semibold text-[#7CD6FF] hover:underline"
        >
          RULES ({rules.filter((r) => r.enabled).length})
        </button>
      }
    >
      <div className="p-3 space-y-2 max-h-[240px] overflow-y-auto">
        {triggers.length === 0 ? (
          <div className="py-6 text-center text-xs font-mono-tech text-slate-300">
            NO THRESHOLD BREACHES DETECTED ({rules.filter((r) => r.enabled).length} RULES ARMED)
          </div>
        ) : (
          triggers.slice(0, 8).map((trig) => (
            <div
              key={trig.id}
              className={`border p-2.5 flex items-start justify-between gap-2 text-xs font-mono-tech ${
                trig.acknowledged
                  ? 'bg-[#151C25] border-[#2B3746] opacity-65'
                  : trig.severity === 'critical'
                    ? 'bg-red-500/15 border-red-400/55'
                    : 'bg-amber-500/15 border-amber-400/50'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    trig.severity === 'critical' ? 'text-red-400' : 'text-amber-300'
                  }`}
                />
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{trig.ruleName}</div>
                  <div className="text-[11px] text-slate-200 mt-0.5">{trig.message}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {formatRelativeTime(trig.triggeredAt)}
                  </div>
                </div>
              </div>
              {!trig.acknowledged && (
                <button
                  type="button"
                  onClick={() => onAck(trig.id)}
                  title="Acknowledge"
                  className="p-1.5 border border-[#2C3847] hover:border-[#B5F36B] text-slate-200 hover:text-[#B5F36B]"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </PanelFrame>
  );
};
