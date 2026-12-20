// Mock n8n: runs the workflow's real "Verify Signature" code against each request.
import http from 'node:http';
import { readFileSync, appendFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const code = readFileSync(process.argv[2], 'utf8');
const secret = process.argv[3];
const run = new (Object.getPrototypeOf(async function () {}).constructor)('$input', '$env', 'require', code);
http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', async () => {
    const rawBuf = Buffer.concat(chunks);
    const item = { json: { headers: req.headers, body: JSON.parse(rawBuf.toString() || '{}') }, binary: { data: { data: rawBuf.toString('base64') } } };
    const ctx = { helpers: { getBinaryDataBuffer: async () => rawBuf } };
    const out = await run.call(ctx, { first: () => item }, { LARAVEL_WEBHOOK_SECRET: secret }, require);
    const j = out[0].json;
    appendFileSync('/tmp/mock-n8n.log', JSON.stringify({ valid: j.signature_valid, err: j.signature_error, event: j.event_name, key: j.idempotency_key, name: j.data?.user?.name }) + '\n');
    res.writeHead(j.signature_valid ? 202 : 401, { 'content-type': 'application/json' });
    res.end(JSON.stringify(j.signature_valid ? { received: true } : { error: j.signature_error }));
  });
}).listen(5678);
