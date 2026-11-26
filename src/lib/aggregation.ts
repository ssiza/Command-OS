import type {
  DataMode,
  Integration,
  MetricFormat,
  Platform,
  PlatformTelemetry,
} from '../../shared/types';

export interface AggregatedKPI {
  id: string;
  label: string;
  value: number | null;
  previousValue?: number;
  changePct?: number;
  format: MetricFormat;
  dataMode: DataMode;
  lastUpdatedAt?: string;
  contributingCount: number;
  contributingNames: string[];
  accentColor: string;
}

export function computeGlobalKPIs(
  platforms: Platform[],
  integrations: Integration[],
  telemetry: Record<string, PlatformTelemetry>
): AggregatedKPI[] {
  const sumMetric = (
    aggKey: string,
    label: string,
    format: MetricFormat,
    accentColor: string,
    id: string
  ): AggregatedKPI => {
    let total = 0;
    let prevTotal = 0;
    let hasPrev = false;
    let contributing = 0;
    const names: string[] = [];
    let latestIso = '';
    const modes = new Set<DataMode>();

    for (const p of platforms) {
      const tel = telemetry[p.id];
      if (!tel || tel.dataMode === 'disconnected') continue;

      for (const m of Object.values(tel.metrics)) {
        if ((m.aggregationKey || m.key) === aggKey) {
          total += m.value;
          contributing += 1;
          names.push(p.name);
          modes.add(m.dataMode);
          if (m.previousValue !== undefined) {
            prevTotal += m.previousValue;
            hasPrev = true;
          }
          if (!latestIso || m.lastUpdatedAt > latestIso) {
            latestIso = m.lastUpdatedAt;
          }
        }
      }
    }

    const dataMode: DataMode =
      contributing === 0
        ? 'disconnected'
        : modes.has('live') && !modes.has('demo')
          ? 'live'
          : modes.has('cached') && !modes.has('live') && !modes.has('demo')
            ? 'cached'
            : 'demo';

    const changePct =
      hasPrev && prevTotal > 0
        ? Number((((total - prevTotal) / prevTotal) * 100).toFixed(1))
        : undefined;

    return {
      id,
      label,
      value: contributing > 0 ? total : null,
      previousValue: hasPrev ? prevTotal : undefined,
      changePct,
      format,
      dataMode,
      lastUpdatedAt: latestIso || undefined,
      contributingCount: contributing,
      contributingNames: names,
      accentColor,
    };
  };

  // Connected platforms & Integration health calculated from actual platform/telemetry registry
  const totalPlatforms = platforms.length;
  const activeTelemetryPlatforms = platforms.filter(
    (p) => telemetry[p.id] && telemetry[p.id].dataMode !== 'disconnected'
  );
  const liveConnectedCount = integrations.filter((i) => i.status === 'connected').length;

  const availValues = activeTelemetryPlatforms
    .map((p) => telemetry[p.id]?.health.availabilityPct)
    .filter((v): v is number => v !== null && v !== undefined);
  const avgHealth =
    availValues.length > 0
      ? Number((availValues.reduce((a, b) => a + b, 0) / availValues.length).toFixed(2))
      : null;

  const healthModes = new Set(activeTelemetryPlatforms.map((p) => telemetry[p.id].dataMode));
  const healthMode: DataMode =
    availValues.length === 0
      ? 'disconnected'
      : healthModes.has('live') && !healthModes.has('demo')
        ? 'live'
        : 'demo';

  return [
    sumMetric('revenue', 'COMBINED REVENUE', 'currency', '#B5F36B', 'kpi-rev'),
    sumMetric('transactions', 'TOTAL TRANSACTIONS', 'number', '#55C7FF', 'kpi-tx'),
    sumMetric('total_users', 'REGISTERED USERS', 'number', '#A78BFA', 'kpi-users'),
    sumMetric('active_users', 'ACTIVE USERS (24H)', 'number', '#55C7FF', 'kpi-active'),
    sumMetric('orders', 'TOTAL ORDERS', 'number', '#B5F36B', 'kpi-orders'),
    sumMetric('pending_ops', 'PENDING OPERATIONS', 'number', '#F59E0B', 'kpi-pending'),
    {
      id: 'kpi-platforms',
      label: 'CONNECTED PLATFORMS',
      value: liveConnectedCount > 0 ? liveConnectedCount : activeTelemetryPlatforms.length,
      previousValue: totalPlatforms,
      changePct: totalPlatforms > 0 ? Number((((activeTelemetryPlatforms.length / totalPlatforms) * 100)).toFixed(0)) : 0,
      format: 'number',
      dataMode: liveConnectedCount > 0 ? 'live' : activeTelemetryPlatforms.length > 0 ? 'demo' : 'disconnected',
      lastUpdatedAt: new Date().toISOString(),
      contributingCount: totalPlatforms,
      contributingNames: [`${liveConnectedCount} LIVE / ${totalPlatforms} REGISTERED`],
      accentColor: '#55C7FF',
    },
    {
      id: 'kpi-health',
      label: 'INTEGRATION HEALTH',
      value: avgHealth,
      previousValue: 99.9,
      changePct: avgHealth !== null ? Number((avgHealth - 99.9).toFixed(2)) : undefined,
      format: 'percent',
      dataMode: healthMode,
      lastUpdatedAt: new Date().toISOString(),
      contributingCount: availValues.length,
      contributingNames: activeTelemetryPlatforms.map((p) => p.name),
      accentColor: '#B5F36B',
    },
  ];
}
