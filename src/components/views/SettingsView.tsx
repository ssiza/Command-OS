import React, { useMemo, useState } from 'react';
import { Bell, KeyRound, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  AlertOperator,
  AlertRule,
  AlertSeverity,
  Integration,
  Platform,
  PlatformTelemetry,
  SystemSettings,
} from '../../../shared/types';
import { PanelFrame } from '../ui/Primitives';

interface Props {
  settings: SystemSettings;
  platforms: Platform[];
  integrations: Integration[];
  telemetry: Record<string, PlatformTelemetry>;
  alertRules: AlertRule[];
  onUpdateSettings: (patch: Partial<SystemSettings>) => Promise<void>;
  onCreateAlertRule: (payload: Partial<AlertRule>) => Promise<{ ok: boolean; error?: string }>;
  onToggleAlertRule: (id: string, enabled: boolean) => Promise<void>;
  onDeleteAlertRule: (id: string) => Promise<void>;
  onRevokeIntegration: (platformId: string) => Promise<void>;
}

export const SettingsView: React.FC<Props> = ({
  settings,
  platforms,
  integrations,
  telemetry,
  alertRules,
  onUpdateSettings,
  onCreateAlertRule,
  onToggleAlertRule,
  onDeleteAlertRule,
  onRevokeIntegration,
}) => {
  const [operatorHandle, setOperatorHandle] = useState(settings.operatorHandle);
  const [stationName, setStationName] = useState(settings.stationName);

  const [rulePlatformId, setRulePlatformId] = useState(platforms[0]?.id || '');
  const [ruleName, setRuleName] = useState('');
  const [ruleMetric, setRuleMetric] = useState('availabilityPct');
  const [ruleOp, setRuleOp] = useState<AlertOperator>('lt');
  const [ruleThreshold, setRuleThreshold] = useState('99.5');
  const [ruleSeverity, setRuleSeverity] = useState<AlertSeverity>('warning');
  const [ruleError, setRuleError] = useState('');

  // Only list metrics that are actually available for the chosen platform!
  const availableMetrics = useMemo(() => {
    const tel = telemetry[rulePlatformId];
    if (!tel || tel.dataMode === 'disconnected') return [];
    const standard = [
      { key: 'availabilityPct', label: 'API Availability (%)' },
      { key: 'latencyMs', label: 'Response Latency (ms)' },
      { key: 'errorRatePct', label: 'Error Rate (%)' },
    ];
    const custom = Object.values(tel.metrics).map((m) => ({
      key: m.key,
      label: m.label,
    }));
    return [...standard, ...custom];
  }, [rulePlatformId, telemetry]);

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setRuleError('');
    const res = await onCreateAlertRule({
      name: ruleName.trim() || `${ruleMetric} threshold`,
      platformId: rulePlatformId,
      metricKey: ruleMetric,
      operator: ruleOp,
      threshold: Number(ruleThreshold),
      severity: ruleSeverity,
      enabled: true,
    });
    if (!res.ok) {
      setRuleError(res.error || 'Failed to create alert rule');
    } else {
      setRuleName('');
    }
  };

  return (
    <div className="grid grid-cols-12 gap-3 font-mono-tech text-xs">
      {/* System & Telemetry Preferences */}
      <div className="col-span-12 lg:col-span-5 space-y-3">
        <PanelFrame title="COMMAND OS IDENTITY & DATA MODE" code="SYS-CFG">
          <div className="p-3.5 space-y-3">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">OPERATOR HANDLE</label>
              <input
                value={operatorHandle}
                onChange={(e) => setOperatorHandle(e.target.value)}
                className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none focus:border-[#55C7FF]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">WORKSTATION LABEL</label>
              <input
                value={stationName}
                onChange={(e) => setStationName(e.target.value)}
                className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none focus:border-[#55C7FF]"
              />
            </div>

            <div className="bg-[#0B0F14] border border-[#222B35] p-3 flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-200">DEMO TELEMETRY MODE</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Shows clearly badged DEMO DATA for unlinked sample platforms (KASH, BACHA, TIBIZNIS).
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ demoDataEnabled: !settings.demoDataEnabled })}
                className={`px-3 py-1 border font-bold text-[10px] ${
                  settings.demoDataEnabled
                    ? 'bg-[#55C7FF]/20 border-[#55C7FF] text-[#55C7FF]'
                    : 'bg-[#080A0D] border-[#222B35] text-slate-400'
                }`}
              >
                {settings.demoDataEnabled ? 'ENABLED' : 'DISABLED'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => onUpdateSettings({ operatorHandle, stationName })}
              className="w-full py-2 bg-[#B5F36B] text-[#080A0D] font-bold"
            >
              SAVE STATION SETTINGS
            </button>
          </div>
        </PanelFrame>

        <PanelFrame title="ENCRYPTED CREDENTIAL VAULT & ACCESS CONTROL" code="SEC-VAULT">
          <div className="p-3.5 space-y-2.5">
            <div className="flex items-start gap-2 text-[11px] text-slate-400 bg-[#0B0F14] border border-[#222B35] p-2.5">
              <ShieldCheck className="w-4 h-4 text-[#B5F36B] shrink-0 mt-0.5" />
              <span>
                Integration tokens are encrypted at rest with AES-256-GCM on the server and never transmitted to the browser.
              </span>
            </div>

            {integrations.map((int) => {
              const plat = platforms.find((p) => p.id === int.platformId);
              if (!plat) return null;
              return (
                <div
                  key={int.id}
                  className="bg-[#0B0F14] border border-[#222B35] px-2.5 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-[#A78BFA]" />
                      {plat.name}
                    </div>
                    <div className="text-[11px] text-slate-300 truncate">
                      STATUS: {int.status.toUpperCase()} {int.hasSecret ? `// TOKEN ${int.secretHint}` : '// NO SECRET'}
                    </div>
                  </div>
                  {int.status === 'connected' || int.hasSecret ? (
                    <button
                      type="button"
                      onClick={() => onRevokeIntegration(plat.id)}
                      className="px-2 py-1 text-[10px] border border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                    >
                      REVOKE
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </PanelFrame>

        <PanelFrame title="KEYBOARD SHORTCUTS" code="KEYS">
          <div className="p-3 space-y-1.5 text-[11px]">
            <div className="flex justify-between text-slate-300">
              <span>Global Command Terminal</span>
              <kbd className="px-1.5 py-0.5 bg-[#080A0D] border border-[#222B35] text-[#B5F36B]">CMD / CTRL + K</kbd>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Quick Switch Sections</span>
              <kbd className="px-1.5 py-0.5 bg-[#080A0D] border border-[#222B35] text-[#55C7FF]">ALT + 1 .. 8</kbd>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Terminal History / Autocomplete</span>
              <kbd className="px-1.5 py-0.5 bg-[#080A0D] border border-[#222B35] text-slate-300">↑ ↓ / TAB</kbd>
            </div>
          </div>
        </PanelFrame>
      </div>

      {/* Centralized Alert Rules */}
      <div className="col-span-12 lg:col-span-7">
        <PanelFrame title="CENTRALIZED NOTIFICATION & ALERT RULES" code="ALT-CFG">
          <div className="p-3.5 space-y-4">
            <form onSubmit={handleCreateRule} className="bg-[#0B0F14] border border-[#222B35] p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#55C7FF]">
                <Bell className="w-3.5 h-3.5" />
                CREATE METRIC THRESHOLD RULE (APPROVED/AVAILABLE METRICS ONLY)
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">PLATFORM</label>
                  <select
                    value={rulePlatformId}
                    onChange={(e) => {
                      setRulePlatformId(e.target.value);
                      setRuleMetric('availabilityPct');
                    }}
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2 py-1.5 text-slate-100 outline-none"
                  >
                    {platforms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">AVAILABLE METRIC</label>
                  <select
                    value={ruleMetric}
                    onChange={(e) => setRuleMetric(e.target.value)}
                    disabled={availableMetrics.length === 0}
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2 py-1.5 text-slate-100 outline-none disabled:opacity-50"
                  >
                    {availableMetrics.length === 0 ? (
                      <option value="">NO METRICS AVAILABLE</option>
                    ) : (
                      availableMetrics.map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div className="col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-1">RULE NAME</label>
                  <input
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    placeholder="e.g. Revenue drop watch"
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2 py-1.5 text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">CONDITION</label>
                  <select
                    value={ruleOp}
                    onChange={(e) => setRuleOp(e.target.value as AlertOperator)}
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2 py-1.5 text-slate-100 outline-none"
                  >
                    <option value="lt">&lt; BELOW</option>
                    <option value="gt">&gt; ABOVE</option>
                    <option value="eq">= EQUAL</option>
                    <option value="offline">OFFLINE</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">THRESHOLD</label>
                  <input
                    type="number"
                    step="any"
                    value={ruleThreshold}
                    onChange={(e) => setRuleThreshold(e.target.value)}
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2 py-1.5 text-slate-100 outline-none"
                  />
                </div>
              </div>

              {ruleError && <div className="text-[11px] text-red-400">{ruleError}</div>}

              <div className="flex items-center justify-between pt-1">
                <select
                  value={ruleSeverity}
                  onChange={(e) => setRuleSeverity(e.target.value as AlertSeverity)}
                  className="bg-[#080A0D] border border-[#222B35] px-2 py-1 text-slate-200 outline-none"
                >
                  <option value="info">SEVERITY: INFO</option>
                  <option value="warning">SEVERITY: WARNING</option>
                  <option value="critical">SEVERITY: CRITICAL</option>
                </select>
                <button
                  type="submit"
                  disabled={availableMetrics.length === 0}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#B5F36B] text-[#080A0D] font-bold disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                  ARM ALERT RULE
                </button>
              </div>
            </form>

            <div className="divide-y divide-[#1A222B] border border-[#222B35] bg-[#0B0F14]">
              {alertRules.map((rule) => {
                const plat = platforms.find((p) => p.id === rule.platformId);
                return (
                  <div key={rule.id} className="p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-200 flex items-center gap-2">
                        <span>{rule.name}</span>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 uppercase border ${
                            rule.severity === 'critical'
                              ? 'text-red-400 border-red-500/40 bg-red-500/10'
                              : 'text-amber-400 border-amber-500/40 bg-amber-500/10'
                          }`}
                        >
                          {rule.severity}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {plat?.name || rule.platformId} · {rule.metricKey} {rule.operator} {rule.threshold}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleAlertRule(rule.id, !rule.enabled)}
                        className={`px-2 py-1 text-[10px] border ${
                          rule.enabled
                            ? 'border-[#B5F36B]/40 text-[#B5F36B] bg-[#B5F36B]/10'
                            : 'border-[#222B35] text-slate-500'
                        }`}
                      >
                        {rule.enabled ? 'ARMED' : 'MUTED'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAlertRule(rule.id)}
                        className="p-1 text-slate-500 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </PanelFrame>
      </div>
    </div>
  );
};
