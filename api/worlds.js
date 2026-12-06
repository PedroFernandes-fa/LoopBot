/**
 * Endpoint GET /api/worlds
 * Retorna o catálogo completo de mundos, cenas introdutórias e fases do LoopBot.
 * Inclui o campo `bestSolution` de cada fase apenas quando o usuário autenticado
 * possui perfil de Professor ("teacher").
 */
import { sendJson } from '../lib/http-helpers.js';
import { getSessionFromRequest } from '../lib/auth.js';
import { WORLDS } from '../lib/worlds-catalog.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  const session = getSessionFromRequest(req);
  const includeSolutions = Boolean(session && session.role === 'teacher');

  if (includeSolutions) {
    return sendJson(res, 200, WORLDS);
  }

  const sanitized = WORLDS.map((world) => ({
    ...world,
    levels: world.levels.map(({ bestSolution: _hidden, ...level }) => level)
  }));

  return sendJson(res, 200, sanitized);
}
