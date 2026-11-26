import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Cpu,
  FolderKanban,
  Home,
  Layers,
  Plug,
  Radio,
  Settings,
  Terminal,
} from 'lucide-react';
import type {
  ActivityEvent,
  AlertTrigger,
  AppBootstrap,
  NavSection,
  Platform,
  ResourceItem,
  WidgetLayoutItem,
} from '../shared/types';
import { CommandTerminal } from './components/CommandTerminal';
import { AnalyticsView } from './components/views/AnalyticsView';
import { HomeView } from './components/views/HomeView';
import { IntegrationsView } from './components/views/IntegrationsView';
import { PlatformsView } from './components/views/PlatformsView';
import { ResourcesView } from './components/views/ResourcesView';
import { SettingsView } from './components/views/SettingsView';
import { ActivityView, SystemMonitorView } from './components/views/SystemMonitorAndActivityViews';
import { api } from './lib/api';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ReactNode; shortcut: string }> = [
  { id: 'HOME', label: 'HOME', icon: <Home className="w-3.5 h-3.5" />, shortcut: '1' },
  { id: 'PLATFORMS', label: 'PLATFORMS', icon: <Layers className="w-3.5 h-3.5" />, shortcut: '2' },
  { id: 'ANALYTICS', label: 'ANALYTICS', icon: <BarChart3 className="w-3.5 h-3.5" />, shortcut: '3' },
  { id: 'INTEGRATIONS', label: 'INTEGRATIONS', icon: <Plug className="w-3.5 h-3.5" />, shortcut: '4' },
  { id: 'SYSTEM_MONITOR', label: 'SYSTEM MONITOR', icon: <Cpu className="w-3.5 h-3.5" />, shortcut: '5' },
  { id: 'ACTIVITY', label: 'ACTIVITY', icon: <Activity className="w-3.5 h-3.5" />, shortcut: '6' },
  { id: 'RESOURCES', label: 'RESOURCES', icon: <FolderKanban className="w-3.5 h-3.5" />, shortcut: '7' },
  { id: 'SETTINGS', label: 'SETTINGS', icon: <Settings className="w-3.5 h-3.5" />, shortcut: '8' },
];

