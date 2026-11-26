export type NavSection =
  | 'HOME'
  | 'PLATFORMS'
  | 'ANALYTICS'
  | 'INTEGRATIONS'
  | 'SYSTEM_MONITOR'
  | 'ACTIVITY'
  | 'RESOURCES'
  | 'SETTINGS';

export type PlatformCategory =
  | 'FINTECH'
  | 'COMMERCE'
  | 'SAAS'
  | 'INFRASTRUCTURE'
  | 'AI_SYSTEMS'
  | 'VENTURE'
  | 'INTERNAL';

export type NodeKind = 'core' | 'business' | 'api' | 'infra' | 'external' | 'project';

export interface Platform {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  category: PlatformCategory;
  nodeKind: NodeKind;
  mainUrl: string;
  adminDashboardUrl: string;
  statusPageUrl?: string;
  accentColor: string;
  tags: string[];
  notes: string;
  isFavorite: boolean;
  isPinned: boolean;
  sortOrder: number;
  lastOpenedAt?: string;
  connections: string[]; // IDs of connected platforms/nodes
  createdAt: string;
  updatedAt: string;
}

export type MetricCategory = 'financial' | 'users' | 'operations' | 'technical';
export type MetricFormat = 'currency' | 'number' | 'percent' | 'ms' | 'status';

export interface MetricDefinition {
  key: string;
  label: string;
  category: MetricCategory;
  format: MetricFormat;
  unit?: string;
  description?: string;
  approved: boolean;
  sourceField?: string;
  aggregationKey?: string; // standard canonical key e.g. 'revenue', 'transactions', 'total_users', 'active_users', 'orders', 'pending_ops'
  showOnHomepage?: boolean;
  visualizationType?: 'kpi' | 'sparkline' | 'bar' | 'gauge';
  accentColor?: string;
  refreshIntervalSec?: number;
}

export type IntegrationStatus =
  | 'disconnected'
  | 'analyzing'
  | 'pending_approval'
  | 'connected'
  | 'error'
  | 'revoked';

export type AuthType = 'bearer' | 'api_key_header' | 'hmac_signature' | 'none';

export interface Integration {
  id: string;
  platformId: string;
  status: IntegrationStatus;
  authType: AuthType;
  authHeaderName: string;
  hasSecret: boolean;
  secretHint?: string;
  endpointUrl: string;
  refreshIntervalSec: number;
  approvedMetrics: MetricDefinition[];
  proposedMetrics: MetricDefinition[];
  analysisSummary?: string;
  responseSchema?: Record<string, string>;
  lastSyncAt?: string;
  lastError?: string;
  latencyMs?: number;
  requestCount: number;
  failedCount: number;
  dataSourceKind: 'live' | 'sandbox_demo';
  createdAt: string;
  updatedAt: string;
}

export type TimeGranularity = 'hourly' | 'daily' | 'weekly' | 'monthly' | 'custom';

export interface TimeSeriesPoint {
  timestamp: string;
  label: string;
  revenue?: number;
  transactions?: number;
  users?: number;
  activeUsers?: number;
  orders?: number;
  requests?: number;
  latencyMs?: number;
  engagement?: number;
}

export type DataMode = 'live' | 'cached' | 'demo' | 'disconnected';

export interface MetricValue {
  key: string;
  label: string;
  value: number;
  previousValue?: number;
  changePct?: number;
  format: MetricFormat;
  category: MetricCategory;
  aggregationKey?: string;
  lastUpdatedAt: string;
  dataMode: DataMode;
}

export interface PlatformHealth {
  availabilityPct: number | null;
  latencyMs: number | null;
  requestsPerMin: number | null;
  errorRatePct: number | null;
  failedRequests24h: number | null;
  status: 'nominal' | 'degraded' | 'offline' | 'unlinked';
  lastSyncAt?: string;
}

export interface PlatformTelemetry {
  platformId: string;
  integrationId?: string;
  dataMode: DataMode;
  lastUpdatedAt?: string;
  metrics: Record<string, MetricValue>;
  series: Record<'hourly' | 'daily' | 'weekly' | 'monthly', TimeSeriesPoint[]>;
  health: PlatformHealth;
}

export type EventCategory =
  | 'transaction'
  | 'registration'
  | 'order'
  | 'payment'
  | 'failed_op'
  | 'api'
  | 'integration'
  | 'warning'
  | 'sync';

export type EventSeverity = 'info' | 'success' | 'warning' | 'error';

export interface ActivityEvent {
  id: string;
  platformId: string;
  platformName: string;
  platformColor: string;
  category: EventCategory;
  severity: EventSeverity;
  description: string;
  timestamp: string;
  dataMode: 'live' | 'demo' | 'system';
  code?: string;
}

export type WidgetType =
  | 'global_overview'
  | 'live_analytics'
  | 'system_monitor'
  | 'activity_stream'
  | 'network_topology'
  | 'quick_launch'
  | 'custom_metrics'
  | 'alerts_feed';

export interface WidgetLayoutItem {
  id: string;
  type: WidgetType;
  title: string;
  visible: boolean;
  colSpan: 4 | 6 | 8 | 12;
  heightMode: 'compact' | 'standard' | 'tall';
  order: number;
  config?: {
    platformFilter?: string;
    chartMetric?: string;
    granularity?: TimeGranularity;
  };
}

export interface WorkspacePreset {
  id: string;
  name: string;
  code: string;
  description: string;
  isDefault?: boolean;
  widgets: WidgetLayoutItem[];
  createdAt: string;
  updatedAt: string;
}

export type ResourceCategory =
  | 'GITHUB'
  | 'REPLIT'
  | 'HOSTING'
  | 'DATABASE'
  | 'API_DOCS'
  | 'CLOUD_INFRA'
  | 'DESIGN'
  | 'AI_TOOLS'
  | 'BOOKMARKS';

export interface ResourceItem {
  id: string;
  title: string;
  url: string;
  category: ResourceCategory;
  description: string;
  tags: string[];
  isFavorite: boolean;
  lastOpenedAt?: string;
  createdAt: string;
}

export type AlertOperator = 'lt' | 'gt' | 'eq' | 'offline';
export type AlertSeverity = 'info' | 'warning' | 'critical';

export interface AlertRule {
  id: string;
  name: string;
  platformId: string;
  metricKey: string;
  operator: AlertOperator;
  threshold: number;
  severity: AlertSeverity;
  enabled: boolean;
  notifyInApp: boolean;
  notifySound: boolean;
  lastTriggeredAt?: string;
  createdAt: string;
}

export interface AlertTrigger {
  id: string;
  ruleId: string;
  ruleName: string;
  platformId: string;
  platformName: string;
  severity: AlertSeverity;
  message: string;
  triggeredAt: string;
  acknowledged: boolean;
}

export interface SystemSettings {
  operatorHandle: string;
  stationName: string;
  demoDataEnabled: boolean;
  activeWorkspaceId: string;
  streamPaused: boolean;
  defaultRefreshSec: number;
}

export interface AppBootstrap {
  platforms: Platform[];
  integrations: Integration[];
  telemetry: Record<string, PlatformTelemetry>;
  events: ActivityEvent[];
  workspaces: WorkspacePreset[];
  resources: ResourceItem[];
  alertRules: AlertRule[];
  alertTriggers: AlertTrigger[];
  settings: SystemSettings;
  serverTime: string;
}
