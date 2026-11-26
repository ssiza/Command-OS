import React, { useState } from 'react';
import { Eye, EyeOff, GripVertical, LayoutGrid, Plus, RotateCcw, Sliders } from 'lucide-react';
import type {
  ActivityEvent,
  AlertRule,
  AlertTrigger,
  Integration,
  NavSection,
  Platform,
  PlatformTelemetry,
  WidgetLayoutItem,
  WorkspacePreset,
} from '../../../shared/types';
import { ActivityStreamWidget } from '../widgets/ActivityStreamWidget';
import { GlobalOverviewWidget } from '../widgets/GlobalOverviewWidget';
import { LiveAnalyticsWidget } from '../widgets/LiveAnalyticsWidget';
import { NetworkTopologyWidget } from '../widgets/NetworkTopologyWidget';
import {
  AlertsFeedWidget,
  CustomMetricsWidget,
  QuickLaunchWidget,
} from '../widgets/QuickLaunchAndCustomWidgets';
import { SystemMonitorWidget } from '../widgets/SystemMonitorWidget';

interface Props {
  platforms: Platform[];
  integrations: Integration[];
  telemetry: Record<string, PlatformTelemetry>;
  events: ActivityEvent[];
  workspaces: WorkspacePreset[];
  activeWorkspaceId: string;
  alertRules: AlertRule[];
  alertTriggers: AlertTrigger[];
  demoEnabled: boolean;
  streamPaused: boolean;
  onSelectWorkspace: (id: string) => void;
  onCreateWorkspace: (name: string, description: string) => void;
  onUpdateWorkspaceWidgets: (workspaceId: string, widgets: WidgetLayoutItem[]) => void;
  onResetWorkspace: (workspaceId: string) => void;
  onToggleStreamPause: () => void;
  onOpenPlatform: (platform: Platform) => void;
  onSyncPlatform: (platformId: string) => void;
  onAckTrigger: (id: string) => void;
  onNavigate: (section: NavSection, platformId?: string) => void;
}

