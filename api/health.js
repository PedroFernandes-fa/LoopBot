/**
 * Endpoint GET /api/health
 * Verifica se a API está ativa e informa qual modo de persistência
 * está em uso no servidor ("redis", "file" ou "memory").
 */
import { sendJson } from '../lib/http-helpers.js';
import { getStorageMode } from '../lib/storage.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }
  return sendJson(res, 200, {
    status: 'ok',
    storage: getStorageMode()
  });
}
