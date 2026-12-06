/**
 * Endpoint GET /api/auth/me
 * Retorna os dados públicos e progresso do usuário autenticado pela sessão atual.
 */
import { sendJson } from '../../lib/http-helpers.js';
import { requireAuth } from '../../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  try {
    const { user } = await requireAuth(req);
    return sendJson(res, 200, { user });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      error: err.message || 'Internal Server Error'
    });
  }
}
