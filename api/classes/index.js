/**
 * Endpoint /api/classes
 * - GET: lista as turmas do professor autenticado ou a turma do aluno autenticado
 * - POST: cria uma nova turma (restrito a professores)
 */
import { readJsonBody, sendJson } from '../../lib/http-helpers.js';
import { requireAuth, requireRole } from '../../lib/auth.js';
import { createClass, listClassesForUser } from '../../lib/classes.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const { user } = await requireAuth(req);
      const classes = await listClassesForUser(user);
      return sendJson(res, 200, classes);
    }

    if (req.method === 'POST') {
      const { user } = await requireRole(req, 'teacher');
      const body = await readJsonBody(req);
      const created = await createClass(user.id, body?.name);
      return sendJson(res, 201, { class: created });
    }

    return sendJson(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      error: err.message || 'Internal Server Error'
    });
  }
}
