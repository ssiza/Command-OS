import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Code2,
  FlaskConical,
  Lock,
  Plug,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AuthType,
  Integration,
  MetricCategory,
  MetricDefinition,
  MetricFormat,
  Platform,
} from '../../../shared/types';
import { api } from '../../lib/api';
import { formatRelativeTime } from '../../lib/format';
import { DataBadge, PanelFrame } from '../ui/Primitives';

interface Props {
  platforms: Platform[];
  integrations: Integration[];
  initialPlatformId?: string;
  onRefreshBootstrap: () => Promise<void>;
}

const STEPS = [
  { num: 1, label: 'SELECT' },
  { num: 2, label: 'ANALYSIS PROMPT' },
  { num: 3, label: 'AI PROPOSAL' },
  { num: 4, label: 'APPROVE METRICS' },
  { num: 5, label: 'IMPL PROMPT' },
  { num: 6, label: 'CONNECT' },
  { num: 7, label: 'HOMEPAGE CONFIG' },
];

export const IntegrationsView: React.FC<Props> = ({
  platforms,
  integrations,
  initialPlatformId,
  onRefreshBootstrap,
}) => {
  const [selectedPlatformId, setSelectedPlatformId] = useState<string>(
    initialPlatformId || platforms[0]?.id || ''
  );
  const [step, setStep] = useState<number>(2);
  const [analysisPrompt, setAnalysisPrompt] = useState<string>('');
  const [implPrompt, setImplPrompt] = useState<string>('');
  const [copiedWhich, setCopiedWhich] = useState<'analysis' | 'impl' | null>(null);

  const [proposalJson, setProposalJson] = useState<string>('');
  const [proposalErr, setProposalErr] = useState<string>('');

  const [candidateMetrics, setCandidateMetrics] = useState<MetricDefinition[]>([]);

  // Step 6 connection state
  const [endpointUrl, setEndpointUrl] = useState<string>('');
  const [authType, setAuthType] = useState<AuthType>('bearer');
  const [authHeaderName, setAuthHeaderName] = useState<string>('Authorization');
  const [secretInput, setSecretInput] = useState<string>('');
  const [refreshSec, setRefreshSec] = useState<number>(15);
  const [dataSourceKind, setDataSourceKind] = useState<'live' | 'sandbox_demo'>('live');
  const [connectStatus, setConnectStatus] = useState<{ ok?: boolean; msg?: string }>({});
  const [busy, setBusy] = useState<boolean>(false);

  const platform = platforms.find((p) => p.id === selectedPlatformId) || platforms[0];
  const integration = integrations.find((i) => i.platformId === platform?.id);

  useEffect(() => {
    if (initialPlatformId) setSelectedPlatformId(initialPlatformId);
  }, [initialPlatformId]);

  useEffect(() => {
    if (!platform) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.generatePrompt(platform.id, 'analysis');
        if (!cancelled) setAnalysisPrompt(res.prompt);
      } catch {
        // ignore
      }
      if (integration) {
        setEndpointUrl(integration.endpointUrl || '');
        setAuthType(integration.authType || 'bearer');
        setAuthHeaderName(integration.authHeaderName || 'Authorization');
        setRefreshSec(integration.refreshIntervalSec || 15);
        setDataSourceKind(integration.dataSourceKind || 'live');
        const merged =
          integration.proposedMetrics.length > 0
            ? integration.proposedMetrics
            : integration.approvedMetrics;
        setCandidateMetrics(merged);
      } else {
        setEndpointUrl('');
        setCandidateMetrics([]);
      }
      setConnectStatus({});
      setSecretInput('');
    })();
    return () => {
      cancelled = true;
    };
  }, [platform?.id, integration?.updatedAt]);

  useEffect(() => {
    if (!platform || step !== 5) return;
    api
      .generatePrompt(platform.id, 'implementation', endpointUrl || '/api/command-os/telemetry')
      .then((res) => setImplPrompt(res.prompt))
      .catch(() => {});
  }, [platform?.id, step, endpointUrl, integration?.approvedMetrics.length]);

  if (!platform) return null;

  const copyText = async (text: string, which: 'analysis' | 'impl') => {
    await navigator.clipboard.writeText(text);
    setCopiedWhich(which);
    setTimeout(() => setCopiedWhich(null), 1800);
  };

  const handleParseProposal = async () => {
    setProposalErr('');
    try {
      const cleaned = proposalJson
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      const proposed: MetricDefinition[] = (parsed.proposedMetrics || []).map((m: any) => ({
        key: String(m.key || 'metric'),
        label: String(m.label || m.key || 'Metric'),
        category: (m.category || 'operations') as MetricCategory,
        format: (m.format || 'number') as MetricFormat,
        aggregationKey: m.aggregationKey,
        sourceField: m.sourceField,
        description: m.description,
        approved: true,
        showOnHomepage: true,
        visualizationType: 'kpi',
      }));
      if (proposed.length === 0) {
        setProposalErr('No proposedMetrics array found in JSON.');
        return;
      }
      await api.saveAnalysisProposal(platform.id, {
        architectureSummary: parsed.architectureSummary,
        proposedEndpointPath: parsed.proposedEndpointPath,
        proposedMetrics: proposed,
      });
      if (parsed.proposedEndpointPath && !endpointUrl) {
        setEndpointUrl(parsed.proposedEndpointPath);
      }
      setCandidateMetrics(proposed);
      await onRefreshBootstrap();
      setStep(4);
    } catch (err: any) {
      setProposalErr(err?.message || 'Invalid JSON format. Paste the JSON block returned by your AI assistant.');
    }
  };

  const loadSampleProposal = () => {
    const sample = {
      platformSlug: platform.slug,
      architectureSummary: `${platform.name} Node/Express + PostgreSQL read-only summary service`,
      proposedEndpointPath: '/api/command-os/telemetry',
      recommendedAuth: 'bearer',
      proposedMetrics: [
        {
          key: 'gross_revenue',
          label: 'Gross Revenue (24h)',
          category: 'financial',
          format: 'currency',
          aggregationKey: 'revenue',
          sourceField: 'ledger_entries.amount_cents',
          description: 'Total settled revenue over trailing 24 hours.',
        },
        {
          key: 'tx_volume',
          label: 'Transaction Volume',
          category: 'financial',
          format: 'number',
          aggregationKey: 'transactions',
          sourceField: 'ledger_entries.count',
          description: 'Count of completed transactions.',
        },
        {
          key: 'total_users',
          label: 'Registered Users',
          category: 'users',
          format: 'number',
          aggregationKey: 'total_users',
          sourceField: 'users.id (count)',
          description: 'Total registered non-deleted user accounts.',
        },
        {
          key: 'active_users',
          label: 'Active Users (24h)',
          category: 'users',
          format: 'number',
          aggregationKey: 'active_users',
          sourceField: 'sessions.user_id (distinct 24h)',
          description: 'Distinct active user sessions in last 24h.',
        },
        {
          key: 'pending_ops',
          label: 'Pending Operations',
          category: 'operations',
          format: 'number',
          aggregationKey: 'pending_ops',
          sourceField: 'jobs.status = pending',
          description: 'Queued operations awaiting worker execution.',
        },
      ],
    };
    setProposalJson(JSON.stringify(sample, null, 2));
  };

  const handleSaveApprovedMetrics = async (nextStep?: number) => {
    const approved = candidateMetrics.filter((m) => m.approved);
    await api.approveMetrics(platform.id, approved);
    await onRefreshBootstrap();
    if (nextStep) setStep(nextStep);
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setConnectStatus({});
    try {
      const res = await api.connectIntegration(platform.id, {
        endpointUrl,
        authType,
        authHeaderName,
        secret: secretInput || undefined,
        refreshIntervalSec: refreshSec,
        dataSourceKind,
      });
      await onRefreshBootstrap();
      setConnectStatus({
        ok: true,
        msg: `CONNECTED & VALIDATED (${res.integration.latencyMs}ms) — ${res.integration.approvedMetrics.length} METRICS ACTIVE`,
      });
      setSecretInput('');
    } catch (err: any) {
      setConnectStatus({ ok: false, msg: err?.message || 'Connection validation failed' });
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    await api.revokeIntegration(platform.id);
    await onRefreshBootstrap();
    setConnectStatus({ ok: false, msg: 'INTEGRATION ACCESS REVOKED AND SECRETS PURGED' });
  };

  const addCustomCandidateMetric = () => {
    setCandidateMetrics((prev) => [
      ...prev,
      {
        key: `custom_metric_${prev.length + 1}`,
        label: `Custom Metric ${prev.length + 1}`,
        category: 'operations',
        format: 'number',
        approved: true,
        showOnHomepage: true,
        visualizationType: 'kpi',
      },
    ]);
  };

  return (
    <div className="grid grid-cols-12 gap-3 font-mono-tech text-xs">
      {/* Left Sidebar: Step 1 Platform Selector */}
      <div className="col-span-12 lg:col-span-4 space-y-2">
        <PanelFrame title="STEP 1 // SELECT PLATFORM" code="INT-01">
          <div className="divide-y divide-[#1A222B]">
            {platforms.map((p) => {
              const int = integrations.find((i) => i.platformId === p.id);
              const active = p.id === platform.id;
              const status = int?.status || 'disconnected';
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlatformId(p.id)}
                  className={`w-full text-left p-3 transition-colors flex items-center justify-between gap-2 ${
                    active ? 'bg-[#151E28] border-l-2 border-l-[#B5F36B]' : 'hover:bg-[#121820]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: p.accentColor }}
                      />
                      <span className="font-bold text-slate-100 truncate">{p.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {int?.approvedMetrics.length || 0} APPROVED METRICS ·{' '}
                      {int?.lastSyncAt ? `SYNCED ${formatRelativeTime(int.lastSyncAt)}` : 'NOT SYNCED'}
                    </div>
                  </div>
                  <DataBadge
                    mode={
                      status === 'connected'
                        ? int?.dataSourceKind === 'sandbox_demo'
                          ? 'demo'
                          : 'live'
                        : status === 'error'
                          ? 'error'
                          : 'disconnected'
                    }
                    label={status.toUpperCase()}
                  />
                </button>
              );
            })}
          </div>
        </PanelFrame>

        {/* Security Guarantees Card */}
        <PanelFrame title="ZERO-TRUST INTEGRATION CONTRACT" code="SEC-POL">
          <div className="p-3 space-y-1.5 text-[11px] text-slate-400">
            <div className="flex items-center gap-2 text-[#B5F36B]">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>READ-ONLY ENDPOINTS · NO DIRECT DB ACCESS</span>
            </div>
            <div>• Explicit metric allowlist enforced on backend</div>
            <div>• Zero PII or customer records exposed</div>
            <div>• Credentials encrypted at rest (AES-256-GCM)</div>
            <div>• Independently revocable per platform</div>
          </div>
        </PanelFrame>
      </div>

      {/* Main 7-Step AI-Assisted Integration Workbench */}
      <div className="col-span-12 lg:col-span-8 space-y-3">
        {/* Stepper Bar */}
        <div className="panel-surface p-2.5 flex flex-wrap gap-2">
          {STEPS.map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`px-3 py-1.5 text-[11px] font-semibold border transition-colors ${
                step === s.num
                  ? 'bg-[#A78BFA]/22 border-[#A78BFA] text-[#DDD6FE] font-bold'
                  : 'bg-[#151C25] border-[#2B3746] text-slate-200 hover:text-white hover:border-[#3D4F63]'
              }`}
            >
              0{s.num}. {s.label}
            </button>
          ))}
        </div>

        {/* STEP 2: BUILT-IN AI PROMPT GENERATOR (ANALYSIS) */}
        {step === 2 && (
          <PanelFrame
            title={`STEP 2 // GENERATE INTEGRATION PROMPT — ${platform.name}`}
            code="AI-PHASE-1"
            actions={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => copyText(analysisPrompt, 'analysis')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#B5F36B] text-[#080A0D] font-bold text-[10px]"
                >
                  {copiedWhich === 'analysis' ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <ClipboardCopy className="w-3 h-3" />
                  )}
                  {copiedWhich === 'analysis' ? 'COPIED PROMPT' : 'COPY PROMPT'}
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-2.5 py-1 border border-[#55C7FF]/50 text-[#55C7FF] text-[10px]"
                >
                  NEXT: IMPORT AI PROPOSAL →
                </button>
              </div>
            }
          >
            <div className="p-3.5 space-y-3">
              <div className="bg-[#0B0F14] border border-[#A78BFA]/30 p-2.5 text-[11px] text-slate-300 flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
                <span>
                  Copy this standardized prompt into <strong>Claude, Cursor, ChatGPT, or Replit Agent</strong> inside the{' '}
                  <strong>{platform.name}</strong> repository. It instructs the assistant to inspect the codebase{' '}
                  <em>without modifying any files</em> and return a structured JSON metric proposal.
                </span>
              </div>
              <pre className="bg-[#0B0F14] border border-[#2C3847] p-4 text-xs text-slate-100 overflow-x-auto max-h-[440px] whitespace-pre-wrap leading-relaxed">
                {analysisPrompt}
              </pre>
            </div>
          </PanelFrame>
        )}

        {/* STEP 3: IMPORT AI ANALYSIS PROPOSAL */}
        {step === 3 && (
          <PanelFrame
            title={`STEP 3 // IMPORT AI CODEBASE ANALYSIS — ${platform.name}`}
            code="AI-PROPOSAL"
            actions={
              <button
                type="button"
                onClick={loadSampleProposal}
                className="inline-flex items-center gap-1 px-2 py-1 border border-[#55C7FF]/40 text-[#55C7FF] text-[10px]"
              >
                <FlaskConical className="w-3 h-3" />
                LOAD EXAMPLE JSON
              </button>
            }
          >
            <div className="p-3.5 space-y-3">
              <p className="text-[11px] text-slate-400">
                Paste the JSON proposal returned by your AI coding assistant from Phase 1. You will review and approve each metric in Step 4 before any endpoint is implemented or connected.
              </p>
              <textarea
                rows={12}
                value={proposalJson}
                onChange={(e) => setProposalJson(e.target.value)}
                placeholder='Paste JSON block { "platformSlug": "...", "proposedMetrics": [...] }'
                className="w-full bg-[#080A0D] border border-[#222B35] focus:border-[#A78BFA] p-3 text-[11px] text-slate-100 outline-none"
              />
              {proposalErr && <div className="text-red-400 text-[11px]">{proposalErr}</div>}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="text-[11px] text-slate-400 hover:text-slate-200 underline"
                >
                  Skip to manual metric editor →
                </button>
                <button
                  type="button"
                  onClick={handleParseProposal}
                  className="px-4 py-2 bg-[#A78BFA] text-[#080A0D] font-bold text-xs"
                >
                  PARSE & REVIEW PROPOSAL
                </button>
              </div>
            </div>
          </PanelFrame>
        )}

        {/* STEP 4: METRIC APPROVAL */}
        {step === 4 && (
          <PanelFrame
            title={`STEP 4 // APPROVE EXPOSED METRICS — ${platform.name}`}
            code="ALLOWLIST"
            actions={
              <button
                type="button"
                onClick={addCustomCandidateMetric}
                className="inline-flex items-center gap-1 px-2 py-1 border border-[#222B35] hover:border-[#55C7FF] text-slate-200 text-[10px]"
              >
                <Plus className="w-3 h-3" />
                ADD METRIC
              </button>
            }
          >
            <div className="p-3.5 space-y-3">
              {integration?.analysisSummary && (
                <div className="bg-[#0B0F14] border border-[#222B35] p-2.5 text-[11px] text-slate-300">
                  <span className="text-[#55C7FF]">AI ARCHITECTURE SUMMARY:</span> {integration.analysisSummary}
                </div>
              )}

              <div className="space-y-2 max-h-[360px] overflow-y-auto">
                {candidateMetrics.length === 0 ? (
                  <div className="p-6 text-center border border-dashed border-[#222B35] text-slate-500">
                    NO CANDIDATE METRICS YET — IMPORT AN AI PROPOSAL IN STEP 3 OR CLICK "ADD METRIC".
                  </div>
                ) : (
                  candidateMetrics.map((m, idx) => (
                    <div
                      key={`${m.key}-${idx}`}
                      className={`border p-2.5 grid grid-cols-12 gap-2 items-center ${
                        m.approved
                          ? 'bg-[#0C1218] border-[#B5F36B]/40'
                          : 'bg-[#080A0D] border-[#222B35] opacity-60'
                      }`}
                    >
                      <div className="col-span-1">
                        <input
                          type="checkbox"
                          checked={m.approved}
                          onChange={(e) => {
                            const next = [...candidateMetrics];
                            next[idx] = { ...m, approved: e.target.checked };
                            setCandidateMetrics(next);
                          }}
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          value={m.key}
                          onChange={(e) => {
                            const next = [...candidateMetrics];
                            next[idx] = { ...m, key: e.target.value };
                            setCandidateMetrics(next);
                          }}
                          className="w-full bg-[#080A0D] border border-[#222B35] px-1.5 py-1 text-[11px] text-[#55C7FF]"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          value={m.label}
                          onChange={(e) => {
                            const next = [...candidateMetrics];
                            next[idx] = { ...m, label: e.target.value };
                            setCandidateMetrics(next);
                          }}
                          className="w-full bg-[#080A0D] border border-[#222B35] px-1.5 py-1 text-[11px] text-slate-100"
                        />
                      </div>
                      <div className="col-span-2">
                        <select
                          value={m.format}
                          onChange={(e) => {
                            const next = [...candidateMetrics];
                            next[idx] = { ...m, format: e.target.value as MetricFormat };
                            setCandidateMetrics(next);
                          }}
                          className="w-full bg-[#080A0D] border border-[#222B35] px-1 py-1 text-[10px] text-slate-200"
                        >
                          <option value="currency">CURRENCY</option>
                          <option value="number">NUMBER</option>
                          <option value="percent">PERCENT</option>
                          <option value="ms">MS</option>
                        </select>
                      </div>
                      <div className="col-span-2">
                        <select
                          value={m.aggregationKey || ''}
                          onChange={(e) => {
                            const next = [...candidateMetrics];
                            next[idx] = { ...m, aggregationKey: e.target.value || undefined };
                            setCandidateMetrics(next);
                          }}
                          className="w-full bg-[#080A0D] border border-[#222B35] px-1 py-1 text-[10px] text-slate-300"
                        >
                          <option value="">NO GLOBAL SUM</option>
                          <option value="revenue">SUM: REVENUE</option>
                          <option value="transactions">SUM: TX</option>
                          <option value="total_users">SUM: USERS</option>
                          <option value="active_users">SUM: ACTIVE</option>
                          <option value="orders">SUM: ORDERS</option>
                          <option value="pending_ops">SUM: PENDING</option>
                        </select>
                      </div>
                      <div className="col-span-1 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setCandidateMetrics(candidateMetrics.filter((_, i) => i !== idx))
                          }
                          className="text-slate-500 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#222B35]">
                <button
                  type="button"
                  onClick={() => handleSaveApprovedMetrics(5)}
                  className="px-4 py-2 bg-[#B5F36B] text-[#080A0D] font-bold text-xs"
                >
                  APPROVE ALLOWLIST & GENERATE IMPL PROMPT →
                </button>
              </div>
            </div>
          </PanelFrame>
        )}

        {/* STEP 5: IMPLEMENTATION PROMPT */}
        {step === 5 && (
          <PanelFrame
            title={`STEP 5 // READ-ONLY IMPLEMENTATION PROMPT — ${platform.name}`}
            code="AI-PHASE-2"
            actions={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => copyText(implPrompt, 'impl')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#B5F36B] text-[#080A0D] font-bold text-[10px]"
                >
                  {copiedWhich === 'impl' ? <Check className="w-3 h-3" /> : <ClipboardCopy className="w-3 h-3" />}
                  {copiedWhich === 'impl' ? 'COPIED' : 'COPY IMPL PROMPT'}
                </button>
                <button
                  type="button"
                  onClick={() => setStep(6)}
                  className="px-2.5 py-1 border border-[#55C7FF]/50 text-[#55C7FF] text-[10px]"
                >
                  NEXT: CONNECT ENDPOINT →
                </button>
              </div>
            }
          >
            <div className="p-3.5 space-y-3">
              <div className="bg-[#0B0F14] border border-[#B5F36B]/30 p-2.5 text-[11px] text-slate-300 flex items-start gap-2">
                <Code2 className="w-4 h-4 text-[#B5F36B] shrink-0 mt-0.5" />
                <span>
                  This prompt authorizes your AI assistant to implement a dedicated, rate-limited, read-only{' '}
                  <code>GET</code> endpoint exposing <strong>ONLY</strong> your {integration?.approvedMetrics.length || 0} approved metrics.
                </span>
              </div>
              <pre className="bg-[#080A0D] border border-[#222B35] p-3 text-[11px] text-slate-200 overflow-x-auto max-h-[420px] whitespace-pre-wrap leading-relaxed">
                {implPrompt}
              </pre>
            </div>
          </PanelFrame>
        )}

        {/* STEP 6: CONNECTION & LIVE VALIDATION */}
        {step === 6 && (
          <PanelFrame
            title={`STEP 6 // ENDPOINT CONNECTION & VALIDATION — ${platform.name}`}
            code="CONN-VAL"
            actions={
              integration?.status === 'connected' ? (
                <button
                  type="button"
                  onClick={handleRevoke}
                  className="inline-flex items-center gap-1 px-2 py-1 border border-red-500/40 bg-red-500/10 text-red-400 text-[10px]"
                >
                  <ShieldAlert className="w-3 h-3" />
                  REVOKE ACCESS
                </button>
              ) : undefined
            }
          >
            <form onSubmit={handleConnect} className="p-3.5 space-y-3">
              <div className="bg-[#0B0F14] border border-[#222B35] p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400">
                  Want to test live HTTP validation end-to-end right now?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEndpointUrl(`${window.location.origin}/api/sandbox/${platform.slug}/telemetry`);
                    setAuthType('none');
                    setDataSourceKind('sandbox_demo');
                  }}
                  className="px-2 py-1 border border-[#55C7FF]/40 bg-[#55C7FF]/10 text-[#55C7FF] text-[10px]"
                >
                  USE SANDBOX HTTP ENDPOINT (DEMO)
                </button>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 mb-1">INTEGRATION ENDPOINT URL *</label>
                <input
                  required
                  value={endpointUrl}
                  onChange={(e) => setEndpointUrl(e.target.value)}
                  placeholder="https://api.yourdomain.com/api/command-os/telemetry"
                  className="w-full bg-[#080A0D] border border-[#222B35] focus:border-[#55C7FF] px-2.5 py-1.5 text-slate-100 outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">AUTH METHOD</label>
                  <select
                    value={authType}
                    onChange={(e) => setAuthType(e.target.value as AuthType)}
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2 py-1.5 text-slate-100 outline-none"
                  >
                    <option value="bearer">BEARER TOKEN</option>
                    <option value="api_key_header">CUSTOM API HEADER</option>
                    <option value="hmac_signature">HMAC-SHA256</option>
                    <option value="none">NONE (PUBLIC/LOCAL)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">HEADER NAME</label>
                  <input
                    value={authHeaderName}
                    onChange={(e) => setAuthHeaderName(e.target.value)}
                    disabled={authType !== 'api_key_header'}
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2 py-1.5 text-slate-100 outline-none disabled:opacity-40"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">REFRESH INTERVAL (SEC)</label>
                  <input
                    type="number"
                    min={5}
                    value={refreshSec}
                    onChange={(e) => setRefreshSec(Number(e.target.value))}
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2 py-1.5 text-slate-100 outline-none"
                  />
                </div>
              </div>

              {authType !== 'none' && (
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    INTEGRATION SECRET / TOKEN{' '}
                    {integration?.hasSecret ? `(STORED: ${integration.secretHint})` : ''}
                  </label>
                  <input
                    type="password"
                    value={secretInput}
                    onChange={(e) => setSecretInput(e.target.value)}
                    placeholder={
                      integration?.hasSecret
                        ? 'Leave blank to keep existing encrypted token'
                        : 'Paste read-only COMMAND_OS_INTEGRATION_TOKEN'
                    }
                    className="w-full bg-[#080A0D] border border-[#222B35] focus:border-[#B5F36B] px-2.5 py-1.5 text-slate-100 outline-none"
                  />
                </div>
              )}

              {connectStatus.msg && (
                <div
                  className={`p-2.5 border text-[11px] flex items-center gap-2 ${
                    connectStatus.ok
                      ? 'bg-[#B5F36B]/10 border-[#B5F36B]/40 text-[#B5F36B]'
                      : 'bg-red-500/10 border-red-500/40 text-red-400'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{connectStatus.msg}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-[#222B35]">
                <button
                  type="button"
                  onClick={async () => {
                    await api.syncIntegration(platform.id);
                    await onRefreshBootstrap();
                  }}
                  disabled={!integration?.endpointUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#222B35] text-slate-300 disabled:opacity-40"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  TEST SYNC NOW
                </button>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B5F36B] text-[#080A0D] font-bold disabled:opacity-50"
                >
                  <Plug className="w-3.5 h-3.5" />
                  {busy ? 'VALIDATING ENDPOINT...' : 'VALIDATE & CONNECT'}
                </button>
              </div>
            </form>
          </PanelFrame>
        )}

        {/* STEP 7: HOMEPAGE METRIC CONFIGURATION */}
        {step === 7 && (
          <PanelFrame
            title={`STEP 7 // HOMEPAGE DISPLAY CONFIGURATION — ${platform.name}`}
            code="DISP-CFG"
          >
            <div className="p-3.5 space-y-3">
              <p className="text-[11px] text-slate-400">
                Choose which approved metrics appear inside the Homepage Approved Metric Modules widget, along with their visualization type and accent color.
              </p>

              <div className="space-y-2">
                {candidateMetrics
                  .filter((m) => m.approved)
                  .map((m, idx) => (
                    <div
                      key={m.key}
                      className="bg-[#0B0F14] border border-[#222B35] p-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <label className="inline-flex items-center gap-2 text-slate-200">
                        <input
                          type="checkbox"
                          checked={Boolean(m.showOnHomepage)}
                          onChange={(e) => {
                            const next = candidateMetrics.map((item) =>
                              item.key === m.key ? { ...item, showOnHomepage: e.target.checked } : item
                            );
                            setCandidateMetrics(next);
                          }}
                        />
                        <span>{m.label}</span>
                        <span className="text-[10px] text-slate-500">({m.key})</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <select
                          value={m.visualizationType || 'kpi'}
                          onChange={(e) => {
                            const next = candidateMetrics.map((item) =>
                              item.key === m.key
                                ? { ...item, visualizationType: e.target.value as any }
                                : item
                            );
                            setCandidateMetrics(next);
                          }}
                          className="bg-[#080A0D] border border-[#222B35] px-2 py-1 text-[10px] text-slate-200"
                        >
                          <option value="kpi">KPI COUNTER</option>
                          <option value="sparkline">SPARKLINE</option>
                          <option value="bar">BAR</option>
                          <option value="gauge">GAUGE</option>
                        </select>
                        <input
                          type="color"
                          value={m.accentColor || platform.accentColor}
                          onChange={(e) => {
                            const next = candidateMetrics.map((item) =>
                              item.key === m.key ? { ...item, accentColor: e.target.value } : item
                            );
                            setCandidateMetrics(next);
                          }}
                          className="w-7 h-6 bg-transparent border border-[#222B35] cursor-pointer"
                        />
                      </div>
                    </div>
                  ))}
              </div>

              <div className="flex justify-end pt-2 border-t border-[#222B35]">
                <button
                  type="button"
                  onClick={() => handleSaveApprovedMetrics()}
                  className="px-4 py-2 bg-[#B5F36B] text-[#080A0D] font-bold text-xs"
                >
                  SAVE HOMEPAGE CONFIGURATION
                </button>
              </div>
            </div>
          </PanelFrame>
        )}
      </div>
    </div>
  );
};
