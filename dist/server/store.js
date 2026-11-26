import fs from 'node:fs';
import path from 'node:path';
import { deleteSecret, hasStoredSecret, saveSecret } from './crypto.js';
import { createDefaultWorkspaces, createSeedData } from './seed.js';
import { buildDemoTelemetry, buildDisconnectedTelemetry, evaluateAlertRules, fetchLiveIntegrationTelemetry, } from './telemetry.js';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const DEMO_EVENT_TEMPLATES = [
    { slug: 'kash', category: 'transaction', severity: 'success', code: 'TX_CLEARED', desc: 'Instant P2P transfer settled ($1,240.00)' },
    { slug: 'kash', category: 'payment', severity: 'info', code: 'PAYOUT_OK', desc: 'Merchant withdrawal batch processed (18 tx)' },
    { slug: 'bacha', category: 'order', severity: 'success', code: 'ORD_PAID', desc: 'Marketplace order #BC-90488 paid via KASH Rail' },
    { slug: 'bacha', category: 'registration', severity: 'info', code: 'USR_SIGNUP', desc: 'New buyer account verified (region: NA-EAST)' },
    { slug: 'tibiznis', category: 'payment', severity: 'success', code: 'INV_PAID', desc: 'Recurring SaaS invoice #TB-4410 collected ($149.00)' },
    { slug: 'core-api', category: 'api', severity: 'info', code: 'API_BURST', desc: 'Gateway burst handled: 1,420 req/min at 18ms p95' },
    { slug: 'bacha', category: 'warning', severity: 'warning', code: 'INV_LOW', desc: 'Vendor webhook retry #2 succeeded after 410ms' },
    { slug: 'kash', category: 'failed_op', severity: 'error', code: 'TX_DECLINE', desc: 'Card verification declined (anti-fraud rule #07)' },
];
class CommandOSStore {
    data;
    telemetryCache = {};
    alertTriggers = [];
    sseClients = new Set();
    tickCount = 1;
    constructor() {
        this.data = this.load();
        this.syncSecretMetadata();
        this.refreshAllTelemetry();
        this.startBackgroundLoop();
    }
    load() {
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        if (!fs.existsSync(STORE_FILE)) {
            const seed = createSeedData();
            this.writeRaw(seed);
            return seed;
        }
        try {
            const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
            return parsed;
        }
        catch {
            const seed = createSeedData();
            this.writeRaw(seed);
            return seed;
        }
    }
    writeRaw(data) {
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        const tmp = `${STORE_FILE}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
        fs.renameSync(tmp, STORE_FILE);
    }
    persist() {
        this.writeRaw(this.data);
    }
    syncSecretMetadata() {
        for (const int of this.data.integrations) {
            const secretState = hasStoredSecret(int.id);
            int.hasSecret = secretState.hasSecret;
            int.secretHint = secretState.hint;
        }
    }
    addSseClient(res) {
        this.sseClients.add(res);
    }
    removeSseClient(res) {
        this.sseClients.delete(res);
    }
    broadcast(type, payload) {
        const packet = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
        for (const client of this.sseClients) {
            try {
                client.write(packet);
            }
            catch {
                this.sseClients.delete(client);
            }
        }
    }
    refreshAllTelemetry() {
        for (const plat of this.data.platforms) {
            const integration = this.data.integrations.find((i) => i.platformId === plat.id);
            if (integration && integration.status === 'connected' && this.telemetryCache[plat.id]?.dataMode === 'live') {
                continue; // Live data updated via integration polling
            }
            if (this.data.settings.demoDataEnabled && (!integration || integration.status !== 'revoked')) {
                this.telemetryCache[plat.id] = buildDemoTelemetry(plat, integration, this.tickCount);
            }
            else {
                this.telemetryCache[plat.id] = buildDisconnectedTelemetry(plat, integration);
            }
        }
    }
    startBackgroundLoop() {
        setInterval(async () => {
            this.tickCount += 1;
            // Refresh demo telemetry for non-live platforms if demo mode enabled
            for (const plat of this.data.platforms) {
                const integration = this.data.integrations.find((i) => i.platformId === plat.id);
                if (integration && integration.status === 'connected' && integration.endpointUrl) {
                    const lastSync = integration.lastSyncAt ? new Date(integration.lastSyncAt).getTime() : 0;
                    if (Date.now() - lastSync >= integration.refreshIntervalSec * 1000) {
                        await this.syncIntegration(plat.id);
                    }
                }
                else if (this.data.settings.demoDataEnabled && (!integration || integration.status !== 'revoked')) {
                    this.telemetryCache[plat.id] = buildDemoTelemetry(plat, integration, this.tickCount);
                }
                else {
                    this.telemetryCache[plat.id] = buildDisconnectedTelemetry(plat, integration);
                }
            }
            // Emit a realistic demo event periodically when stream is active & demo enabled
            if (!this.data.settings.streamPaused && this.data.settings.demoDataEnabled && this.tickCount % 2 === 0) {
                const tpl = DEMO_EVENT_TEMPLATES[this.tickCount % DEMO_EVENT_TEMPLATES.length];
                const plat = this.data.platforms.find((p) => p.slug === tpl.slug);
                if (plat) {
                    const ev = {
                        id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                        platformId: plat.id,
                        platformName: plat.name,
                        platformColor: plat.accentColor,
                        category: tpl.category,
                        severity: tpl.severity,
                        description: tpl.desc,
                        timestamp: new Date().toISOString(),
                        dataMode: 'demo',
                        code: tpl.code,
                    };
                    this.pushEvent(ev);
                }
            }
            // Evaluate alerts
            const newTriggers = evaluateAlertRules(this.data.alertRules, this.data.platforms, this.telemetryCache);
            if (newTriggers.length > 0) {
                for (const trig of newTriggers) {
                    const existsRecent = this.alertTriggers.some((t) => t.ruleId === trig.ruleId && Date.now() - new Date(t.triggeredAt).getTime() < 60000);
                    if (!existsRecent) {
                        this.alertTriggers = [trig, ...this.alertTriggers].slice(0, 40);
                        this.broadcast('alert', trig);
                    }
                }
            }
            this.broadcast('telemetry', {
                telemetry: this.telemetryCache,
                serverTime: new Date().toISOString(),
            });
        }, 4000);
    }
    pushEvent(ev) {
        this.data.events = [ev, ...this.data.events].slice(0, 200);
        this.persist();
        this.broadcast('activity', ev);
    }
    getBootstrap() {
        return {
            platforms: [...this.data.platforms].sort((a, b) => a.sortOrder - b.sortOrder),
            integrations: this.data.integrations,
            telemetry: this.telemetryCache,
            events: this.data.events,
            workspaces: this.data.workspaces,
            resources: this.data.resources,
            alertRules: this.data.alertRules,
            alertTriggers: this.alertTriggers,
            settings: this.data.settings,
            serverTime: new Date().toISOString(),
        };
    }
    // ---- PLATFORMS ----
    getPlatform(id) {
        return this.data.platforms.find((p) => p.id === id);
    }
    createPlatform(input) {
        const ts = new Date().toISOString();
        const name = (input.name || 'NEW PLATFORM').trim();
        const slug = (input.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).replace(/^-|-$/g, '');
        const platform = {
            id: `plat-${Date.now()}`,
            slug,
            name,
            description: input.description || '',
            icon: input.icon || 'Terminal',
            category: input.category || 'SAAS',
            nodeKind: input.nodeKind || 'business',
            mainUrl: input.mainUrl || '',
            adminDashboardUrl: input.adminDashboardUrl || input.mainUrl || '',
            statusPageUrl: input.statusPageUrl || '',
            accentColor: input.accentColor || '#55C7FF',
            tags: Array.isArray(input.tags) ? input.tags : [],
            notes: input.notes || '',
            isFavorite: Boolean(input.isFavorite),
            isPinned: Boolean(input.isPinned),
            sortOrder: this.data.platforms.length,
            connections: Array.isArray(input.connections) ? input.connections : ['plat-core-api'],
            createdAt: ts,
            updatedAt: ts,
        };
        this.data.platforms.push(platform);
        this.telemetryCache[platform.id] = buildDisconnectedTelemetry(platform);
        this.persist();
        this.pushEvent({
            id: `evt-${Date.now()}`,
            platformId: platform.id,
            platformName: platform.name,
            platformColor: platform.accentColor,
            category: 'integration',
            severity: 'info',
            description: `Registered platform ${platform.name} (${platform.category})`,
            timestamp: ts,
            dataMode: 'system',
            code: 'PLAT_ADD',
        });
        return platform;
    }
    updatePlatform(id, patch) {
        const idx = this.data.platforms.findIndex((p) => p.id === id);
        if (idx === -1)
            return null;
        this.data.platforms[idx] = {
            ...this.data.platforms[idx],
            ...patch,
            id,
            updatedAt: new Date().toISOString(),
        };
        this.persist();
        return this.data.platforms[idx];
    }
    deletePlatform(id) {
        const before = this.data.platforms.length;
        this.data.platforms = this.data.platforms.filter((p) => p.id !== id);
        if (this.data.platforms.length === before)
            return false;
        const ints = this.data.integrations.filter((i) => i.platformId === id);
        for (const int of ints)
            deleteSecret(int.id);
        this.data.integrations = this.data.integrations.filter((i) => i.platformId !== id);
        delete this.telemetryCache[id];
        this.persist();
        return true;
    }
    markPlatformOpened(id) {
        const plat = this.updatePlatform(id, { lastOpenedAt: new Date().toISOString() });
        if (plat) {
            this.pushEvent({
                id: `evt-${Date.now()}`,
                platformId: plat.id,
                platformName: plat.name,
                platformColor: plat.accentColor,
                category: 'api',
                severity: 'info',
                description: `Launched ${plat.name} admin dashboard`,
                timestamp: new Date().toISOString(),
                dataMode: 'system',
                code: 'LAUNCH',
            });
        }
        return plat;
    }
    reorderPlatforms(orderedIds) {
        const orderMap = new Map(orderedIds.map((id, i) => [id, i]));
        this.data.platforms = this.data.platforms.map((p) => ({
            ...p,
            sortOrder: orderMap.has(p.id) ? orderMap.get(p.id) : p.sortOrder + 100,
        }));
        this.data.platforms.sort((a, b) => a.sortOrder - b.sortOrder);
        this.persist();
        return this.data.platforms;
    }
    // ---- INTEGRATIONS ----
    ensureIntegration(platformId) {
        let existing = this.data.integrations.find((i) => i.platformId === platformId);
        if (existing)
            return existing;
        const ts = new Date().toISOString();
        existing = {
            id: `int-${Date.now()}`,
            platformId,
            status: 'disconnected',
            authType: 'bearer',
            authHeaderName: 'Authorization',
            hasSecret: false,
            endpointUrl: '',
            refreshIntervalSec: 30,
            approvedMetrics: [],
            proposedMetrics: [],
            requestCount: 0,
            failedCount: 0,
            dataSourceKind: 'live',
            createdAt: ts,
            updatedAt: ts,
        };
        this.data.integrations.push(existing);
        this.persist();
        return existing;
    }
    saveAnalysisProposal(platformId, payload) {
        const int = this.ensureIntegration(platformId);
        int.status = 'pending_approval';
        int.analysisSummary = payload.architectureSummary || int.analysisSummary;
        if (payload.proposedEndpointPath && !int.endpointUrl) {
            int.endpointUrl = payload.proposedEndpointPath;
        }
        int.proposedMetrics = payload.proposedMetrics;
        int.updatedAt = new Date().toISOString();
        this.persist();
        const plat = this.getPlatform(platformId);
        if (plat) {
            this.pushEvent({
                id: `evt-${Date.now()}`,
                platformId,
                platformName: plat.name,
                platformColor: plat.accentColor,
                category: 'integration',
                severity: 'info',
                description: `AI analysis imported: ${payload.proposedMetrics.length} candidate metrics pending approval`,
                timestamp: int.updatedAt,
                dataMode: 'system',
                code: 'INT_PROPOSAL',
            });
        }
        return int;
    }
    approveMetrics(platformId, approvedMetrics) {
        const int = this.ensureIntegration(platformId);
        int.approvedMetrics = approvedMetrics.map((m) => ({ ...m, approved: true }));
        int.updatedAt = new Date().toISOString();
        if (int.status === 'disconnected' || int.status === 'analyzing') {
            int.status = 'pending_approval';
        }
        this.persist();
        this.refreshAllTelemetry();
        return int;
    }
    async connectIntegration(platformId, config) {
        const plat = this.getPlatform(platformId);
        if (!plat) {
            throw new Error('Platform not found');
        }
        const int = this.ensureIntegration(platformId);
        int.endpointUrl = config.endpointUrl.trim();
        int.authType = config.authType;
        int.authHeaderName = config.authHeaderName || 'Authorization';
        int.refreshIntervalSec = Math.max(5, config.refreshIntervalSec || 15);
        int.dataSourceKind = config.dataSourceKind || 'live';
        if (config.secret && config.secret.trim()) {
            const hint = saveSecret(int.id, config.secret.trim());
            int.hasSecret = true;
            int.secretHint = hint;
        }
        const probe = await fetchLiveIntegrationTelemetry(plat, int);
        int.requestCount += 1;
        int.latencyMs = probe.latencyMs;
        int.updatedAt = new Date().toISOString();
        if (probe.ok && probe.telemetry) {
            int.status = 'connected';
            int.lastSyncAt = new Date().toISOString();
            int.lastError = undefined;
            this.telemetryCache[plat.id] = probe.telemetry;
            this.persist();
            this.pushEvent({
                id: `evt-${Date.now()}`,
                platformId: plat.id,
                platformName: plat.name,
                platformColor: plat.accentColor,
                category: 'sync',
                severity: 'success',
                description: `Integration validated and connected (${probe.latencyMs}ms, ${Object.keys(probe.telemetry.metrics).length} metrics active)`,
                timestamp: int.updatedAt,
                dataMode: int.dataSourceKind === 'sandbox_demo' ? 'demo' : 'live',
                code: 'INT_CONN',
            });
            this.broadcast('telemetry', { telemetry: this.telemetryCache, serverTime: new Date().toISOString() });
            return { ok: true, integration: int, telemetry: probe.telemetry };
        }
        else {
            int.status = 'error';
            int.failedCount += 1;
            int.lastError = probe.error || 'Validation failed';
            this.persist();
            this.pushEvent({
                id: `evt-${Date.now()}`,
                platformId: plat.id,
                platformName: plat.name,
                platformColor: plat.accentColor,
                category: 'failed_op',
                severity: 'error',
                description: `Integration probe failed: ${int.lastError}`,
                timestamp: int.updatedAt,
                dataMode: 'system',
                code: 'INT_ERR',
            });
            return { ok: false, integration: int, error: int.lastError };
        }
    }
    async syncIntegration(platformId) {
        const plat = this.getPlatform(platformId);
        const int = this.data.integrations.find((i) => i.platformId === platformId);
        if (!plat || !int)
            return { ok: false, error: 'Integration not found' };
        if (!int.endpointUrl || int.status === 'revoked') {
            return { ok: false, integration: int, error: 'Integration is not connected to an endpoint' };
        }
        const res = await fetchLiveIntegrationTelemetry(plat, int);
        int.requestCount += 1;
        int.latencyMs = res.latencyMs;
        int.updatedAt = new Date().toISOString();
        if (res.ok && res.telemetry) {
            int.status = 'connected';
            int.lastSyncAt = new Date().toISOString();
            int.lastError = undefined;
            this.telemetryCache[plat.id] = res.telemetry;
            if (res.events) {
                for (const ev of res.events)
                    this.pushEvent(ev);
            }
            this.persist();
            this.broadcast('telemetry', { telemetry: this.telemetryCache, serverTime: new Date().toISOString() });
            return { ok: true, integration: int };
        }
        else {
            int.status = 'error';
            int.failedCount += 1;
            int.lastError = res.error;
            // Preserve last telemetry as cached if we had one!
            if (this.telemetryCache[plat.id] && this.telemetryCache[plat.id].dataMode === 'live') {
                this.telemetryCache[plat.id].dataMode = 'cached';
                this.telemetryCache[plat.id].health.status = 'degraded';
            }
            this.persist();
            return { ok: false, integration: int, error: res.error };
        }
    }
    revokeIntegration(platformId) {
        const int = this.data.integrations.find((i) => i.platformId === platformId);
        if (!int)
            return null;
        deleteSecret(int.id);
        int.hasSecret = false;
        int.secretHint = undefined;
        int.status = 'revoked';
        int.endpointUrl = '';
        int.lastError = undefined;
        int.updatedAt = new Date().toISOString();
        const plat = this.getPlatform(platformId);
        if (plat) {
            this.telemetryCache[plat.id] = buildDisconnectedTelemetry(plat, int);
            this.pushEvent({
                id: `evt-${Date.now()}`,
                platformId: plat.id,
                platformName: plat.name,
                platformColor: plat.accentColor,
                category: 'warning',
                severity: 'warning',
                description: `Integration access revoked and encrypted credentials purged`,
                timestamp: int.updatedAt,
                dataMode: 'system',
                code: 'INT_REVOKED',
            });
        }
        this.persist();
        this.broadcast('telemetry', { telemetry: this.telemetryCache, serverTime: new Date().toISOString() });
        return int;
    }
    // ---- WORKSPACES ----
    createWorkspace(input) {
        const ts = new Date().toISOString();
        const base = createDefaultWorkspaces()[0];
        const ws = {
            id: `ws-${Date.now()}`,
            name: (input.name || 'CUSTOM WORKSPACE').toUpperCase(),
            code: (input.code || `CUS-${this.data.workspaces.length + 1}`).toUpperCase(),
            description: input.description || 'User-configured workspace layout.',
            widgets: input.widgets || base.widgets,
            createdAt: ts,
            updatedAt: ts,
        };
        this.data.workspaces.push(ws);
        this.data.settings.activeWorkspaceId = ws.id;
        this.persist();
        return ws;
    }
    updateWorkspace(id, patch) {
        const idx = this.data.workspaces.findIndex((w) => w.id === id);
        if (idx === -1)
            return null;
        this.data.workspaces[idx] = {
            ...this.data.workspaces[idx],
            ...patch,
            id,
            updatedAt: new Date().toISOString(),
        };
        this.persist();
        return this.data.workspaces[idx];
    }
    activateWorkspace(id) {
        const exists = this.data.workspaces.some((w) => w.id === id);
        if (!exists)
            return null;
        this.data.settings.activeWorkspaceId = id;
        this.persist();
        return this.data.settings;
    }
    resetWorkspace(id) {
        const defaults = createDefaultWorkspaces();
        const def = defaults.find((w) => w.id === id) || defaults[0];
        const idx = this.data.workspaces.findIndex((w) => w.id === id);
        if (idx === -1)
            return null;
        this.data.workspaces[idx] = {
            ...this.data.workspaces[idx],
            widgets: def.widgets,
            updatedAt: new Date().toISOString(),
        };
        this.persist();
        return this.data.workspaces[idx];
    }
    deleteWorkspace(id) {
        if (this.data.workspaces.length <= 1)
            return false;
        const before = this.data.workspaces.length;
        this.data.workspaces = this.data.workspaces.filter((w) => w.id !== id);
        if (this.data.workspaces.length === before)
            return false;
        if (this.data.settings.activeWorkspaceId === id) {
            this.data.settings.activeWorkspaceId = this.data.workspaces[0].id;
        }
        this.persist();
        return true;
    }
    // ---- RESOURCES ----
    createResource(input) {
        const res = {
            id: `res-${Date.now()}`,
            title: input.title || 'Untitled Resource',
            url: input.url || 'https://',
            category: input.category || 'BOOKMARKS',
            description: input.description || '',
            tags: Array.isArray(input.tags) ? input.tags : [],
            isFavorite: Boolean(input.isFavorite),
            createdAt: new Date().toISOString(),
        };
        this.data.resources.unshift(res);
        this.persist();
        return res;
    }
    updateResource(id, patch) {
        const idx = this.data.resources.findIndex((r) => r.id === id);
        if (idx === -1)
            return null;
        this.data.resources[idx] = { ...this.data.resources[idx], ...patch, id };
        this.persist();
        return this.data.resources[idx];
    }
    deleteResource(id) {
        const before = this.data.resources.length;
        this.data.resources = this.data.resources.filter((r) => r.id !== id);
        if (this.data.resources.length === before)
            return false;
        this.persist();
        return true;
    }
    // ---- ALERTS ----
    createAlertRule(input) {
        const platformId = input.platformId || '';
        const metricKey = input.metricKey || '';
        const tel = this.telemetryCache[platformId];
        const standardHealthKeys = ['availabilityPct', 'latencyMs', 'errorRatePct'];
        // Rule: Do not create alerts based on unavailable metrics
        const isAvailable = tel &&
            tel.dataMode !== 'disconnected' &&
            (standardHealthKeys.includes(metricKey) || Boolean(tel.metrics[metricKey]));
        if (!isAvailable) {
            return {
                ok: false,
                error: `Metric "${metricKey}" is not currently available or approved for this platform.`,
            };
        }
        const rule = {
            id: `rule-${Date.now()}`,
            name: input.name || `${metricKey} alert`,
            platformId,
            metricKey,
            operator: input.operator || 'gt',
            threshold: Number(input.threshold ?? 0),
            severity: input.severity || 'warning',
            enabled: input.enabled ?? true,
            notifyInApp: input.notifyInApp ?? true,
            notifySound: input.notifySound ?? false,
            createdAt: new Date().toISOString(),
        };
        this.data.alertRules.unshift(rule);
        this.persist();
        return { ok: true, rule };
    }
    updateAlertRule(id, patch) {
        const idx = this.data.alertRules.findIndex((r) => r.id === id);
        if (idx === -1)
            return null;
        this.data.alertRules[idx] = { ...this.data.alertRules[idx], ...patch, id };
        this.persist();
        return this.data.alertRules[idx];
    }
    deleteAlertRule(id) {
        const before = this.data.alertRules.length;
        this.data.alertRules = this.data.alertRules.filter((r) => r.id !== id);
        if (this.data.alertRules.length === before)
            return false;
        this.persist();
        return true;
    }
    acknowledgeTrigger(id) {
        this.alertTriggers = this.alertTriggers.map((t) => (t.id === id ? { ...t, acknowledged: true } : t));
    }
    // ---- SETTINGS ----
    updateSettings(patch) {
        this.data.settings = { ...this.data.settings, ...patch };
        this.persist();
        this.refreshAllTelemetry();
        this.broadcast('telemetry', { telemetry: this.telemetryCache, serverTime: new Date().toISOString() });
        return this.data.settings;
    }
    // ---- SANDBOX TELEMETRY ENDPOINT DATA ----
    getSandboxPayload(slug) {
        const plat = this.data.platforms.find((p) => p.slug === slug);
        if (!plat)
            return null;
        const demo = buildDemoTelemetry(plat, this.data.integrations.find((i) => i.platformId === plat.id), this.tickCount + 3);
        const metricsOut = {};
        for (const [k, m] of Object.entries(demo.metrics)) {
            metricsOut[k] = { value: m.value, previousValue: m.previousValue, changePct: m.changePct };
        }
        return {
            platform: plat.slug,
            sandbox: true,
            generatedAt: new Date().toISOString(),
            metrics: metricsOut,
            health: demo.health,
            series: demo.series,
            recentEvents: [
                {
                    category: 'sync',
                    severity: 'info',
                    description: `Sandbox HTTP telemetry fetched from /api/sandbox/${plat.slug}/telemetry`,
                    timestamp: new Date().toISOString(),
                },
            ],
        };
    }
}
export const store = new CommandOSStore();
