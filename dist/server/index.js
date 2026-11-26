import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { generateAnalysisPrompt, generateImplementationPrompt } from './promptGenerator.js';
import { store } from './store.js';
const app = express();
const PORT = Number(process.env.PORT || 3001);
app.use(cors());
app.use(express.json({ limit: '1mb' }));
// ---- SSE REAL-TIME STREAM ----
app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    store.addSseClient(res);
    res.write(`event: connected\ndata: ${JSON.stringify({ serverTime: new Date().toISOString() })}\n\n`);
    const keepalive = setInterval(() => {
        try {
            res.write(`: heartbeat ${Date.now()}\n\n`);
        }
        catch {
            clearInterval(keepalive);
        }
    }, 15000);
    req.on('close', () => {
        clearInterval(keepalive);
        store.removeSseClient(res);
    });
});
// ---- BOOTSTRAP ----
app.get('/api/bootstrap', (_req, res) => {
    res.json(store.getBootstrap());
});
// ---- PLATFORMS ----
app.post('/api/platforms', (req, res) => {
    const plat = store.createPlatform(req.body || {});
    res.status(201).json(plat);
});
app.patch('/api/platforms/:id', (req, res) => {
    const updated = store.updatePlatform(req.params.id, req.body || {});
    if (!updated)
        return res.status(404).json({ error: 'Platform not found' });
    res.json(updated);
});
app.delete('/api/platforms/:id', (req, res) => {
    const ok = store.deletePlatform(req.params.id);
    if (!ok)
        return res.status(404).json({ error: 'Platform not found' });
    res.json({ ok: true });
});
app.post('/api/platforms/:id/open', (req, res) => {
    const updated = store.markPlatformOpened(req.params.id);
    if (!updated)
        return res.status(404).json({ error: 'Platform not found' });
    res.json(updated);
});
app.post('/api/platforms/reorder', (req, res) => {
    const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
    const platforms = store.reorderPlatforms(orderedIds);
    res.json(platforms);
});
// ---- INTEGRATIONS & AI PROMPT GENERATOR ----
app.post('/api/integrations/prompt', (req, res) => {
    const { platformId, phase = 'analysis', endpointPath } = req.body || {};
    const platform = store.getPlatform(platformId);
    if (!platform)
        return res.status(404).json({ error: 'Platform not found' });
    const integration = store.ensureIntegration(platform.id);
    const prompt = phase === 'implementation'
        ? generateImplementationPrompt(platform, integration.approvedMetrics, endpointPath || integration.endpointUrl || '/api/command-os/telemetry')
        : generateAnalysisPrompt(platform);
    res.json({ prompt, integration });
});
app.post('/api/integrations/:platformId/analyze', (req, res) => {
    const platform = store.getPlatform(req.params.platformId);
    if (!platform)
        return res.status(404).json({ error: 'Platform not found' });
    const integration = store.saveAnalysisProposal(platform.id, {
        architectureSummary: req.body?.architectureSummary,
        proposedEndpointPath: req.body?.proposedEndpointPath,
        proposedMetrics: Array.isArray(req.body?.proposedMetrics) ? req.body.proposedMetrics : [],
    });
    res.json(integration);
});
app.post('/api/integrations/:platformId/approve', (req, res) => {
    const platform = store.getPlatform(req.params.platformId);
    if (!platform)
        return res.status(404).json({ error: 'Platform not found' });
    const approvedMetrics = Array.isArray(req.body?.approvedMetrics) ? req.body.approvedMetrics : [];
    const integration = store.approveMetrics(platform.id, approvedMetrics);
    res.json(integration);
});
app.post('/api/integrations/:platformId/connect', async (req, res) => {
    try {
        const result = await store.connectIntegration(req.params.platformId, req.body || {});
        res.status(result.ok ? 200 : 400).json(result);
    }
    catch (err) {
        res.status(404).json({ ok: false, error: err?.message || 'Failed to connect integration' });
    }
});
app.post('/api/integrations/:platformId/sync', async (req, res) => {
    const result = await store.syncIntegration(req.params.platformId);
    res.status(result.ok ? 200 : 400).json(result);
});
app.post('/api/integrations/:platformId/revoke', (req, res) => {
    const integration = store.revokeIntegration(req.params.platformId);
    if (!integration)
        return res.status(404).json({ error: 'Integration not found' });
    res.json(integration);
});
// ---- BUILT-IN SANDBOX READ-ONLY TELEMETRY ENDPOINT (FOR TESTING STEP 6 END-TO-END) ----
app.get('/api/sandbox/:slug/telemetry', (req, res) => {
    const payload = store.getSandboxPayload(req.params.slug);
    if (!payload)
        return res.status(404).json({ error: 'Unknown sandbox platform slug' });
    res.json(payload);
});
// ---- WORKSPACES ----
app.post('/api/workspaces', (req, res) => {
    const ws = store.createWorkspace(req.body || {});
    res.status(201).json(ws);
});
app.patch('/api/workspaces/:id', (req, res) => {
    const ws = store.updateWorkspace(req.params.id, req.body || {});
    if (!ws)
        return res.status(404).json({ error: 'Workspace not found' });
    res.json(ws);
});
app.post('/api/workspaces/:id/activate', (req, res) => {
    const settings = store.activateWorkspace(req.params.id);
    if (!settings)
        return res.status(404).json({ error: 'Workspace not found' });
    res.json(settings);
});
app.post('/api/workspaces/:id/reset', (req, res) => {
    const ws = store.resetWorkspace(req.params.id);
    if (!ws)
        return res.status(404).json({ error: 'Workspace not found' });
    res.json(ws);
});
app.delete('/api/workspaces/:id', (req, res) => {
    const ok = store.deleteWorkspace(req.params.id);
    if (!ok)
        return res.status(400).json({ error: 'Cannot delete workspace' });
    res.json({ ok: true });
});
// ---- RESOURCES ----
app.post('/api/resources', (req, res) => {
    const item = store.createResource(req.body || {});
    res.status(201).json(item);
});
app.patch('/api/resources/:id', (req, res) => {
    const item = store.updateResource(req.params.id, req.body || {});
    if (!item)
        return res.status(404).json({ error: 'Resource not found' });
    res.json(item);
});
app.delete('/api/resources/:id', (req, res) => {
    const ok = store.deleteResource(req.params.id);
    if (!ok)
        return res.status(404).json({ error: 'Resource not found' });
    res.json({ ok: true });
});
app.post('/api/resources/:id/open', (req, res) => {
    const item = store.updateResource(req.params.id, { lastOpenedAt: new Date().toISOString() });
    if (!item)
        return res.status(404).json({ error: 'Resource not found' });
    res.json(item);
});
// ---- ALERTS ----
app.post('/api/alerts/rules', (req, res) => {
    const result = store.createAlertRule(req.body || {});
    if (!result.ok)
        return res.status(400).json({ error: result.error });
    res.status(201).json(result.rule);
});
app.patch('/api/alerts/rules/:id', (req, res) => {
    const rule = store.updateAlertRule(req.params.id, req.body || {});
    if (!rule)
        return res.status(404).json({ error: 'Alert rule not found' });
    res.json(rule);
});
app.delete('/api/alerts/rules/:id', (req, res) => {
    const ok = store.deleteAlertRule(req.params.id);
    if (!ok)
        return res.status(404).json({ error: 'Alert rule not found' });
    res.json({ ok: true });
});
app.post('/api/alerts/triggers/:id/ack', (req, res) => {
    store.acknowledgeTrigger(req.params.id);
    res.json({ ok: true });
});
// ---- SETTINGS ----
app.patch('/api/settings', (req, res) => {
    const settings = store.updateSettings(req.body || {});
    res.json(settings);
});
// ---- PRODUCTION STATIC SERVING ----
const clientDist = path.resolve(process.cwd(), 'dist/client');
if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => {
        res.sendFile(path.join(clientDist, 'index.html'));
    });
}
app.listen(PORT, '0.0.0.0', () => {
    console.log(`[COMMAND OS] Core daemon listening on http://0.0.0.0:${PORT}`);
});
