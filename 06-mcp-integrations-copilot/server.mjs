import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { quoteDelivery } from '../01-fiabilite-reponses/src/delivery.mjs';

const policy = { sourceId: 'contoship-v2', thresholdCents: 8000, feeCents: 490, modes: ['standard'], internationalDays: null };
export const tools = [
  {
    name: 'lookup_policy', description: 'Lire la politique fictive actuelle de livraison, sans modification.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false },
  },
  {
    name: 'quote_delivery', description: 'Calculer les frais et le total en centimes EUR, pour le mode standard en France metropolitaine.',
    inputSchema: {
      type: 'object', properties: { subtotalCents: { type: 'integer', minimum: 0 }, mode: { type: 'string', enum: ['standard'] } },
      required: ['subtotalCents', 'mode'], additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false },
  },
];

export async function startLabServer({ port = 0, token = randomBytes(32).toString('hex') } = {}) {
  if (!Number.isSafeInteger(port) || port < 0 || port > 65535 || typeof token !== 'string' || token.length < 32) {
    throw new Error('Port invalide ou jeton absent/trop court.');
  }
  const audit = [];
  const server = createServer(async (request, response) => {
    try {
      const address = server.address();
      if (!address || request.headers.host !== `127.0.0.1:${address.port}` ||
        (request.headers.origin && request.headers.origin !== `http://127.0.0.1:${address.port}`)) {
        response.writeHead(403).end(); return;
      }
      const supplied = Buffer.from(request.headers.authorization || '');
      const expected = Buffer.from(`Bearer ${token}`);
      if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
        audit.push({ event: 'authentication', status: 401 });
        response.writeHead(401, { 'WWW-Authenticate': 'Bearer', 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ error: 'unauthorized' })); return;
      }
      if (request.method !== 'POST' || request.url !== '/mcp') { response.writeHead(405).end(); return; }
      let raw = '';
      for await (const chunk of request) {
        raw += chunk.toString('utf8');
        if (Buffer.byteLength(raw) > 65536) { response.writeHead(413).end(); return; }
      }
      let message;
      try { message = JSON.parse(raw); }
      catch { response.writeHead(400).end('Invalid JSON'); return; }
      if (message.id === undefined) { response.writeHead(202).end(); return; }
      let result;
      let error;
      if (message.method === 'initialize') {
        result = { protocolVersion: '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'atelier-livraison', version: '1.0.0' } };
      } else if (message.method === 'ping') result = {};
      else if (message.method === 'tools/list') result = { tools };
      else if (message.method === 'tools/call') {
        const name = message.params?.name;
        const args = message.params?.arguments || {};
        if (!tools.some((tool) => tool.name === name)) error = { code: -32602, message: 'Unknown tool. No script fallback.' };
        else {
          try {
            if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Invalid arguments');
            let value;
            if (name === 'lookup_policy') {
              if (Object.keys(args).length) throw new Error('Unexpected arguments');
              value = policy;
            } else {
              if (Object.keys(args).sort().join(',') !== 'mode,subtotalCents') throw new Error('Invalid quote arguments');
              value = quoteDelivery(args.subtotalCents, args.mode);
            }
            result = { content: [{ type: 'text', text: JSON.stringify(value) }] };
          } catch (failure) {
            result = { isError: true, content: [{ type: 'text', text: failure.message }] };
          }
        }
        audit.push({ event: 'tool', name, success: !error && !result?.isError });
      } else error = { code: -32601, message: 'Method not found' };
      audit.push({ event: 'rpc', method: message.method, status: 200 });
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, ...(error ? { error } : { result }) }));
    } catch (failure) {
      audit.push({ event: 'server-error', message: failure.message });
      if (!response.headersSent) response.writeHead(500);
      response.end();
    }
  });
  await new Promise((accept, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', accept);
  });
  const url = `http://127.0.0.1:${server.address().port}/mcp`;
  return {
    url, token, audit,
    close: () => new Promise((accept, reject) => {
      server.close((error) => error ? reject(error) : accept());
      server.closeAllConnections();
    }),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { port: { type: 'string', default: '38383' } } });
    if (!process.env.ATELIER_MCP_TOKEN) throw new Error('Definir ATELIER_MCP_TOKEN dans l environnement, jamais dans la configuration versionnee.');
    const server = await startLabServer({ port: Number(values.port), token: process.env.ATELIER_MCP_TOKEN });
    console.log(`MCP fictif en lecture seule : ${server.url}\nCtrl+C pour arreter. Aucun jeton affiche.`);
    const stop = () => { server.close().catch((error) => { console.error(error.message); process.exitCode = 1; }); };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  } catch (error) {
    console.error(`SERVEUR MCP EN ECHEC : ${error.message}`);
    process.exitCode = 1;
  }
}
