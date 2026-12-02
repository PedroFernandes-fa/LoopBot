/**
 * Endpoint POST /api/simulate
 * Recebe a árvore de blocos montada no Blockly, executa a simulação do robô
 * no servidor e, em caso de vitória, salva as estrelas do aluno no armazenamento.
 */
import { readJsonBody, sendJson } from '../lib/http-helpers.js';
import { simulateProgram } from '../lib/simulator.js';
import { recordPlayerVictory } from '../lib/storage.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  try {
    const body = await readJsonBody(req);
    const worldIndex = Number(body?.worldIndex);
    const levelIndex = Number(body?.levelIndex);
    const blocks = Array.isArray(body?.blocks) ? body.blocks : [];

    const result = simulateProgram({ worldIndex, levelIndex, blocks });

    if (result.status === 'VICTORY') {
      result.player = await recordPlayerVictory(
        body?.playerName,
        worldIndex,
        levelIndex,
        result.stars
      );
    }

    return sendJson(res, 200, result);
  } catch (err) {
    return sendJson(res, err.statusCode || 500, { error: err.message || 'Internal Server Error' });
  }
}
