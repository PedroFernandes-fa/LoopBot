/**
 * Endpoint /api/players
 * Gerencia os alunos e o progresso salvo no servidor:
 * - GET: lista todos os alunos (usado na Área do Professor)
 * - POST: cria ou recupera um aluno pelo nome ao iniciar o jogo
 * - DELETE: apaga todo o progresso salvo
 */
import { readJsonBody, sendJson, sendNoContent } from '../lib/http-helpers.js';
import { clearAllPlayers, listPlayers, loginOrCreatePlayer } from '../lib/storage.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const players = await listPlayers();
      return sendJson(res, 200, players);
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const player = await loginOrCreatePlayer(body?.name);
      return sendJson(res, 200, player);
    }

    if (req.method === 'DELETE') {
      await clearAllPlayers();
      return sendNoContent(res);
    }

    return sendJson(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, { error: err.message || 'Internal Server Error' });
  }
}
