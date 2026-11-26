import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Terminal, X } from 'lucide-react';
import type {
  Integration,
  NavSection,
  Platform,
  PlatformTelemetry,
  ResourceItem,
  WorkspacePreset,
} from '../../shared/types';
import { computeGlobalKPIs } from '../lib/aggregation';
import { formatMetricValue } from '../lib/format';

interface Props {
  open: boolean;
  onClose: () => void;
  platforms: Platform[];
  integrations: Integration[];
  telemetry: Record<string, PlatformTelemetry>;
  resources: ResourceItem[];
  workspaces: WorkspacePreset[];
  streamPaused: boolean;
  onNavigate: (section: NavSection, platformId?: string) => void;
  onOpenPlatform: (platform: Platform) => void;
  onOpenResource: (resource: ResourceItem) => void;
  onSyncPlatform: (platformId: string) => Promise<void>;
  onSelectWorkspace: (workspaceId: string) => void;
  onToggleStreamPause: () => void;
}

interface TerminalLine {
  id: string;
  kind: 'cmd' | 'out' | 'ok' | 'err';
  text: string;
}

const STATIC_COMMANDS = [
  'help',
  'show home',
  'show platforms',
  'show analytics',
  'show integrations',
  'show system monitor',
  'show activity',
  'show resources',
  'show settings',
  'show revenue',
  'show platform activity',
  'pause stream',
  'resume stream',
  'sync all',
  'clear',
];

