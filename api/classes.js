/**
 * Serverless Function unificada de Turmas (/api/classes e /api/classes/*):
 * - GET  /api/classes           (lista turmas do usuário)
 * - POST /api/classes           (cria turma - professor)
 * - GET  /api/classes/detail    (detalhes, progresso e ranking)
 * - GET  /api/classes/invite    (consulta pública de convite)
 * - POST /api/classes/invite    (regenera código - professor)
 * - POST /api/classes/join      (entra na turma por código - aluno)
 * - POST / DELETE /api/classes/teachers (gerencia professores da turma)
 *
 * Consolidada em um único arquivo para manter o projeto bem abaixo do limite
 * de 12 Serverless Functions do plano Hobby da Vercel.
 */
import { getQueryParam, readJsonBody, sendJson } from '../lib/http-helpers.js';
import { requireAuth, requireRole } from '../lib/auth.js';
import {
  addTeacherToClass,
  buildClassCsvReport,
  createClass,
  findClassByInviteCode,
  getClassDetails,
  joinClassByCode,
  listClassesForUser,
  regenerateInviteCode,
  removeTeacherFromClass
} from '../lib/classes.js';

function resolveAction(req) {
  const fromQuery = getQueryParam(req, 'action');
  if (fromQuery) return fromQuery;

  try {
    const pathname = new URL(req?.url || '/', 'http://localhost').pathname;
    const match = pathname.match(/^\/api\/classes\/([^/]+)\/?$/);
    return match ? match[1] : '';
  } catch {
    return '';
  }
}

async function handleIndex(req, res) {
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
}

async function handleDetail(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  const { user } = await requireAuth(req);
  const classId = getQueryParam(req, 'id');
  const detail = await getClassDetails(classId, user);
  return sendJson(res, 200, detail);
}

async function handleInvite(req, res) {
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
}

async function handleJoin(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  const { user } = await requireRole(req, 'student');
  const body = await readJsonBody(req);
  const result = await joinClassByCode(user.id, body?.inviteCode);
  return sendJson(res, 200, result);
}

async function handleTeachers(req, res) {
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
}

async function handleExport(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  const { user } = await requireRole(req, 'teacher');
  const classId = getQueryParam(req, 'id');
  const report = await buildClassCsvReport(classId, user);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${report.filename}"`);
  res.end(report.csv);
}

export default async function handler(req, res) {
  try {
    const action = resolveAction(req);
    if (!action) return await handleIndex(req, res);
    if (action === 'detail') return await handleDetail(req, res);
    if (action === 'invite') return await handleInvite(req, res);
    if (action === 'join') return await handleJoin(req, res);
    if (action === 'teachers') return await handleTeachers(req, res);
    if (action === 'export') return await handleExport(req, res);

    return sendJson(res, 404, { error: 'Endpoint de turmas não encontrado.' });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      error: err.message || 'Internal Server Error'
    });
  }
}
