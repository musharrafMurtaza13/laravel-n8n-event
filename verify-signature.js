// Verifies the Laravel webhook signature.
//   X-Signature-256 = "sha256=" + hex(HMAC_SHA256(secret, `${X-Webhook-Timestamp}.${rawBody}`))
// Self-hosted n8n: allow the crypto module with NODE_FUNCTION_ALLOW_BUILTIN=crypto
const crypto = require('crypto');

// Same value as WEBHOOK_SECRET in Laravel's .env. Prefer an env var if your
// instance allows $env in nodes (N8N_BLOCK_ENV_ACCESS_IN_NODE=false).
let SECRET = 'REPLACE_WITH_WEBHOOK_SECRET';
try { if ($env.LARAVEL_WEBHOOK_SECRET) SECRET = $env.LARAVEL_WEBHOOK_SECRET; } catch (e) { /* env access blocked */ }

const TOLERANCE_SECONDS = 300; // reject replays older than 5 minutes

const item = $input.first();
const headers = item.json.headers ?? {};
const signature = String(headers['x-signature-256'] ?? '');
const timestamp = Number(headers['x-webhook-timestamp'] ?? 0);

// Use the raw bytes (Webhook node option "Raw Body" = on). Re-serialising the
// parsed JSON is only a fallback and can differ from what Laravel signed.
let raw = null;
if (item.binary && item.binary.data) {
  raw = (await this.helpers.getBinaryDataBuffer(0, 'data')).toString('utf8');
}
const body = raw !== null ? JSON.parse(raw) : (item.json.body ?? {});
if (raw === null) raw = JSON.stringify(body);

const expected = 'sha256=' + crypto.createHmac('sha256', SECRET).update(`${timestamp}.${raw}`).digest('hex');
const fresh = Math.abs(Date.now() / 1000 - timestamp) <= TOLERANCE_SECONDS;
const valid = fresh
  && signature.length === expected.length
  && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));

return [{
  json: {
    ...body,
    signature_valid: valid,
    signature_error: valid ? null : (fresh ? 'bad_signature' : 'stale_or_missing_timestamp'),
    idempotency_key: headers['x-idempotency-key'] ?? null,
  },
}];
