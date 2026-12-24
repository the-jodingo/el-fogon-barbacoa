import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = resolve(__dirname, '..', 'public');
const MAX_BODY_BYTES = 64 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : null;
}

async function serveStatic(pathname, res) {
  const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const fullPath = resolve(PUBLIC_DIR, relPath);

  if (fullPath !== PUBLIC_DIR && !fullPath.startsWith(PUBLIC_DIR + sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  try {
    const content = await readFile(fullPath);
    const mime = MIME_TYPES[extname(fullPath).toLowerCase()] ?? 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': content.length,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN'
    });
    res.end(content);
  } catch (err) {
    if (['ENOENT', 'EISDIR', 'ENOTDIR', 'ERR_INVALID_ARG_VALUE'].includes(err.code)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    throw err;
  }
}

export function createAppServer() {
  const store = createStore();

  return http.createServer(async (req, res) => {
    try {
      let pathname;
      let searchParams;
      try {
        ({ pathname, searchParams } = new URL(req.url ?? '/', 'http://localhost'));
        pathname = decodeURIComponent(pathname);
      } catch {
        return sendJson(res, 400, { error: 'Malformed URL.' });
      }

      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, {
          status: 'UP',
          service: 'el-fogon-barbacoa',
          nodeVersion: process.version,
          uptimeSeconds: Math.floor(process.uptime()),
          activeOrders: store.getOrderCount()
        });
      }

      if (req.method === 'GET' && pathname === '/api/menu') {
        const items = store.getMenu({
          category: searchParams.get('category'),
          spiceLevel: searchParams.get('spice')
        });
        return sendJson(res, 200, items);
      }

      if (req.method === 'POST' && pathname === '/api/orders') {
        let payload;
        try {
          payload = await readJsonBody(req);
        } catch (err) {
          const code = err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
          return sendJson(res, code, { error: 'Invalid JSON request body.' });
        }

        const result = store.placeOrder(payload);
        if (result.error) {
          return sendJson(res, 400, { error: result.error });
        }
        return sendJson(res, 201, result.order);
      }

      if (req.method === 'GET' && pathname.startsWith('/api/orders/')) {
        const orderId = pathname.slice('/api/orders/'.length);
        const order = store.getOrder(orderId);
        if (!order) {
          return sendJson(res, 404, { error: 'Order not found.' });
        }
        return sendJson(res, 200, order);
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        return await serveStatic(pathname, res);
      }

      return sendJson(res, 405, { error: 'Method Not Allowed' });
    } catch (err) {
      console.error('Unhandled request error:', err);
      return sendJson(res, 500, { error: 'Internal Server Error' });
    }
  });
}

const isMainModule = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const port = Number(process.env.PORT) || 8080;
  const host = process.env.HOST || '0.0.0.0';
  const server = createAppServer();

  server.listen(port, host, () => {
    console.log(`El Fogon Barbacoa listening on http://${host}:${port}`);
  });

  const shutdown = (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(() => process.exit(0));
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
