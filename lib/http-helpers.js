/**
 * Utilitários HTTP compartilhados entre as Serverless Functions da Vercel
 * e o servidor local (scripts/dev-server.js) para ler/enviar JSON e cookies.
 */

// Cria um erro com statusCode HTTP e detalhes opcionais
export function createHttpError(statusCode, message, details) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (details !== undefined) {
    err.details = details;
  }
  return err;
}

// Envia uma resposta JSON com o status HTTP especificado
export function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

// Envia uma resposta vazia 204 No Content (usado em DELETE / logout)
export function sendNoContent(res) {
  res.statusCode = 204;
  res.end();
}

// Lê e faz o parse do corpo JSON tanto na Vercel (req.body) quanto no Node puro (stream)
export async function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return req.body ? JSON.parse(req.body) : {};
      } catch {
        throw createHttpError(400, 'JSON inválido no corpo da requisição.');
      }
    }
    return req.body || {};
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw createHttpError(400, 'JSON inválido no corpo da requisição.');
  }
}

// Faz o parse do header Cookie da requisição
export function parseCookies(req) {
  const header = req?.headers?.cookie;
  if (!header || typeof header !== 'string') return {};

  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

// Define um cookie no header Set-Cookie
export function setCookie(res, name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path || '/'}`);
  if (options.maxAge !== undefined) {
    parts.push(`Max-Age=${Math.floor(options.maxAge)}`);
  }
  if (options.httpOnly !== false) {
    parts.push('HttpOnly');
  }
  parts.push(`SameSite=${options.sameSite || 'Lax'}`);
  if (options.secure) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

// Remove um cookie definindo Max-Age=0
export function clearCookie(res, name, options = {}) {
  setCookie(res, name, '', {
    ...options,
    maxAge: 0
  });
}

// Lê um parâmetro de query string tanto na Vercel (req.query) quanto no Node puro (req.url)
export function getQueryParam(req, name) {
  if (req?.query && req.query[name] !== undefined) {
    return String(req.query[name]);
  }
  try {
    const url = new URL(req?.url || '/', 'http://localhost');
    return url.searchParams.get(name) || '';
  } catch {
    return '';
  }
}
