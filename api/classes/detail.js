/**
 * Endpoint GET /api/classes/detail?id=<classId>
 * Retorna os detalhes da turma, professores, progresso dos alunos e ranking ordenado.
 * Acessível apenas aos professores da turma e aos alunos matriculados nela.
 */
import { getQueryParam, sendJson } from '../../lib/http-helpers.js';
import { requireAuth } from '../../lib/auth.js';
import { getClassDetails } from '../../lib/classes.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  try {
    const { user } = await requireAuth(req);
    const classId = getQueryParam(req, 'id');
    const detail = await getClassDetails(classId, user);
    return sendJson(res, 200, detail);
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      error: err.message || 'Internal Server Error'
    });
  }
}
