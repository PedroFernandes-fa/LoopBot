/**
 * Endpoint POST /api/classes/join
 * Vincula o aluno autenticado a uma turma usando o código de convite.
 * Garante a regra de negócio: um aluno pode estar em no máximo 1 turma.
 */
import { readJsonBody, sendJson } from '../../lib/http-helpers.js';
import { requireRole } from '../../lib/auth.js';
import { joinClassByCode } from '../../lib/classes.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  try {
    const { user } = await requireRole(req, 'student');
    const body = await readJsonBody(req);
    const result = await joinClassByCode(user.id, body?.inviteCode);
    return sendJson(res, 200, result);
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      error: err.message || 'Internal Server Error'
    });
  }
}
