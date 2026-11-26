import crypto from 'node:crypto';
import { getSecret } from './crypto.js';
const DEMO_BASELINES = {
    kash: {
        revenue: 148920,
        transactions: 4821,
        totalUsers: 28410,
        activeUsers: 6420,
        orders: 0,
        pendingOps: 37,
        latencyMs: 38,
        rpm: 412,
        availabilityPct: 99.98,
        errorRatePct: 0.04,
        failedRequests24h: 3,
    },
    bacha: {
        revenue: 94380,
        transactions: 2190,
        totalUsers: 19340,
        activeUsers: 4180,
        orders: 2145,
        pendingOps: 84,
        latencyMs: 64,
        rpm: 286,
        availabilityPct: 99.94,
        errorRatePct: 0.11,
        failedRequests24h: 9,
    },
    tibiznis: {
        revenue: 42650,
        transactions: 894,
        totalUsers: 5820,
        activeUsers: 2310,
        orders: 1240,
        pendingOps: 14,
        latencyMs: 52,
        rpm: 158,
        availabilityPct: 99.96,
        errorRatePct: 0.08,
        failedRequests24h: 4,
    },
    'core-api': {
        revenue: 0,
        transactions: 0,
        totalUsers: 0,
        activeUsers: 0,
        orders: 0,
        pendingOps: 0,
        latencyMs: 19,
        rpm: 1240,
        availabilityPct: 99.99,
        errorRatePct: 0.02,
        failedRequests24h: 6,
    },
    'postgres-fabric': {
        revenue: 0,
        transactions: 0,
        totalUsers: 0,
        activeUsers: 0,
        orders: 0,
        pendingOps: 0,
        latencyMs: 11,
        rpm: 3180,
        availabilityPct: 99.99,
        errorRatePct: 0.01,
        failedRequests24h: 1,
    },
    'settlement-rail': {
        revenue: 0,
        transactions: 0,
        totalUsers: 0,
        activeUsers: 0,
        orders: 0,
        pendingOps: 0,
        latencyMs: 112,
        rpm: 194,
        availabilityPct: 99.91,
        errorRatePct: 0.14,
        failedRequests24h: 5,
    },
};
function seededNoise(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
}
function buildDemoSeries(slug, baseline, tick) {
    const slugHash = slug.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    const makePoints = (count, granularity) => {
        const now = new Date();
        const points = [];
        const scale = granularity === 'hourly' ? 1 / 24 : granularity === 'daily' ? 1 : granularity === 'weekly' ? 7 : 30;
        for (let i = count - 1; i >= 0; i--) {
            const n = seededNoise(slugHash + i * 7 + (i === 0 ? tick : 0));
            const wave = 0.82 + n * 0.36;
            const dt = new Date(now);
            let label = '';
            if (granularity === 'hourly') {
                dt.setHours(dt.getHours() - i);
                label = `${String(dt.getHours()).padStart(2, '0')}:00`;
            }
            else if (granularity === 'daily') {
                dt.setDate(dt.getDate() - i);
                label = dt.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
            }
            else if (granularity === 'weekly') {
                dt.setDate(dt.getDate() - i * 7);
                label = `W${Math.max(1, Math.ceil((dt.getDate() + 6) / 7))}-${dt.toLocaleDateString('en-US', { month: 'short' })}`;
            }
            else {
                dt.setMonth(dt.getMonth() - i);
                label = dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
            }
            const rev = Math.round(baseline.revenue * scale * 0.14 * wave);
            const tx = Math.round(baseline.transactions * scale * 0.14 * wave);
            const usr = Math.round(baseline.totalUsers * (0.85 + ((count - i) / count) * 0.15) * (0.98 + n * 0.03));
            const act = Math.round(baseline.activeUsers * (0.85 + n * 0.3));
            const ord = Math.round(baseline.orders * scale * 0.14 * wave);
            const req = Math.round(baseline.rpm * 60 * (granularity === 'hourly' ? 1 : 24 * scale) * (0.85 + n * 0.3));
            const lat = Math.max(8, Math.round(baseline.latencyMs * (0.8 + n * 0.45)));
            const eng = Math.round(62 + n * 34);
            points.push({
                timestamp: dt.toISOString(),
                label,
                revenue: baseline.revenue > 0 ? rev : undefined,
                transactions: baseline.transactions > 0 ? tx : undefined,
                users: baseline.totalUsers > 0 ? usr : undefined,
                activeUsers: baseline.activeUsers > 0 ? act : undefined,
                orders: baseline.orders > 0 ? ord : undefined,
                requests: req,
                latencyMs: lat,
                engagement: eng,
            });
        }
        return points;
    };
    return {
        hourly: makePoints(24, 'hourly'),
        daily: makePoints(14, 'daily'),
        weekly: makePoints(12, 'weekly'),
        monthly: makePoints(12, 'monthly'),
    };
}
export function buildDemoTelemetry(platform, integration, tick) {
    const baseline = DEMO_BASELINES[platform.slug];
    const now = new Date().toISOString();
    // Platforms with no demo baseline (like FUTURE PROJECTS or user-added disconnected platforms) stay disconnected!
    if (!baseline) {
        return {
            platformId: platform.id,
            integrationId: integration?.id,
            dataMode: 'disconnected',
            metrics: {},
            series: { hourly: [], daily: [], weekly: [], monthly: [] },
            health: {
                availabilityPct: null,
                latencyMs: null,
                requestsPerMin: null,
                errorRatePct: null,
                failedRequests24h: null,
                status: 'unlinked',
            },
        };
    }
    const jitter = (base, pct = 0.015, step = 1) => {
        const n = seededNoise(tick * step + platform.slug.length * 13);
        return Math.round(base * (1 + (n - 0.5) * 2 * pct));
    };
    const metrics = {};
    const approvedList = integration?.approvedMetrics || [];
    const metricSourceMap = {
        revenue: { val: jitter(baseline.revenue, 0.012, 3), prev: Math.round(baseline.revenue * 0.91) },
        transactions: { val: jitter(baseline.transactions, 0.02, 5), prev: Math.round(baseline.transactions * 0.93) },
        total_users: { val: jitter(baseline.totalUsers, 0.005, 7), prev: Math.round(baseline.totalUsers * 0.95) },
        active_users: { val: jitter(baseline.activeUsers, 0.03, 11), prev: Math.round(baseline.activeUsers * 0.92) },
        orders: { val: jitter(baseline.orders, 0.025, 13), prev: Math.round(baseline.orders * 0.9) },
        pending_ops: { val: Math.max(0, jitter(baseline.pendingOps, 0.12, 17)), prev: Math.max(1, baseline.pendingOps + 6) },
    };
    for (const def of approvedList) {
        if (!def.approved)
            continue;
        const aggKey = def.aggregationKey || def.key;
        const src = metricSourceMap[aggKey];
        if (!src || (src.val === 0 && aggKey === 'orders' && baseline.orders === 0))
            continue;
        const changePct = src.prev > 0 ? Number((((src.val - src.prev) / src.prev) * 100).toFixed(1)) : 0;
        metrics[def.key] = {
            key: def.key,
            label: def.label,
            value: src.val,
            previousValue: src.prev,
            changePct,
            format: def.format,
            category: def.category,
            aggregationKey: def.aggregationKey,
            lastUpdatedAt: now,
            dataMode: 'demo',
        };
    }
    const health = {
        availabilityPct: baseline.availabilityPct,
        latencyMs: Math.max(8, jitter(baseline.latencyMs, 0.15, 19)),
        requestsPerMin: Math.max(10, jitter(baseline.rpm, 0.08, 23)),
        errorRatePct: baseline.errorRatePct,
        failedRequests24h: baseline.failedRequests24h,
        status: baseline.availabilityPct >= 99.9 ? 'nominal' : 'degraded',
        lastSyncAt: now,
    };
    return {
        platformId: platform.id,
        integrationId: integration?.id,
        dataMode: 'demo',
        lastUpdatedAt: now,
        metrics,
        series: buildDemoSeries(platform.slug, baseline, tick),
        health,
    };
}
export function buildDisconnectedTelemetry(platform, integration) {
    return {
        platformId: platform.id,
        integrationId: integration?.id,
        dataMode: 'disconnected',
        metrics: {},
        series: { hourly: [], daily: [], weekly: [], monthly: [] },
        health: {
            availabilityPct: null,
            latencyMs: null,
            requestsPerMin: null,
            errorRatePct: null,
            failedRequests24h: null,
            status: integration?.status === 'error' ? 'offline' : 'unlinked',
            lastSyncAt: integration?.lastSyncAt,
        },
    };
}
export async function fetchLiveIntegrationTelemetry(platform, integration) {
    const start = Date.now();
    if (!integration.endpointUrl) {
        return { ok: false, latencyMs: 0, error: 'Missing integration endpoint URL' };
    }
    let parsedUrl;
    try {
        parsedUrl = new URL(integration.endpointUrl);
        if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
            return { ok: false, latencyMs: 0, error: 'Endpoint URL must use http:// or https://' };
        }
    }
    catch {
        return { ok: false, latencyMs: 0, error: 'Invalid endpoint URL syntax' };
    }
    const headers = {
        Accept: 'application/json',
        'User-Agent': 'COMMAND-OS-Telemetry-Client/1.0',
    };
    const secret = getSecret(integration.id);
    if (integration.authType === 'bearer' && secret) {
        headers['Authorization'] = `Bearer ${secret}`;
    }
    else if (integration.authType === 'api_key_header' && secret) {
        headers[integration.authHeaderName || 'X-API-Key'] = secret;
    }
    else if (integration.authType === 'hmac_signature' && secret) {
        const ts = Date.now().toString();
        const sig = crypto.createHmac('sha256', secret).update(`${ts}:${parsedUrl.pathname}`).digest('hex');
        headers['X-Command-OS-Timestamp'] = ts;
        headers['X-Command-OS-Signature'] = sig;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
        const res = await fetch(parsedUrl.toString(), {
            method: 'GET',
            headers,
            signal: controller.signal,
        });
        const latencyMs = Date.now() - start;
        if (!res.ok) {
            return {
                ok: false,
                latencyMs,
                error: `Endpoint returned HTTP ${res.status} ${res.statusText}`,
            };
        }
        const payload = (await res.json());
        const now = new Date().toISOString();
        // STRICT ALLOWLIST ENFORCEMENT: Only map metrics explicitly approved by developer
        const rawMetrics = (payload.metrics && typeof payload.metrics === 'object' ? payload.metrics : {});
        const metrics = {};
        const mode = integration.dataSourceKind === 'sandbox_demo' ? 'demo' : 'live';
        for (const def of integration.approvedMetrics) {
            if (!def.approved)
                continue;
            const incoming = rawMetrics[def.key];
            if (incoming === undefined || incoming === null)
                continue;
            const numericVal = typeof incoming === 'number' ? incoming : Number(incoming.value);
            if (Number.isNaN(numericVal))
                continue;
            const prevVal = typeof incoming === 'object' && incoming.previousValue !== undefined
                ? Number(incoming.previousValue)
                : undefined;
            const changePct = typeof incoming === 'object' && incoming.changePct !== undefined
                ? Number(incoming.changePct)
                : prevVal && prevVal > 0
                    ? Number((((numericVal - prevVal) / prevVal) * 100).toFixed(1))
                    : undefined;
            metrics[def.key] = {
                key: def.key,
                label: def.label,
                value: numericVal,
                previousValue: prevVal,
                changePct,
                format: def.format,
                category: def.category,
                aggregationKey: def.aggregationKey,
                lastUpdatedAt: payload.generatedAt || now,
                dataMode: mode,
            };
        }
        const h = payload.health || {};
        const health = {
            availabilityPct: typeof h.availabilityPct === 'number' ? h.availabilityPct : 100,
            latencyMs: typeof h.latencyMs === 'number' ? h.latencyMs : latencyMs,
            requestsPerMin: typeof h.requestsPerMin === 'number' ? h.requestsPerMin : null,
            errorRatePct: typeof h.errorRatePct === 'number' ? h.errorRatePct : 0,
            failedRequests24h: typeof h.failedRequests24h === 'number' ? h.failedRequests24h : 0,
            status: h.status === 'degraded' || h.status === 'offline' ? h.status : 'nominal',
            lastSyncAt: now,
        };
        const s = payload.series || {};
        const telemetry = {
            platformId: platform.id,
            integrationId: integration.id,
            dataMode: mode,
            lastUpdatedAt: now,
            metrics,
            series: {
                hourly: Array.isArray(s.hourly) ? s.hourly : [],
                daily: Array.isArray(s.daily) ? s.daily : [],
                weekly: Array.isArray(s.weekly) ? s.weekly : [],
                monthly: Array.isArray(s.monthly) ? s.monthly : [],
            },
            health,
        };
        const incomingEvents = Array.isArray(payload.recentEvents)
            ? payload.recentEvents.slice(0, 5).map((ev, idx) => ({
                id: `evt-live-${platform.slug}-${Date.now()}-${idx}`,
                platformId: platform.id,
                platformName: platform.name,
                platformColor: platform.accentColor,
                category: ev.category || 'sync',
                severity: ev.severity || 'info',
                description: String(ev.description || 'Telemetry sync received').slice(0, 180),
                timestamp: ev.timestamp || now,
                dataMode: integration.dataSourceKind === 'sandbox_demo' ? 'demo' : 'live',
                code: 'LIVE_SYNC',
            }))
            : [];
        return { ok: true, telemetry, events: incomingEvents, latencyMs };
    }
    catch (err) {
        return {
            ok: false,
            latencyMs: Date.now() - start,
            error: err?.name === 'AbortError' ? 'Request timed out (7000ms)' : err?.message || 'Network error',
        };
    }
    finally {
        clearTimeout(timeout);
    }
}
export function evaluateAlertRules(rules, platforms, telemetryMap) {
    const triggers = [];
    const platformById = new Map(platforms.map((p) => [p.id, p]));
    for (const rule of rules) {
        if (!rule.enabled)
            continue;
        const plat = platformById.get(rule.platformId);
        const tel = telemetryMap[rule.platformId];
        if (!plat || !tel || tel.dataMode === 'disconnected')
            continue;
        let currentValue = null;
        if (rule.metricKey === 'availabilityPct')
            currentValue = tel.health.availabilityPct;
        else if (rule.metricKey === 'latencyMs')
            currentValue = tel.health.latencyMs;
        else if (rule.metricKey === 'errorRatePct')
            currentValue = tel.health.errorRatePct;
        else if (tel.metrics[rule.metricKey])
            currentValue = tel.metrics[rule.metricKey].value;
        if (currentValue === null)
            continue;
        let breached = false;
        if (rule.operator === 'lt')
            breached = currentValue < rule.threshold;
        if (rule.operator === 'gt')
            breached = currentValue > rule.threshold;
        if (rule.operator === 'eq')
            breached = currentValue === rule.threshold;
        if (rule.operator === 'offline')
            breached = tel.health.status === 'offline';
        if (breached) {
            triggers.push({
                id: `trig-${rule.id}-${Date.now()}`,
                ruleId: rule.id,
                ruleName: rule.name,
                platformId: plat.id,
                platformName: plat.name,
                severity: rule.severity,
                message: `${plat.name} metric "${rule.metricKey}" is ${currentValue} (threshold ${rule.operator} ${rule.threshold})`,
                triggeredAt: new Date().toISOString(),
                acknowledged: false,
            });
        }
    }
    return triggers;
}