export const CommandTerminal: React.FC<Props> = ({
  open,
  onClose,
  platforms,
  integrations,
  telemetry,
  resources,
  workspaces,
  streamPaused,
  onNavigate,
  onOpenPlatform,
  onOpenResource,
  onSyncPlatform,
  onSelectWorkspace,
  onToggleStreamPause,
}) => {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState<number>(-1);
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 'boot-1',
      kind: 'out',
      text: 'COMMAND OS TERMINAL READY // TYPE "help" FOR COMMANDS · TAB TO AUTOCOMPLETE · ESC TO CLOSE',
    },
  ]);

  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [lines]);

  const dynamicSuggestions = useMemo(() => {
    const all = [
      ...STATIC_COMMANDS,
      ...platforms.map((p) => `open ${p.name.toLowerCase()}`),
      ...platforms.map((p) => `generate prompt ${p.name.toLowerCase()}`),
      ...platforms.map((p) => `sync ${p.name.toLowerCase()}`),
      ...workspaces.map((w) => `workspace ${w.name.toLowerCase()}`),
    ];
    const q = input.trim().toLowerCase();
    if (!q) return all.slice(0, 8);
    return all.filter((c) => c.includes(q)).slice(0, 8);
  }, [input, platforms, workspaces]);

  const searchResults = useMemo(() => {
    const q = input.trim().toLowerCase().replace(/^search\s+/, '');
    if (!q || q.length < 2) return [];
    const platMatches = platforms
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q)) ||
          p.category.toLowerCase().includes(q)
      )
      .map((p) => ({
        id: p.id,
        label: `PLATFORM: ${p.name}`,
        sub: p.adminDashboardUrl,
        action: () => {
          onOpenPlatform(p);
          onClose();
        },
      }));
    const resMatches = resources
      .filter((r) => r.title.toLowerCase().includes(q) || r.category.toLowerCase().includes(q))
      .map((r) => ({
        id: r.id,
        label: `RESOURCE: ${r.title}`,
        sub: r.url,
        action: () => {
          onOpenResource(r);
          onClose();
        },
      }));
    return [...platMatches, ...resMatches].slice(0, 5);
  }, [input, platforms, resources, onOpenPlatform, onOpenResource, onClose]);

  const append = (kind: TerminalLine['kind'], text: string) => {
    setLines((prev) => [...prev.slice(-60), { id: `${Date.now()}-${Math.random()}`, kind, text }]);
  };

  const execute = async (raw: string) => {
    const cmd = raw.trim();
    if (!cmd) return;
    append('cmd', `$ ${cmd}`);
    setHistory((h) => [cmd, ...h.slice(0, 40)]);
    setHistIdx(-1);
    setInput('');

    const lower = cmd.toLowerCase();

    if (lower === 'clear') {
      setLines([]);
      return;
    }

    if (lower === 'help') {
      append(
        'out',
        [
          'SUPPORTED COMMANDS:',
          '  open <platform>            Launch platform admin dashboard in new tab (e.g. "open kash")',
          '  show <section>             Navigate: home | platforms | analytics | integrations | system monitor | activity | resources | settings',
          '  show revenue               Display live/demo combined revenue & navigate to analytics',
          '  show platform activity     Jump to real-time activity event stream',
          '  generate prompt <platform> Open AI integration prompt generator for platform',
          '  sync <platform|all>        Trigger telemetry synchronization',
          '  workspace <name>           Switch active workspace preset',
          '  pause stream / resume      Control real-time activity SSE stream',
          '  search <query>             Filter registered platforms & developer resources',
        ].join('\n')
      );
      return;
    }

    if (lower === 'pause stream' || lower === 'pause') {
      if (!streamPaused) onToggleStreamPause();
      append('ok', 'STREAM PAUSED');
      return;
    }
    if (lower === 'resume stream' || lower === 'resume') {
      if (streamPaused) onToggleStreamPause();
      append('ok', 'STREAM RESUMED');
      return;
    }

    if (lower === 'show revenue' || lower === 'revenue') {
      const kpis = computeGlobalKPIs(platforms, integrations, telemetry);
      const rev = kpis.find((k) => k.id === 'kpi-rev');
      append(
        'ok',
        `COMBINED REVENUE: ${formatMetricValue(rev?.value, 'currency')} (${rev?.dataMode.toUpperCase()}) // SOURCES: ${rev?.contributingNames.join(', ') || 'NONE'}`
      );
      onNavigate('ANALYTICS');
      onClose();
      return;
    }

    if (lower === 'show platform activity' || lower === 'show activity' || lower === 'activity') {
      onNavigate('ACTIVITY');
      append('ok', 'NAVIGATED TO ACTIVITY STREAM');
      onClose();
      return;
    }

    if (lower === 'open system monitor' || lower === 'show system monitor' || lower === 'monitor') {
      onNavigate('SYSTEM_MONITOR');
      append('ok', 'NAVIGATED TO SYSTEM MONITOR');
      onClose();
      return;
    }

    if (lower === 'show integrations' || lower === 'integrations') {
      onNavigate('INTEGRATIONS');
      append('ok', 'NAVIGATED TO INTEGRATIONS');
      onClose();
      return;
    }

    if (lower.startsWith('show ') || lower.startsWith('open settings') || lower === 'home' || lower === 'platforms' || lower === 'analytics' || lower === 'resources' || lower === 'settings') {
      const target = lower.replace(/^(show|open)\s+/, '').trim();
      const map: Record<string, NavSection> = {
        home: 'HOME',
        platforms: 'PLATFORMS',
        analytics: 'ANALYTICS',
        integrations: 'INTEGRATIONS',
        'system monitor': 'SYSTEM_MONITOR',
        monitor: 'SYSTEM_MONITOR',
        activity: 'ACTIVITY',
        resources: 'RESOURCES',
        settings: 'SETTINGS',
      };
      if (map[target]) {
        onNavigate(map[target]);
        append('ok', `SWITCHED TO ${map[target]}`);
        onClose();
        return;
      }
    }

    if (lower.startsWith('open ')) {
      const name = lower.slice(5).trim();
      const plat = platforms.find(
        (p) => p.name.toLowerCase() === name || p.slug.toLowerCase() === name || p.name.toLowerCase().includes(name)
      );
      if (plat) {
        onOpenPlatform(plat);
        append('ok', `LAUNCHED ${plat.name} -> ${plat.adminDashboardUrl}`);
        onClose();
        return;
      }
      const res = resources.find((r) => r.title.toLowerCase().includes(name));
      if (res) {
        onOpenResource(res);
        append('ok', `LAUNCHED RESOURCE ${res.title}`);
        onClose();
        return;
      }
      append('err', `TARGET NOT FOUND: "${name}"`);
      return;
    }

    if (lower.startsWith('generate prompt ')) {
      const name = lower.slice('generate prompt '.length).trim();
      const plat = platforms.find(
        (p) => p.name.toLowerCase().includes(name) || p.slug.toLowerCase().includes(name)
      );
      if (plat) {
        onNavigate('INTEGRATIONS', plat.id);
        append('ok', `OPENED AI PROMPT GENERATOR FOR ${plat.name}`);
        onClose();
        return;
      }
      append('err', `PLATFORM NOT FOUND: "${name}"`);
      return;
    }

    if (lower.startsWith('workspace ')) {
      const q = lower.slice('workspace '.length).trim();
      const ws = workspaces.find(
        (w) => w.name.toLowerCase().includes(q) || w.code.toLowerCase() === q
      );
      if (ws) {
        onSelectWorkspace(ws.id);
        onNavigate('HOME');
        append('ok', `ACTIVATED WORKSPACE ${ws.code} (${ws.name})`);
        onClose();
        return;
      }
      append('err', `WORKSPACE NOT FOUND: "${q}"`);
      return;
    }

    if (lower.startsWith('sync ')) {
      const target = lower.slice(5).trim();
      if (target === 'all') {
        const connected = integrations.filter((i) => i.endpointUrl);
        if (connected.length === 0) {
          append('out', 'NO LIVE HTTP ENDPOINTS CONFIGURED TO SYNC');
          return;
        }
        for (const int of connected) await onSyncPlatform(int.platformId);
        append('ok', `SYNCED ${connected.length} CONNECTED ENDPOINT(S)`);
        return;
      }
      const plat = platforms.find(
        (p) => p.name.toLowerCase().includes(target) || p.slug.toLowerCase().includes(target)
      );
      if (!plat) {
        append('err', `PLATFORM NOT FOUND: "${target}"`);
        return;
      }
      await onSyncPlatform(plat.id);
      append('ok', `SYNC TRIGGERED FOR ${plat.name}`);
      return;
    }

    if (lower.startsWith('search ')) {
      if (searchResults.length === 0) {
        append('out', 'NO MATCHING PLATFORMS OR RESOURCES FOUND');
      } else {
        append('ok', searchResults.map((r) => `  • ${r.label} (${r.sub})`).join('\n'));
      }
      return;
    }

    append('err', `UNKNOWN COMMAND: "${cmd}". TYPE "help" FOR AVAILABLE COMMANDS.`);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-16 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#0A0D12] border border-[#55C7FF]/50 shadow-2xl overflow-hidden font-mono-tech"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 bg-[#10151B] border-b border-[#222B35]">
          <div className="flex items-center gap-2 text-xs">
            <Terminal className="w-3.5 h-3.5 text-[#B5F36B]" />
            <span className="font-bold tracking-wider text-slate-100">COMMAND OS // TERMINAL PALETTE</span>
            <span className="text-[10px] text-[#55C7FF] bg-[#55C7FF]/10 px-1.5 py-0.5 border border-[#55C7FF]/30">
              CMD+K
            </span>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Output Buffer */}
        <div ref={logRef} className="max-h-64 overflow-y-auto p-3.5 space-y-2 text-xs bg-[#0A0D12] border-b border-[#283341]">
          {lines.map((line) => (
            <pre
              key={line.id}
              className={`whitespace-pre-wrap font-mono-tech leading-relaxed ${
                line.kind === 'cmd'
                  ? 'text-[#7CD6FF] font-semibold'
                  : line.kind === 'ok'
                    ? 'text-[#B5F36B]'
                    : line.kind === 'err'
                      ? 'text-red-300'
                      : 'text-slate-200'
              }`}
            >
              {line.text}
            </pre>
          ))}
        </div>

        {/* Live Search Matches */}
        {searchResults.length > 0 && (
          <div className="border-b border-[#222B35] bg-[#0D1218] divide-y divide-[#1A222B]">
            {searchResults.map((res) => (
              <button
                key={res.id}
                type="button"
                onClick={res.action}
                className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-[#151D26] text-xs"
              >
                <span className="text-slate-200">{res.label}</span>
                <span className="text-[10px] text-[#B5F36B] truncate max-w-[240px]">{res.sub}</span>
              </button>
            ))}
          </div>
        )}

        {/* Prompt Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            execute(input);
          }}
          className="flex items-center gap-2 px-3 py-2.5 bg-[#0A0D12]"
        >
          <span className="text-[#B5F36B] text-xs font-bold shrink-0">root@cmd-os:~#</span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'Tab') {
                e.preventDefault();
                if (dynamicSuggestions[0]) setInput(dynamicSuggestions[0]);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                const next = Math.min(history.length - 1, histIdx + 1);
                if (history[next] !== undefined) {
                  setHistIdx(next);
                  setInput(history[next]);
                }
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                const next = histIdx - 1;
                if (next < 0) {
                  setHistIdx(-1);
                  setInput('');
                } else if (history[next] !== undefined) {
                  setHistIdx(next);
                  setInput(history[next]);
                }
              }
            }}
            placeholder="Type command (e.g. open kash, show revenue, sync all, help)..."
            className="flex-1 bg-transparent text-xs text-slate-100 outline-none placeholder:text-slate-600"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] bg-[#B5F36B]/15 text-[#B5F36B] border border-[#B5F36B]/40"
          >
            EXEC <CornerDownLeft className="w-3 h-3" />
          </button>
        </form>

        {/* Autocomplete Pills */}
        <div className="px-3 py-2 bg-[#10151B] border-t border-[#222B35] flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-slate-500 mr-1">SUGGESTIONS:</span>
          {dynamicSuggestions.map((sug) => (
            <button
              key={sug}
              type="button"
              onClick={() => execute(sug)}
              className="px-1.5 py-0.5 text-[10px] bg-[#080A0D] border border-[#222B35] hover:border-[#55C7FF] text-slate-300"
            >
              {sug}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
