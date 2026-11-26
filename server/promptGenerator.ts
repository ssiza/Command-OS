import { MetricDefinition, Platform } from '../shared/types.js';

export function generateAnalysisPrompt(platform: Platform): string {
  return `# COMMAND OS — STANDARDIZED READ-ONLY TELEMETRY DISCOVERY PROMPT
# TARGET PLATFORM: ${platform.name.toUpperCase()} (${platform.slug})
# CATEGORY: ${platform.category}
# MAIN URL: ${platform.mainUrl || 'N/A'}
# ADMIN URL: ${platform.adminDashboardUrl || 'N/A'}

## ROLE & OBJECTIVE
You are assisting the owner/developer of **${platform.name}** in connecting safe, read-only operational and business statistics to **COMMAND OS** (a centralized personal command center).

## STRICT PHASE 1 RULES — ANALYSIS ONLY (NO CODE EDITS)
1. **DO NOT MODIFY ANY FILES** during this phase.
2. **DO NOT** expose personal identifiable information (PII: emails, phone numbers, addresses, tokens, passwords, raw customer records).
3. **DO NOT** propose direct database access from COMMAND OS.
4. **ONLY** propose metrics that are genuinely backed by real tables, collections, events, or existing services in this codebase. Never invent or estimate unavailable metrics.

## INSPECTION CHECKLIST
Analyze the repository and inspect:
1. **Architecture & Stack**: Framework, runtime, routing layer, ORM/database client, auth middleware, rate limiting utilities.
2. **Database Schema & Models**: Identify tables/collections for revenue, transactions, orders, users, sessions, background jobs, and error logs.
3. **Existing APIs & Aggregation Queries**: Check if internal admin/analytics queries already compute counts, sums, or time-series aggregations.
4. **Metric Calculation Logic**: Document exact SQL/ORM aggregation logic, currency units, timezone handling (prefer UTC), and caching feasibility.
5. **Safe Data Sources**: Identify read-only replicas, materialized views, or indexed summary tables that avoid locking production transactional tables.

## CANDIDATE METRIC CATEGORIES (RECOMMEND ONLY WHAT EXISTS)
- **financial**: gross_revenue, net_revenue, transaction_volume, platform_fees, refunds, pending_payments
- **users**: total_users, active_users, new_registrations, retention_rate, user_growth_pct
- **operations**: pending_operations, failed_transactions, total_orders, subscriptions_active, withdrawals_pending
- **technical**: api_latency_ms, request_volume_rpm, error_rate_pct, availability_pct, background_jobs_failed

## REQUIRED OUTPUT FORMAT
Return **1) a concise architectural assessment** and **2) a single JSON block** conforming to this exact schema so the developer can import it directly into COMMAND OS Step 3 (Metric Approval):

\`\`\`json
{
  "platformSlug": "${platform.slug}",
  "architectureSummary": "Brief summary of stack, DB, and safe aggregation strategy",
  "proposedEndpointPath": "/api/command-os/telemetry",
  "recommendedAuth": "bearer",
  "proposedMetrics": [
    {
      "key": "gross_revenue_24h",
      "label": "Gross Revenue (24h)",
      "category": "financial",
      "format": "currency",
      "aggregationKey": "revenue",
      "sourceField": "transactions.amount_cents (status='settled')",
      "description": "Sum of settled transactions in the trailing 24 hours converted to major currency units."
    }
  ]
}
\`\`\`

Wait for explicit developer approval of the metric list before writing any implementation code.`;
}

export function generateImplementationPrompt(
  platform: Platform,
  approvedMetrics: MetricDefinition[],
  endpointPath = '/api/command-os/telemetry'
): string {
  const metricList =
    approvedMetrics.length > 0
      ? approvedMetrics
          .map(
            (m) =>
              `- \`${m.key}\` (${m.label}) | category=${m.category} | format=${m.format} | source=${m.sourceField || 'verify in codebase'}`
          )
          .join('\n')
      : '- (No metrics approved yet — approve metrics in Step 4 before running implementation)';

  return `# COMMAND OS — APPROVED READ-ONLY INTEGRATION IMPLEMENTATION PROMPT
# TARGET PLATFORM: ${platform.name.toUpperCase()} (${platform.slug})
# ENDPOINT PATH: ${endpointPath}

## AUTHORIZATION & SCOPE
The developer has explicitly reviewed and approved **ONLY** the following metrics to be exposed to COMMAND OS:
${metricList}

## MANDATORY SECURITY & ARCHITECTURE REQUIREMENTS
1. **Read-Only Isolation**: Implement a dedicated HTTP \`GET\` route at \`${endpointPath}\` using the existing framework conventions. Never perform mutations, writes, or state changes inside this route.
2. **Dedicated Integration Auth**: Authenticate requests using a dedicated environment variable (e.g., \`COMMAND_OS_INTEGRATION_TOKEN\`) verified via constant-time comparison (\`crypto.timingSafeEqual\`) on the \`Authorization: Bearer <token>\` header (or dedicated header). Never reuse user session cookies or admin passwords.
3. **Strict Metric Allowlist**: Compute and return **ONLY** the approved metric keys listed above. Strip or omit all PII, raw row arrays, customer names, emails, secrets, and internal stack traces.
4. **Rate Limiting & Audit Logging**: Apply per-IP / per-token rate limiting (e.g. max 60 req/min) and log every integration access with timestamp, status code, and latency (never log the bearer token).
5. **Non-Intrusive**: Preserve all existing application routes, middleware, and behavior. Guard aggregations with query timeouts or cached summaries so production traffic is unaffected.

## REQUIRED JSON RESPONSE CONTRACT
Your endpoint MUST return HTTP 200 with \`Content-Type: application/json\` matching this structure:

\`\`\`json
{
  "platform": "${platform.slug}",
  "generatedAt": "2026-11-25T18:00:00.000Z",
  "metrics": {
${approvedMetrics
  .map(
    (m) => `    "${m.key}": { "value": 0, "previousValue": 0, "changePct": 0 }`
  )
  .join(',\n')}
  },
  "health": {
    "availabilityPct": 99.98,
    "latencyMs": 42,
    "requestsPerMin": 120,
    "errorRatePct": 0.04,
    "failedRequests24h": 2,
    "status": "nominal"
  },
  "series": {
    "hourly": [
      { "label": "17:00", "revenue": 0, "transactions": 0, "users": 0, "orders": 0, "requests": 0 }
    ],
    "daily": [
      { "label": "Mon", "revenue": 0, "transactions": 0, "users": 0, "orders": 0, "requests": 0 }
    ]
  },
  "recentEvents": [
    {
      "category": "sync",
      "severity": "info",
      "description": "Aggregated telemetry snapshot generated",
      "timestamp": "2026-11-25T18:00:00.000Z"
    }
  ]
}
\`\`\`

## VERIFICATION CHECKLIST
After implementing:
1. Verify unauthenticated requests return \`401 Unauthorized\`.
2. Verify invalid tokens return \`403 Forbidden\`.
3. Verify \`GET ${endpointPath}\` returns only the approved keys and zero PII.
4. Output the full endpoint URL, auth header config, and \`curl\` test command so the developer can connect it in COMMAND OS Step 6.`;
}
