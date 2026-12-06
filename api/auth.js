/**
 * Serverless Function unificada de Autenticação (/api/auth/*):
 * - POST /api/auth/register
 * - POST /api/auth/login
 * - POST /api/auth/logout
 * - GET  /api/auth/me
 *
 * Consolidada em um único arquivo para manter o projeto bem abaixo do limite
 * de 12 Serverless Functions do plano Hobby da Vercel.
 */
import { getQueryParam, readJsonBody, sendJson, sendNoContent } from '../lib/http-helpers.js';
import {
  clearSessionCookie,
  hashPassword,
  requireAuth,
  setSessionCookie,
  validateEmail,
  validateName,
  validatePasswordStrength,
  validateRole,
  verifyPassword
} from '../lib/auth.js';
import { createUser, findUserByEmail, toPublicUser } from '../lib/storage.js';
import { findClassByInviteCode } from '../lib/classes.js';

function resolveAction(req) {
  const fromQuery = getQueryParam(req, 'action');
  if (fromQuery) return fromQuery;

  try {
    const pathname = new URL(req?.url || '/', 'http://localhost').pathname;
    const match = pathname.match(/^\/api\/auth\/([^/]+)\/?$/);
    return match ? match[1] : '';
  } catch {
    return '';
  }
}

async function handleRegister(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  const body = await readJsonBody(req);
  const name = validateName(body?.name);
  const email = validateEmail(body?.email);
  const rawInviteCode = typeof body?.inviteCode === 'string' ? body.inviteCode.trim() : '';

  let joinedClass = null;
  let role;

  if (rawInviteCode) {
    joinedClass = await findClassByInviteCode(rawInviteCode);
    if (!joinedClass) {
      return sendJson(res, 404, { error: 'Código de convite inválido ou expirado.' });
    }
    role = 'student';
  } else {
    role = validateRole(body?.role);
  }

  const passwordCheck = validatePasswordStrength(body?.password);
  if (!passwordCheck.valid) {
    return sendJson(res, 400, {
      error: `A senha precisa conter: ${passwordCheck.errors.join(', ')}.`,
      checks: passwordCheck.checks
    });
  }

  const { salt, hash } = hashPassword(body.password);
  const user = await createUser({
    name,
    email,
    role,
    passwordHash: hash,
    passwordSalt: salt,
    classId: joinedClass ? joinedClass.id : null
  });

  setSessionCookie(res, user);
  return sendJson(res, 201, { user, joinedClass });
}

async function handleLogin(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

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
}

async function handleLogout(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  clearSessionCookie(res);
  return sendNoContent(res);
}

async function handleMe(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  const { user } = await requireAuth(req);
  return sendJson(res, 200, { user });
}

export default async function handler(req, res) {
  try {
    const action = resolveAction(req);
    if (action === 'register') return await handleRegister(req, res);
    if (action === 'login') return await handleLogin(req, res);
    if (action === 'logout') return await handleLogout(req, res);
    if (action === 'me') return await handleMe(req, res);

    return sendJson(res, 404, { error: 'Endpoint de autenticação não encontrado.' });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      error: err.message || 'Internal Server Error'
    });
  }
}
