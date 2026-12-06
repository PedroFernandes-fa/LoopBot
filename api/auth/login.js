/**
 * Endpoint POST /api/auth/login
 * Autentica um usuário por e-mail e senha e define o cookie de sessão HttpOnly.
 */
import { readJsonBody, sendJson } from '../../lib/http-helpers.js';
import { setSessionCookie, validateEmail, verifyPassword } from '../../lib/auth.js';
import { findUserByEmail, toPublicUser } from '../../lib/storage.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  try {
    const body = await readJsonBody(req);
    const email = validateEmail(body?.email);
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!password) {
      return sendJson(res, 400, { error: 'Informe sua senha.' });
    }

    const userRecord = await findUserByEmail(email);
    if (!userRecord || !verifyPassword(password, userRecord.passwordSalt, userRecord.passwordHash)) {
      return sendJson(res, 401, { error: 'E-mail ou senha inválidos.' });
    }

    const user = toPublicUser(userRecord);
    setSessionCookie(res, user);
    return sendJson(res, 200, { user });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      error: err.message || 'Internal Server Error'
    });
  }
}