export const HomeView: React.FC<Props> = ({
  platforms,
  integrations,
  telemetry,
  events,
  workspaces,
  activeWorkspaceId,
  alertRules,
  alertTriggers,
  demoEnabled,
  streamPaused,
  onSelectWorkspace,
  onCreateWorkspace,
  onUpdateWorkspaceWidgets,
  onResetWorkspace,
  onToggleStreamPause,
  onOpenPlatform,
  onSyncPlatform,
  onAckTrigger,
  onNavigate,
}) => {
  const [customizeMode, setCustomizeMode] = useState(false);
  const [creatingWs, setCreatingWs] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [draggedWidgetId, setDraggedWidgetId] = useState<string | null>(null);

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  if (!activeWs) return null;

  const sortedWidgets = [...activeWs.widgets].sort((a, b) => a.order - b.order);

  const handleDragStart = (widgetId: string) => {
    setDraggedWidgetId(widgetId);
  };

  const handleDropOn = (targetWidgetId: string) => {
    if (!draggedWidgetId || draggedWidgetId === targetWidgetId) {
      setDraggedWidgetId(null);
      return;
    }
    const ordered = [...sortedWidgets];
    const fromIdx = ordered.findIndex((w) => w.id === draggedWidgetId);
    const toIdx = ordered.findIndex((w) => w.id === targetWidgetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    const updated = ordered.map((w, idx) => ({ ...w, order: idx }));
    onUpdateWorkspaceWidgets(activeWs.id, updated);
    setDraggedWidgetId(null);
  };

  const toggleWidgetVisibility = (widgetId: string) => {
    const updated = activeWs.widgets.map((w) =>
      w.id === widgetId ? { ...w, visible: !w.visible } : w
    );
    onUpdateWorkspaceWidgets(activeWs.id, updated);
  };

  const cycleWidgetWidth = (widgetId: string) => {
    const widths: Array<4 | 6 | 8 | 12> = [4, 6, 8, 12];
    const updated = activeWs.widgets.map((w) => {
      if (w.id !== widgetId) return w;
      const next = widths[(widths.indexOf(w.colSpan) + 1) % widths.length];
      return { ...w, colSpan: next };
    });
    onUpdateWorkspaceWidgets(activeWs.id, updated);
  };

  const cycleWidgetHeight = (widgetId: string) => {
    const heights: Array<'compact' | 'standard' | 'tall'> = ['compact', 'standard', 'tall'];
    const updated = activeWs.widgets.map((w) => {
      if (w.id !== widgetId) return w;
      const next = heights[(heights.indexOf(w.heightMode) + 1) % heights.length];
      return { ...w, heightMode: next };
    });
    onUpdateWorkspaceWidgets(activeWs.id, updated);
  };

  const colSpanClass = (span: 4 | 6 | 8 | 12) => {
    switch (span) {
      case 4:
        return 'col-span-12 lg:col-span-4';
      case 6:
        return 'col-span-12 lg:col-span-6';
      case 8:
        return 'col-span-12 lg:col-span-8';
      case 12:
      default:
        return 'col-span-12';
    }
  };

  return (
    <div className="space-y-4">
      {/* Workspace Control Bar */}
      <div className="panel-surface px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech font-semibold text-slate-300 mr-1">
            <LayoutGrid className="w-4 h-4 text-[#55C7FF]" />
            WORKSPACE:
          </span>
          {workspaces.map((ws) => {
            const active = ws.id === activeWs.id;
            return (
              <button
                key={ws.id}
                type="button"
                onClick={() => onSelectWorkspace(ws.id)}
                className={`px-3 py-1.5 text-[11px] font-mono-tech border transition-colors ${
                  active
                    ? 'bg-[#B5F36B]/18 border-[#B5F36B]/70 text-[#B5F36B] font-bold'
                    : 'bg-[#151C25] border-[#2B3746] text-slate-200 hover:text-white hover:border-[#3D4F63]'
                }`}
              >
                <span className="opacity-70 mr-1.5">{ws.code}</span>
                {ws.name}
              </button>
            );
          })}

          {creatingWs ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newWsName.trim()) return;
                onCreateWorkspace(newWsName.trim(), 'Custom command center layout');
                setNewWsName('');
                setCreatingWs(false);
              }}
              className="flex items-center gap-1.5 ml-1"
            >
              <input
                type="text"
                value={newWsName}
                onChange={(e) => setNewWsName(e.target.value)}
                placeholder="WORKSPACE NAME..."
                autoFocus
                className="bg-[#0B0F14] border border-[#55C7FF] px-2.5 py-1 text-xs font-mono-tech text-white outline-none w-40"
              />
              <button
                type="submit"
                className="px-2.5 py-1 text-[11px] font-mono-tech font-bold bg-[#55C7FF]/20 text-[#7CD6FF] border border-[#55C7FF]/50"
              >
                SAVE
              </button>
              <button
                type="button"
                onClick={() => setCreatingWs(false)}
                className="px-2 py-1 text-[11px] font-mono-tech text-slate-300 hover:text-white"
              >
                ESC
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setCreatingWs(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-mono-tech bg-[#151C25] border border-dashed border-[#3B4D63] text-slate-200 hover:text-[#7CD6FF] hover:border-[#55C7FF]"
            >
              <Plus className="w-3.5 h-3.5" />
              NEW LAYOUT
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCustomizeMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono-tech font-semibold border transition-colors ${
              customizeMode
                ? 'bg-[#A78BFA]/20 border-[#A78BFA]/75 text-[#C4B5FD]'
                : 'bg-[#151C25] border-[#2B3746] text-slate-200 hover:border-[#55C7FF]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            {customizeMode ? 'EXIT LAYOUT EDITOR' : 'CUSTOMIZE LAYOUT'}
          </button>

          <button
            type="button"
            onClick={() => onResetWorkspace(activeWs.id)}
            title="Reset active workspace to default layout"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-mono-tech bg-[#151C25] border border-[#2B3746] text-slate-300 hover:text-amber-300 hover:border-amber-400/50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            RESET
          </button>
        </div>
      </div>

      {/* Layout Customizer Drawer */}
      {customizeMode && (
        <div className="bg-[#0C1117] border border-[#A78BFA]/40 p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono-tech text-[#A78BFA]">
            <span>
              WORKSPACE LAYOUT EDITOR // DRAG WIDGET HEADERS TO REORDER · RESIZE WIDTH & HEIGHT · SHOW/HIDE MODULES
            </span>
            <span className="text-slate-400">PERSISTED AUTOMATICALLY</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {sortedWidgets.map((w) => (
              <div
                key={w.id}
                className={`flex items-center gap-2 px-2 py-1 border text-[10px] font-mono-tech ${
                  w.visible
                    ? 'bg-[#10151B] border-[#314050] text-slate-200'
                    : 'bg-[#080A0D] border-[#1D242D] text-slate-500'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleWidgetVisibility(w.id)}
                  className="inline-flex items-center gap-1 hover:text-[#B5F36B]"
                >
                  {w.visible ? <Eye className="w-3 h-3 text-[#B5F36B]" /> : <EyeOff className="w-3 h-3" />}
                  {w.title}
                </button>
                <button
                  type="button"
                  onClick={() => cycleWidgetWidth(w.id)}
                  className="px-1 py-0.5 bg-[#080A0D] border border-[#222B35] text-[#55C7FF]"
                  title="Cycle column width"
                >
                  {w.colSpan}/12
                </button>
                <button
                  type="button"
                  onClick={() => cycleWidgetHeight(w.id)}
                  className="px-1 py-0.5 bg-[#080A0D] border border-[#222B35] text-slate-300 uppercase"
                  title="Cycle panel height"
                >
                  {w.heightMode}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 12-Column Draggable Widget Grid */}
      <div className="grid grid-cols-12 gap-4">
        {sortedWidgets
          .filter((w) => w.visible)
          .map((widget) => {
            const dragProps: React.HTMLAttributes<HTMLDivElement> | undefined = customizeMode
              ? {
                  draggable: true,
                  onDragStart: () => handleDragStart(widget.id),
                }
              : undefined;

            return (
              <div
                key={widget.id}
                onDragOver={(e) => {
                  if (customizeMode) e.preventDefault();
                }}
                onDrop={() => {
                  if (customizeMode) handleDropOn(widget.id);
                }}
                className={`${colSpanClass(widget.colSpan)} relative ${
                  customizeMode && draggedWidgetId === widget.id ? 'opacity-50 ring-1 ring-[#A78BFA]' : ''
                }`}
              >
                {customizeMode && (
                  <div className="absolute top-1.5 right-24 z-10 flex items-center gap-1 bg-[#080A0D]/90 border border-[#A78BFA]/40 px-1.5 py-0.5 text-[9px] font-mono-tech text-[#A78BFA]">
                    <GripVertical className="w-3 h-3" />
                    <button type="button" onClick={() => cycleWidgetWidth(widget.id)}>
                      W:{widget.colSpan}
                    </button>
                    <span>·</span>
                    <button type="button" onClick={() => cycleWidgetHeight(widget.id)}>
                      H:{widget.heightMode[0].toUpperCase()}
                    </button>
                  </div>
                )}

                {widget.type === 'global_overview' && (
                  <GlobalOverviewWidget
                    platforms={platforms}
                    integrations={integrations}
                    telemetry={telemetry}
                    demoEnabled={demoEnabled}
                    dragHandleProps={dragProps}
                  />
                )}

                {widget.type === 'live_analytics' && (
                  <LiveAnalyticsWidget
                    platforms={platforms}
                    telemetry={telemetry}
                    initialMetric={(widget.config?.chartMetric as any) || 'revenue'}
                    initialGranularity={widget.config?.granularity || 'hourly'}
                    heightMode={widget.heightMode}
                    dragHandleProps={dragProps}
                  />
                )}

                {widget.type === 'network_topology' && (
                  <NetworkTopologyWidget
                    platforms={platforms}
                    integrations={integrations}
                    telemetry={telemetry}
                    onOpenPlatform={onOpenPlatform}
                    onGoToIntegration={(pid) => onNavigate('INTEGRATIONS', pid)}
                    dragHandleProps={dragProps}
                  />
                )}

                {widget.type === 'system_monitor' && (
                  <SystemMonitorWidget
                    platforms={platforms}
                    integrations={integrations}
                    telemetry={telemetry}
                    onSyncPlatform={onSyncPlatform}
                    onInspectPlatform={(pid) => onNavigate('INTEGRATIONS', pid)}
                    dragHandleProps={dragProps}
                  />
                )}

                {widget.type === 'activity_stream' && (
                  <ActivityStreamWidget
                    events={events}
                    paused={streamPaused}
                    onTogglePause={onToggleStreamPause}
                    dragHandleProps={dragProps}
                  />
                )}

                {widget.type === 'quick_launch' && (
                  <QuickLaunchWidget
                    platforms={platforms}
                    telemetry={telemetry}
                    onLaunch={onOpenPlatform}
                    onNavigatePlatforms={() => onNavigate('PLATFORMS')}
                    dragHandleProps={dragProps}
                  />
                )}

                {widget.type === 'custom_metrics' && (
                  <CustomMetricsWidget
                    platforms={platforms}
                    integrations={integrations}
                    telemetry={telemetry}
                    dragHandleProps={dragProps}
                  />
                )}

                {widget.type === 'alerts_feed' && (
                  <AlertsFeedWidget
                    rules={alertRules}
                    triggers={alertTriggers}
                    onAck={onAckTrigger}
                    onNavigateSettings={() => onNavigate('SETTINGS')}
                    dragHandleProps={dragProps}
                  />
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
};
