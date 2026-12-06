/**
 * Servidor HTTP local para desenvolvimento (node scripts/dev-server.js).
 * Simula o comportamento da Vercel localmente: serve os arquivos estáticos de /public
 * e encaminha as rotas /api/* diretamente para os handlers em /api.
 */
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import healthHandler from '../api/health.js';
import worldsHandler from '../api/worlds.js';
import playersHandler from '../api/players.js';
import simulateHandler from '../api/simulate.js';
import authHandler from '../api/auth.js';
import classesHandler from '../api/classes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const API_ROUTES = {
  '/api/health': healthHandler,
  '/api/worlds': worldsHandler,
  '/api/players': playersHandler,
  '/api/simulate': simulateHandler,
  '/api/auth': authHandler,
  '/api/classes': classesHandler
};

function resolveApiHandler(pathname) {
  if (API_ROUTES[pathname]) return API_ROUTES[pathname];
  if (pathname.startsWith('/api/auth/')) return authHandler;
  if (pathname.startsWith('/api/classes/')) return classesHandler;
  return null;
}

async function serveStatic(pathname, res) {
  const relativePath = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.resolve(PUBLIC_DIR, `.${relativePath}`);

  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  try {
    const data = await fs.readFile(resolved);
    const ext = path.extname(resolved).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
    res.end(data);
  } catch (err) {
    if (err.code === 'ENOENT') {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }
    res.statusCode = 500;
    res.end('Internal Server Error');
  }
}

export function createAppServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const handler = resolveApiHandler(url.pathname);

    if (handler) {
      await handler(req, res);
      return;
    }

    await serveStatic(url.pathname, res);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  const server = createAppServer();
  server.listen(port, () => {
    console.log(`LoopBot rodando em http://localhost:${port}`);
  });
}
