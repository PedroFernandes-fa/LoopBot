/**
 * Endpoint POST /api/auth/register
 * Cria uma nova conta de Aluno ("student") ou Professor ("teacher"),
 * validando os critérios de senha forte e iniciando a sessão via cookie HttpOnly.
 * Se receber um inviteCode válido, cadastra o usuário como Aluno e o vincula
 * automaticamente à turma correspondente.
 */
import { readJsonBody, sendJson } from '../../lib/http-helpers.js';
import {
  hashPassword,
  setSessionCookie,
  validateEmail,
  validateName,
  validatePasswordStrength,
  validateRole
} from '../../lib/auth.js';
import { createUser } from '../../lib/storage.js';
import { findClassByInviteCode } from '../../lib/classes.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  try {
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
      // Convite de turma sempre cadastra como aluno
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
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      error: err.message || 'Internal Server Error'
    });
  }
}
