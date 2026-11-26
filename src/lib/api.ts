import type {
  AlertRule,
  AppBootstrap,
  Integration,
  MetricDefinition,
  Platform,
  ResourceItem,
  SystemSettings,
  WorkspacePreset,
} from '../../shared/types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  bootstrap: () => request<AppBootstrap>('/api/bootstrap'),

  // Platforms
  createPlatform: (payload: Partial<Platform>) =>
    request<Platform>('/api/platforms', { method: 'POST', body: JSON.stringify(payload) }),
  updatePlatform: (id: string, payload: Partial<Platform>) =>
    request<Platform>(`/api/platforms/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deletePlatform: (id: string) =>
    request<{ ok: boolean }>(`/api/platforms/${id}`, { method: 'DELETE' }),
  markPlatformOpened: (id: string) =>
    request<Platform>(`/api/platforms/${id}/open`, { method: 'POST' }),
  reorderPlatforms: (orderedIds: string[]) =>
    request<Platform[]>('/api/platforms/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds }),
    }),

  // Integrations & AI Prompt Generator
  generatePrompt: (platformId: string, phase: 'analysis' | 'implementation', endpointPath?: string) =>
    request<{ prompt: string; integration: Integration }>('/api/integrations/prompt', {
      method: 'POST',
      body: JSON.stringify({ platformId, phase, endpointPath }),
    }),
  saveAnalysisProposal: (
    platformId: string,
    payload: {
      architectureSummary?: string;
      proposedEndpointPath?: string;
      proposedMetrics: MetricDefinition[];
    }
  ) =>
    request<Integration>(`/api/integrations/${platformId}/analyze`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  approveMetrics: (platformId: string, approvedMetrics: MetricDefinition[]) =>
    request<Integration>(`/api/integrations/${platformId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ approvedMetrics }),
    }),
  connectIntegration: (
    platformId: string,
    payload: {
      endpointUrl: string;
      authType: Integration['authType'];
      authHeaderName?: string;
      secret?: string;
      refreshIntervalSec?: number;
      dataSourceKind?: 'live' | 'sandbox_demo';
    }
  ) =>
    request<{ ok: boolean; integration: Integration; error?: string }>(
      `/api/integrations/${platformId}/connect`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  syncIntegration: (platformId: string) =>
    request<{ ok: boolean; integration?: Integration; error?: string }>(
      `/api/integrations/${platformId}/sync`,
      { method: 'POST' }
    ),
  revokeIntegration: (platformId: string) =>
    request<Integration>(`/api/integrations/${platformId}/revoke`, { method: 'POST' }),

  // Workspaces
  createWorkspace: (payload: Partial<WorkspacePreset>) =>
    request<WorkspacePreset>('/api/workspaces', { method: 'POST', body: JSON.stringify(payload) }),
  updateWorkspace: (id: string, payload: Partial<WorkspacePreset>) =>
    request<WorkspacePreset>(`/api/workspaces/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  activateWorkspace: (id: string) =>
    request<SystemSettings>(`/api/workspaces/${id}/activate`, { method: 'POST' }),
  resetWorkspace: (id: string) =>
    request<WorkspacePreset>(`/api/workspaces/${id}/reset`, { method: 'POST' }),
  deleteWorkspace: (id: string) =>
    request<{ ok: boolean }>(`/api/workspaces/${id}`, { method: 'DELETE' }),

  // Resources
  createResource: (payload: Partial<ResourceItem>) =>
    request<ResourceItem>('/api/resources', { method: 'POST', body: JSON.stringify(payload) }),
  updateResource: (id: string, payload: Partial<ResourceItem>) =>
    request<ResourceItem>(`/api/resources/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteResource: (id: string) =>
    request<{ ok: boolean }>(`/api/resources/${id}`, { method: 'DELETE' }),
  markResourceOpened: (id: string) =>
    request<ResourceItem>(`/api/resources/${id}/open`, { method: 'POST' }),

  // Alerts
  createAlertRule: (payload: Partial<AlertRule>) =>
    request<AlertRule>('/api/alerts/rules', { method: 'POST', body: JSON.stringify(payload) }),
  updateAlertRule: (id: string, payload: Partial<AlertRule>) =>
    request<AlertRule>(`/api/alerts/rules/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteAlertRule: (id: string) =>
    request<{ ok: boolean }>(`/api/alerts/rules/${id}`, { method: 'DELETE' }),
  ackTrigger: (id: string) =>
    request<{ ok: boolean }>(`/api/alerts/triggers/${id}/ack`, { method: 'POST' }),

  // Settings
  updateSettings: (payload: Partial<SystemSettings>) =>
    request<SystemSettings>('/api/settings', { method: 'PATCH', body: JSON.stringify(payload) }),
};
