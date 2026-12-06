/**
 * Endpoint POST /api/simulate
 * Recebe a árvore de blocos montada no Blockly, executa a simulação do robô
 * no servidor e, em caso de vitória, salva as estrelas do usuário autenticado.
 */
import { readJsonBody, sendJson } from '../lib/http-helpers.js';
import { requireAuth } from '../lib/auth.js';
import { simulateProgram } from '../lib/simulator.js';
import { recordUserVictory } from '../lib/storage.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  try {
    const { user } = await requireAuth(req);
    const body = await readJsonBody(req);
    const worldIndex = Number(body?.worldIndex);
    const levelIndex = Number(body?.levelIndex);
    const blocks = Array.isArray(body?.blocks) ? body.blocks : [];

    const result = simulateProgram({ worldIndex, levelIndex, blocks });

    if (result.status === 'VICTORY') {
      const { newBadges, ...player } = await recordUserVictory(
        user.id,
        worldIndex,
        levelIndex,
        result.stars,
        { usedHint: Boolean(body?.usedHint) }
      );
      result.player = player;
      result.newBadges = newBadges;
    }

    return sendJson(res, 200, result);
  } catch (err) {
    return sendJson(res, err.statusCode || 500, { error: err.message || 'Internal Server Error' });
  }
}