export function App() {
  const [data, setData] = useState<AppBootstrap | null>(null);
  const [section, setSection] = useState<NavSection>('HOME');
  const [focusedPlatformId, setFocusedPlatformId] = useState<string | undefined>(undefined);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [clock, setClock] = useState(() => new Date());
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadBootstrap = useCallback(async () => {
    const boot = await api.bootstrap();
    setData(boot);
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  // Live 1s clock
  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // SSE Real-time Stream
  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.addEventListener('connected', () => setSseConnected(true));
    es.addEventListener('telemetry', (e) => {
      try {
        const parsed = JSON.parse((e as MessageEvent).data);
        setData((prev) =>
          prev
            ? { ...prev, telemetry: parsed.telemetry, serverTime: parsed.serverTime }
            : prev
        );
      } catch {
        // ignore
      }
    });
    es.addEventListener('activity', (e) => {
      try {
        const ev = JSON.parse((e as MessageEvent).data) as ActivityEvent;
        setData((prev) => {
          if (!prev || prev.settings.streamPaused) return prev;
          return { ...prev, events: [ev, ...prev.events].slice(0, 200) };
        });
      } catch {
        // ignore
      }
    });
    es.addEventListener('alert', (e) => {
      try {
        const trig = JSON.parse((e as MessageEvent).data) as AlertTrigger;
        setData((prev) =>
          prev
            ? { ...prev, alertTriggers: [trig, ...prev.alertTriggers].slice(0, 40) }
            : prev
        );
        notify(`ALERT [${trig.severity.toUpperCase()}]: ${trig.ruleName}`);
      } catch {
        // ignore
      }
    });
    es.onerror = () => setSseConnected(false);
    return () => es.close();
  }, []);

  // Global keyboard shortcuts: Cmd/Ctrl + K for Terminal, Alt + 1..8 for sections
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setTerminalOpen((v) => !v);
        return;
      }
      if (e.altKey && !e.metaKey && !e.ctrlKey) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < NAV_ITEMS.length) {
          e.preventDefault();
          setSection(NAV_ITEMS[idx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleOpenPlatform = async (plat: Platform) => {
    const url = plat.adminDashboardUrl || plat.mainUrl;
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
    await api.markPlatformOpened(plat.id);
    await loadBootstrap();
    notify(`LAUNCHED ${plat.name} ADMIN DASHBOARD`);
  };

  const handleOpenResource = async (item: ResourceItem) => {
    if (item.url) window.open(item.url, '_blank', 'noopener,noreferrer');
    await api.markResourceOpened(item.id);
    await loadBootstrap();
  };

  const handleSyncPlatform = async (platformId: string) => {
    try {
      const res = await api.syncIntegration(platformId);
      await loadBootstrap();
      if (res.ok) notify('TELEMETRY SYNCHRONIZED');
      else notify(`SYNC FAILED: ${res.error || 'UNKNOWN'}`);
    } catch (err: any) {
      notify(`SYNC ERROR: ${err?.message || 'FAILED'}`);
    }
  };

  const handleNavigate = (target: NavSection, platformId?: string) => {
    if (platformId) setFocusedPlatformId(platformId);
    setSection(target);
  };

  if (!data) {
    return (
      <div className="min-h-screen bg-[#080A0D] bg-tactical-grid flex items-center justify-center font-mono-tech text-xs text-[#55C7FF]">
        <div className="border border-[#222B35] bg-[#10151B] px-6 py-4 flex items-center gap-3">
          <span className="w-2 h-2 rounded-full bg-[#B5F36B] animate-pulse-dot" />
          INITIALIZING COMMAND OS KERNEL // LOADING TELEMETRY MESH...
        </div>
      </div>
    );
  }

  const unackAlerts = data.alertTriggers.filter((t) => !t.acknowledged).length;

  return (
    <div className="min-h-screen bg-[#080A0D] bg-tactical-grid text-[#E6EDF3] flex flex-col">
      {/* Top Mission Control Status Header */}
      <header className="sticky top-0 z-30 bg-[#0C1016]/95 backdrop-blur border-b border-[#283341]">
        <div className="max-w-[1920px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Brand + Station ID */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-[#B5F36B]/18 border border-[#B5F36B]/70 flex items-center justify-center">
                <span className="w-2.5 h-2.5 bg-[#B5F36B] animate-pulse-dot" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold tracking-[0.14em] text-base text-white">
                    COMMAND OS
                  </span>
                  <span className="text-[11px] font-mono-tech font-semibold px-1.5 py-0.5 bg-[#151D26] border border-[#2C3847] text-[#7CD6FF]">
                    v1.0
                  </span>
                </div>
                <div className="text-[10px] font-mono-tech text-slate-300 tracking-wider">
                  {data.settings.stationName} // OP:{data.settings.operatorHandle}
                </div>
              </div>
            </div>
          </div>

          {/* Primary Compact Technical Nav */}
          <nav className="flex flex-wrap items-center gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tech border transition-colors ${
                    active
                      ? 'bg-[#B5F36B]/18 border-[#B5F36B]/75 text-[#B5F36B] font-bold'
                      : 'bg-[#121820] border-[#283341] text-slate-200 hover:text-white hover:border-[#3D4F63] hover:bg-[#17202B]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  <span className="text-[10px] opacity-60 hidden xl:inline">[{item.shortcut}]</span>
                </button>
              );
            })}
          </nav>

          {/* Terminal Trigger & Live Telemetry Clock */}
          <div className="flex items-center gap-2 font-mono-tech text-xs">
            <button
              type="button"
              onClick={() => setTerminalOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#121820] border border-[#55C7FF]/55 hover:border-[#55C7FF] text-slate-100 transition-colors"
            >
              <Terminal className="w-3.5 h-3.5 text-[#B5F36B]" />
              <span className="hidden sm:inline font-semibold">COMMAND</span>
              <kbd className="text-[11px] px-1.5 bg-[#080A0D] border border-[#2C3847] text-[#7CD6FF]">
                ⌘K
              </kbd>
            </button>

            <div className="hidden md:flex items-center gap-2.5 px-3 py-1.5 bg-[#121820] border border-[#283341]">
              <Radio
                className={`w-3.5 h-3.5 ${
                  sseConnected ? 'text-[#B5F36B] animate-pulse-dot' : 'text-amber-400'
                }`}
              />
              <span className="text-[11px] text-slate-300 font-medium">
                {sseConnected ? 'SSE LINK' : 'RECONNECT'}
              </span>
              {unackAlerts > 0 && (
                <button
                  type="button"
                  onClick={() => setSection('SETTINGS')}
                  className="px-1.5 py-0.5 text-[10px] font-bold bg-red-500/20 border border-red-400/60 text-red-300"
                >
                  {unackAlerts} ALT
                </button>
              )}
              <span className="text-white font-bold">
                {clock.toLocaleTimeString('en-US', { hour12: false })}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Active Environment */}
      <main className="flex-1 max-w-[1920px] w-full mx-auto p-4">
        {section === 'HOME' && (
          <HomeView
            platforms={data.platforms}
            integrations={data.integrations}
            telemetry={data.telemetry}
            events={data.events}
            workspaces={data.workspaces}
            activeWorkspaceId={data.settings.activeWorkspaceId}
            alertRules={data.alertRules}
            alertTriggers={data.alertTriggers}
            demoEnabled={data.settings.demoDataEnabled}
            streamPaused={data.settings.streamPaused}
            onSelectWorkspace={async (id) => {
              await api.activateWorkspace(id);
              await loadBootstrap();
            }}
            onCreateWorkspace={async (name, description) => {
              await api.createWorkspace({ name, description });
              await loadBootstrap();
              notify(`CREATED WORKSPACE ${name.toUpperCase()}`);
            }}
            onUpdateWorkspaceWidgets={async (wsId, widgets: WidgetLayoutItem[]) => {
              await api.updateWorkspace(wsId, { widgets });
              await loadBootstrap();
            }}
            onResetWorkspace={async (wsId) => {
              await api.resetWorkspace(wsId);
              await loadBootstrap();
              notify('WORKSPACE RESET TO DEFAULT');
            }}
            onToggleStreamPause={async () => {
              await api.updateSettings({ streamPaused: !data.settings.streamPaused });
              await loadBootstrap();
            }}
            onOpenPlatform={handleOpenPlatform}
            onSyncPlatform={handleSyncPlatform}
            onAckTrigger={async (id) => {
              await api.ackTrigger(id);
              await loadBootstrap();
            }}
            onNavigate={handleNavigate}
          />
        )}

        {section === 'PLATFORMS' && (
          <PlatformsView
            platforms={data.platforms}
            integrations={data.integrations}
            telemetry={data.telemetry}
            onOpenPlatform={handleOpenPlatform}
            onCreatePlatform={async (payload) => {
              await api.createPlatform(payload);
              await loadBootstrap();
              notify('PLATFORM REGISTERED');
            }}
            onUpdatePlatform={async (id, payload) => {
              await api.updatePlatform(id, payload);
              await loadBootstrap();
            }}
            onDeletePlatform={async (id) => {
              await api.deletePlatform(id);
              await loadBootstrap();
              notify('PLATFORM REMOVED');
            }}
            onReorderPlatforms={async (orderedIds) => {
              await api.reorderPlatforms(orderedIds);
              await loadBootstrap();
            }}
            onOpenIntegrationPrompt={(pid) => handleNavigate('INTEGRATIONS', pid)}
          />
        )}

        {section === 'ANALYTICS' && (
          <AnalyticsView platforms={data.platforms} telemetry={data.telemetry} />
        )}

        {section === 'INTEGRATIONS' && (
          <IntegrationsView
            platforms={data.platforms}
            integrations={data.integrations}
            initialPlatformId={focusedPlatformId}
            onRefreshBootstrap={loadBootstrap}
          />
        )}

        {section === 'SYSTEM_MONITOR' && (
          <SystemMonitorView
            platforms={data.platforms}
            integrations={data.integrations}
            telemetry={data.telemetry}
            onSyncPlatform={handleSyncPlatform}
            onGoToIntegration={(pid) => handleNavigate('INTEGRATIONS', pid)}
          />
        )}

        {section === 'ACTIVITY' && (
          <ActivityView
            events={data.events}
            platforms={data.platforms}
            paused={data.settings.streamPaused}
            onTogglePause={async () => {
              await api.updateSettings({ streamPaused: !data.settings.streamPaused });
              await loadBootstrap();
            }}
          />
        )}

        {section === 'RESOURCES' && (
          <ResourcesView
            resources={data.resources}
            onCreate={async (payload) => {
              await api.createResource(payload);
              await loadBootstrap();
              notify('RESOURCE SAVED');
            }}
            onUpdate={async (id, payload) => {
              await api.updateResource(id, payload);
              await loadBootstrap();
            }}
            onDelete={async (id) => {
              await api.deleteResource(id);
              await loadBootstrap();
            }}
            onOpenResource={handleOpenResource}
          />
        )}

        {section === 'SETTINGS' && (
          <SettingsView
            settings={data.settings}
            platforms={data.platforms}
            integrations={data.integrations}
            telemetry={data.telemetry}
            alertRules={data.alertRules}
            onUpdateSettings={async (patch) => {
              await api.updateSettings(patch);
              await loadBootstrap();
              notify('SETTINGS UPDATED');
            }}
            onCreateAlertRule={async (payload) => {
              try {
                await api.createAlertRule(payload);
                await loadBootstrap();
                notify('ALERT RULE ARMED');
                return { ok: true };
              } catch (err: any) {
                return { ok: false, error: err?.message };
              }
            }}
            onToggleAlertRule={async (id, enabled) => {
              await api.updateAlertRule(id, { enabled });
              await loadBootstrap();
            }}
            onDeleteAlertRule={async (id) => {
              await api.deleteAlertRule(id);
              await loadBootstrap();
            }}
            onRevokeIntegration={async (pid) => {
              await api.revokeIntegration(pid);
              await loadBootstrap();
              notify('INTEGRATION REVOKED');
            }}
          />
        )}
      </main>

      {/* Bottom Telemetry Footer Bar */}
      <footer className="border-t border-[#283341] bg-[#0C1016] px-4 py-2 font-mono-tech text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span>COORDS: 40.7128°N 74.0060°W</span>
          <span className="text-slate-600">|</span>
          <span>PLATFORMS: {data.platforms.length}</span>
          <span className="text-slate-600">|</span>
          <span>LIVE INTEGRATIONS: {data.integrations.filter((i) => i.status === 'connected').length}</span>
          <span className="text-slate-600">|</span>
          <span>
            TELEMETRY MODE:{' '}
            <strong className={data.settings.demoDataEnabled ? 'text-[#7CD6FF]' : 'text-[#B5F36B]'}>
              {data.settings.demoDataEnabled ? 'HYBRID (LIVE + DEMO DATA)' : 'STRICT LIVE ONLY'}
            </strong>
          </span>
        </div>
        <div className="text-slate-400">PRESS CMD/CTRL+K FOR COMMAND TERMINAL · ALT+1..8 FOR SECTIONS</div>
      </footer>

      {/* Global Command Terminal Palette */}
      <CommandTerminal
        open={terminalOpen}
        onClose={() => setTerminalOpen(false)}
        platforms={data.platforms}
        integrations={data.integrations}
        telemetry={data.telemetry}
        resources={data.resources}
        workspaces={data.workspaces}
        streamPaused={data.settings.streamPaused}
        onNavigate={handleNavigate}
        onOpenPlatform={handleOpenPlatform}
        onOpenResource={handleOpenResource}
        onSyncPlatform={handleSyncPlatform}
        onSelectWorkspace={async (wsId) => {
          await api.activateWorkspace(wsId);
          await loadBootstrap();
        }}
        onToggleStreamPause={async () => {
          await api.updateSettings({ streamPaused: !data.settings.streamPaused });
          await loadBootstrap();
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-9 right-4 z-50 bg-[#10151B] border border-[#B5F36B] px-3 py-2 font-mono-tech text-xs text-[#B5F36B] shadow-xl">
          &gt; {toast}
        </div>
      )}
    </div>
  );
}

export default App;
