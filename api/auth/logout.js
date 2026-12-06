/**
 * Endpoint POST /api/auth/logout
 * Encerra a sessão do usuário limpando o cookie de autenticação.
 */
import { sendJson, sendNoContent } from '../../lib/http-helpers.js';
import { clearSessionCookie } from '../../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  clearSessionCookie(res);
  return sendNoContent(res);
}
