/**
 * Endpoint /api/classes/teachers
 * Gerencia os professores vinculados a uma turma (relação N:N, mínimo de 1 professor):
 * - POST { classId, email }: adiciona um professor existente à turma
 * - DELETE { classId, teacherId }: remove um professor da turma (bloqueia remoção do último)
 */
import { readJsonBody, sendJson } from '../../lib/http-helpers.js';
import { requireRole } from '../../lib/auth.js';
import { addTeacherToClass, removeTeacherFromClass } from '../../lib/classes.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'POST') {
      const { user } = await requireRole(req, 'teacher');
      const body = await readJsonBody(req);
      const updated = await addTeacherToClass(body?.classId, user.id, body?.email);
      return sendJson(res, 200, { class: updated });
    }

    if (req.method === 'DELETE') {
      const { user } = await requireRole(req, 'teacher');
      const body = await readJsonBody(req);
      const updated = await removeTeacherFromClass(body?.classId, user.id, body?.teacherId);
      return sendJson(res, 200, { class: updated });
    }

    return sendJson(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      error: err.message || 'Internal Server Error'
    });
  }
}
