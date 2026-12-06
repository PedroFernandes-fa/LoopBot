/**
 * Módulo de autenticação, validação de senha forte, hash seguro e sessões.
 * Utiliza apenas APIs nativas do Node.js (node:crypto), sem dependências externas.
 */
import crypto from 'node:crypto';
import { clearCookie, createHttpError, parseCookies, setCookie } from './http-helpers.js';
import { findUserById, normalizeEmail, normalizeName } from './storage.js';

export const VALID_ROLES = ['student', 'teacher'];
export const SESSION_COOKIE_NAME = 'loopbot_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 dias

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEV_FALLBACK_SECRET = 'loopbot-dev-session-secret-change-in-production';

function getAuthSecret() {
  return process.env.AUTH_SECRET || DEV_FALLBACK_SECRET;
}

export function validateName(rawName) {
  const name = normalizeName(rawName);
  if (name.length < 2) {
    throw createHttpError(400, 'Informe um nome com pelo menos 2 caracteres.');
  }
  return name;
}

export function validateEmail(rawEmail) {
  const email = normalizeEmail(rawEmail);
  if (!EMAIL_REGEX.test(email)) {
    throw createHttpError(400, 'Informe um e-mail válido.');
  }
  return email;
}

export function validateRole(rawRole) {
  if (!VALID_ROLES.includes(rawRole)) {
    throw createHttpError(400, 'Perfil inválido. Escolha "student" (aluno) ou "teacher" (professor).');
  }
  return rawRole;
}

/**
 * Valida os requisitos de senha forte:
 * - Mínimo de 8 caracteres
 * - Pelo menos 1 letra minúscula
 * - Pelo menos 1 letra maiúscula
 * - Pelo menos 1 número
 * - Pelo menos 1 símbolo (caractere especial)
 */
export function validatePasswordStrength(password) {
  const value = typeof password === 'string' ? password : '';
  const checks = {
    minLength: value.length >= 8,
    hasLowercase: /[a-z]/.test(value),
    hasUppercase: /[A-Z]/.test(value),
    hasNumber: /\d/.test(value),
    hasSymbol: /[^A-Za-z0-9]/.test(value)
  };

  const errors = [];
  if (!checks.minLength) errors.push('pelo menos 8 caracteres');
  if (!checks.hasLowercase) errors.push('uma letra minúscula');
  if (!checks.hasUppercase) errors.push('uma letra maiúscula');
  if (!checks.hasNumber) errors.push('um número');
  if (!checks.hasSymbol) errors.push('um símbolo');

  return {
    valid: errors.length === 0,
    checks,
    errors
  };
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password, salt, expectedHash) {
  if (typeof password !== 'string' || !salt || !expectedHash) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function signPayload(encodedPayload) {
  return crypto
    .createHmac('sha256', getAuthSecret())
    .update(encodedPayload)
    .digest('base64url');
}

export function createSessionToken(user, ttlSeconds = SESSION_TTL_SECONDS) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: user.id,
    role: user.role,
    iat: now,
    exp: now + ttlSeconds
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  const expectedSig = signPayload(encoded);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (!payload.sub || !payload.exp || payload.exp <= now) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function setSessionCookie(res, user) {
  const token = createSessionToken(user);
  setCookie(res, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
    secure: Boolean(process.env.VERCEL)
  });
  return token;
}

export function clearSessionCookie(res) {
  clearCookie(res, SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: Boolean(process.env.VERCEL)
  });
}

export function getSessionFromRequest(req) {
  const cookies = parseCookies(req);
  let token = cookies[SESSION_COOKIE_NAME];

  if (!token) {
    const authHeader = req?.headers?.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
  }

  return verifySessionToken(token);
}

export async function requireAuth(req) {
  const session = getSessionFromRequest(req);
  if (!session) {
    throw createHttpError(401, 'Autenticação necessária. Faça login para continuar.');
  }
  const user = await findUserById(session.sub);
  if (!user) {
    throw createHttpError(401, 'Sessão inválida ou expirada. Faça login novamente.');
  }
  return { session, user };
}

export async function requireRole(req, allowedRoles) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  const { session, user } = await requireAuth(req);
  if (!roles.includes(user.role)) {
    throw createHttpError(403, 'Acesso negado. Você não tem permissão para esta ação.');
  }
  return { session, user };
}
