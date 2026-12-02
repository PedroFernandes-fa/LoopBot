/**
 * Utilitários HTTP compartilhados entre as Serverless Functions da Vercel
 * e o servidor local (scripts/dev-server.js) para ler e enviar JSON.
 */

// Envia uma resposta JSON com o status HTTP especificado
export function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

// Envia uma resposta vazia 204 No Content (usado em DELETE)
export function sendNoContent(res) {
  res.statusCode = 204;
  res.end();
}

// Lê e faz o parse do corpo JSON tanto na Vercel (req.body) quanto no Node puro (stream)
export async function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      return req.body ? JSON.parse(req.body) : {};
    }
    return req.body || {};
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}
