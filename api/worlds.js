/**
 * Endpoint GET /api/worlds
 * Retorna o catálogo completo de mundos, cenas introdutórias e fases do LoopBot.
 */
import { sendJson } from '../lib/http-helpers.js';
import { WORLDS } from '../lib/worlds-catalog.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }
  return sendJson(res, 200, WORLDS);
}
