import React, { useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { ActivityEvent, EventSeverity } from '../../../shared/types';
import { formatTimestampShort } from '../../lib/format';
import { DataBadge, PanelFrame } from '../ui/Primitives';

interface Props {
  events: ActivityEvent[];
  paused: boolean;
  onTogglePause: () => void;
  maxItems?: number;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
}

export const ActivityStreamWidget: React.FC<Props> = ({
  events,
  paused,
  onTogglePause,
  maxItems = 40,
  dragHandleProps,
}) => {
  const [severityFilter, setSeverityFilter] = useState<'ALL' | EventSeverity>('ALL');
  const [platformFilter, setPlatformFilter] = useState<string>('ALL');

  const uniquePlatforms = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of events) map.set(ev.platformId, ev.platformName);
    return Array.from(map.entries());
  }, [events]);

  const filtered = useMemo(() => {
    return events
      .filter((e) => (severityFilter === 'ALL' ? true : e.severity === severityFilter))
      .filter((e) => (platformFilter === 'ALL' ? true : e.platformId === platformFilter))
      .slice(0, maxItems);
  }, [events, severityFilter, platformFilter, maxItems]);

  const sevStyles: Record<EventSeverity, string> = {
    success: 'text-[#B5F36B] border-[#B5F36B]/45 bg-[#B5F36B]/15',
    info: 'text-[#7CD6FF] border-[#55C7FF]/45 bg-[#55C7FF]/15',
    warning: 'text-amber-300 border-amber-400/50 bg-amber-500/15',
    error: 'text-red-300 border-red-400/55 bg-red-500/15',
  };

  return (
    <PanelFrame
      title="LIVE ACTIVITY TELEMETRY STREAM"
      code="EVT-04"
      badge={
        paused ? (
          <span className="text-[11px] font-mono-tech font-semibold text-amber-300 border border-amber-400/45 bg-amber-500/15 px-2 py-0.5">
            PAUSED
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech font-semibold text-[#B5F36B] border border-[#B5F36B]/45 bg-[#B5F36B]/15 px-2 py-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#B5F36B] animate-pulse-dot" />
            STREAMING
          </span>
        )
      }
      dragHandleProps={dragHandleProps}
      actions={
        <div className="flex items-center gap-1.5">
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="bg-[#0B0F14] border border-[#2C3847] text-[11px] font-mono-tech text-slate-100 px-2 py-1 outline-none focus:border-[#55C7FF]"
          >
            <option value="ALL">ALL NODES</option>
            {uniquePlatforms.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | EventSeverity)}
            className="bg-[#0B0F14] border border-[#2C3847] text-[11px] font-mono-tech text-slate-100 px-2 py-1 outline-none focus:border-[#55C7FF]"
          >
            <option value="ALL">ALL SEV</option>
            <option value="success">SUCCESS</option>
            <option value="info">INFO</option>
            <option value="warning">WARN</option>
            <option value="error">ERROR</option>
          </select>
          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-tech font-semibold border border-[#2C3847] hover:border-[#55C7FF] text-slate-100 bg-[#0B0F14]"
          >
            {paused ? <Play className="w-3 h-3 text-[#B5F36B]" /> : <Pause className="w-3 h-3 text-amber-300" />}
            {paused ? 'RESUME' : 'PAUSE'}
          </button>
        </div>
      }
    >
      <div className="max-h-[340px] overflow-y-auto divide-y divide-[#1D2630]">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs font-mono-tech text-slate-400">
            NO EVENTS MATCHING CURRENT FILTER
          </div>
        ) : (
          filtered.map((ev) => (
            <div
              key={ev.id}
              className="px-3.5 py-2.5 hover:bg-[#161F29] transition-colors flex items-start gap-2.5 text-xs font-mono-tech"
            >
              <span className="text-[11px] text-slate-400 shrink-0 pt-0.5">
                {formatTimestampShort(ev.timestamp)}
              </span>
              <span
                className="px-2 py-0.5 text-[11px] font-bold shrink-0 border"
                style={{
                  color: ev.platformColor,
                  borderColor: `${ev.platformColor}60`,
                  backgroundColor: `${ev.platformColor}18`,
                }}
              >
                {ev.platformName}
              </span>
              <span className={`px-1.5 py-0.5 text-[10px] font-semibold uppercase border shrink-0 ${sevStyles[ev.severity]}`}>
                {ev.code || ev.category}
              </span>
              <span className="text-slate-100 flex-1 leading-relaxed">{ev.description}</span>
              <DataBadge mode={ev.dataMode} />
            </div>
          ))
        )}
      </div>
    </PanelFrame>
  );
};
