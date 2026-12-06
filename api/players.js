/**
 * Endpoint /api/players
 * Gerencia a visualização e limpeza de progresso dos alunos (restrito a Professores):
 * - GET: lista todos os alunos e seu progresso (Área do Professor)
 * - DELETE: apaga o progresso salvo dos usuários sem remover as contas
 */
import { sendJson, sendNoContent } from '../lib/http-helpers.js';
import { requireRole } from '../lib/auth.js';
import { clearAllProgress, listStudents } from '../lib/storage.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      await requireRole(req, 'teacher');
      const students = await listStudents();
      return sendJson(res, 200, students);
    }

    if (req.method === 'DELETE') {
      await requireRole(req, 'teacher');
      await clearAllProgress();
      return sendNoContent(res);
    }

    return sendJson(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, { error: err.message || 'Internal Server Error' });
  }
}
