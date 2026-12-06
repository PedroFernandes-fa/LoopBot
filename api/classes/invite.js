/**
 * Endpoint /api/classes/invite
 * - GET ?code=<CODIGO>: consulta pública que valida um código de convite e retorna { id, name, inviteCode }
 * - POST { classId }: gera um novo código de convite para a turma (restrito a professores da turma)
 */
import { getQueryParam, readJsonBody, sendJson } from '../../lib/http-helpers.js';
import { requireRole } from '../../lib/auth.js';
import { findClassByInviteCode, regenerateInviteCode } from '../../lib/classes.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const code = getQueryParam(req, 'code');
      const invite = await findClassByInviteCode(code);
      if (!invite) {
        return sendJson(res, 404, { error: 'Código de convite inválido ou expirado.' });
      }
      return sendJson(res, 200, { invite });
    }

    if (req.method === 'POST') {
      const { user } = await requireRole(req, 'teacher');
      const body = await readJsonBody(req);
      const updated = await regenerateInviteCode(body?.classId, user.id);
      return sendJson(res, 200, { class: updated });
    }

    return sendJson(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      error: err.message || 'Internal Server Error'
    });
  }
}
