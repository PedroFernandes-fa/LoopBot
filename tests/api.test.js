/**
 * Testes de integração dos endpoints da API (/api/health, /api/worlds,
 * /api/players e /api/simulate), executando os handlers diretamente em memória.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';

import healthHandler from '../api/health.js';
import worldsHandler from '../api/worlds.js';
import playersHandler from '../api/players.js';
import simulateHandler from '../api/simulate.js';

async function invokeHandler(handler, { method = 'GET', body } = {}) {
  const payload = body !== undefined ? JSON.stringify(body) : '';
  const req = Readable.from(payload ? [Buffer.from(payload)] : []);
  req.method = method;

  const headers = {};
  let rawBody = '';
  const res = {
    statusCode: 200,
    setHeader(key, value) {
      headers[key.toLowerCase()] = value;
    },
    end(chunk = '') {
      rawBody += chunk;
    }
  };

  await handler(req, res);

  return {
    status: res.statusCode,
    headers,
    json: () => (rawBody ? JSON.parse(rawBody) : null)
  };
}

test('GET /api/health responde ok', async () => {
  const res = await invokeHandler(healthHandler, { method: 'GET' });
  assert.equal(res.status, 200);
  assert.equal(res.json().status, 'ok');
});

test('GET /api/worlds retorna os 3 mundos com 3 fases cada', async () => {
  const res = await invokeHandler(worldsHandler, { method: 'GET' });
  assert.equal(res.status, 200);
  const worlds = res.json();
  assert.equal(worlds.length, 3);
  assert.equal(worlds[0].name, 'Mundo 1');
  assert.equal(worlds[0].levels.length, 3);
  assert.equal(worlds[2].theme, 'Repetir com condição');
});

test('Fluxo completo: cria jogador, simula vitória, lista e apaga progresso', async () => {
  const delBefore = await invokeHandler(playersHandler, { method: 'DELETE' });
  assert.equal(delBefore.status, 204);

  const loginRes = await invokeHandler(playersHandler, {
    method: 'POST',
    body: { name: 'Pedro' }
  });
  assert.equal(loginRes.status, 200);
  const player = loginRes.json();
  assert.equal(player.name, 'Pedro');
  assert.equal(player.completedLevels, 0);

  const simRes = await invokeHandler(simulateHandler, {
    method: 'POST',
    body: {
      playerName: 'Pedro',
      worldIndex: 0,
      levelIndex: 0,
      blocks: [
        { id: '1', type: 'lb_andar', body: [] },
        { id: '2', type: 'lb_andar', body: [] },
        { id: '3', type: 'lb_andar', body: [] }
      ]
    }
  });
  assert.equal(simRes.status, 200);
  const sim = simRes.json();
  assert.equal(sim.status, 'VICTORY');
  assert.equal(sim.stars, 3);
  assert.equal(sim.player.completedLevels, 1);
  assert.equal(sim.player.totalStars, 3);

  const listRes = await invokeHandler(playersHandler, { method: 'GET' });
  assert.equal(listRes.status, 200);
  const players = listRes.json();
  assert.equal(players.length, 1);
  assert.equal(players[0].lastLevel, 'Mundo 1 · Fase 1');

  const delAfter = await invokeHandler(playersHandler, { method: 'DELETE' });
  assert.equal(delAfter.status, 204);

  const listEmpty = (await invokeHandler(playersHandler, { method: 'GET' })).json();
  assert.equal(listEmpty.length, 0);
});
