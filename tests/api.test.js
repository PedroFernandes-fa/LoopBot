/**
 * Testes de integração dos endpoints da API (/api/health, /api/worlds,
 * /api/auth e /api/simulate), executando os handlers diretamente em memória.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

process.env.LOOPBOT_DATA_FILE = path.join(os.tmpdir(), `loopbot-api-test-${process.pid}.json`);

import healthHandler from '../api/health.js';
import worldsHandler from '../api/worlds.js';
import simulateHandler from '../api/simulate.js';
import authHandler from '../api/auth.js';
import { resetAllUsers } from '../lib/storage.js';

async function invokeHandler(handler, { method = 'GET', url = '/', body, cookie } = {}) {
  const payload = body !== undefined ? JSON.stringify(body) : '';
  const req = Readable.from(payload ? [Buffer.from(payload)] : []);
  req.method = method;
  req.url = url;
  req.headers = {};
  if (cookie) {
    req.headers.cookie = cookie;
  }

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

  const setCookieHeader = headers['set-cookie'] || '';
  const cookiePair = setCookieHeader ? setCookieHeader.split(';')[0] : '';

  return {
    status: res.statusCode,
    headers,
    cookie: cookiePair,
    json: () => (rawBody ? JSON.parse(rawBody) : null)
  };
}

test('GET /api/health responde ok', async () => {
  const res = await invokeHandler(healthHandler, { method: 'GET' });
  assert.equal(res.status, 200);
  assert.equal(res.json().status, 'ok');
});

test('GET /api/worlds retorna os 5 mundos (3 fases no Mundo 1 e 5 fases nos Mundos 2-5)', async () => {
  const res = await invokeHandler(worldsHandler, { method: 'GET' });
  assert.equal(res.status, 200);
  const worlds = res.json();
  assert.equal(worlds.length, 5);
  assert.equal(worlds[0].name, 'Mundo 1');
  assert.equal(worlds[0].levels.length, 3);
  assert.equal(worlds[1].levels.length, 5);
  assert.equal(worlds[2].levels.length, 5);
  assert.equal(worlds[3].levels.length, 5);
  assert.equal(worlds[4].levels.length, 5);
  assert.match(worlds[1].theme, /for/i);
  assert.match(worlds[2].theme, /while/i);
  assert.match(worlds[3].theme, /do-while/i);
  assert.match(worlds[4].theme, /aninhados/i);
});

test('Fluxo completo autenticado: aluno cadastra, simula vitória e recupera progresso em /api/auth/me', async () => {
  await resetAllUsers();

  const studentReg = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Pedro',
      email: 'pedro@loopbot.dev',
      role: 'student',
      password: 'LoopBot1!'
    }
  });
  assert.equal(studentReg.status, 201);
  assert.equal(studentReg.json().user.completedLevels, 0);

  const simRes = await invokeHandler(simulateHandler, {
    method: 'POST',
    cookie: studentReg.cookie,
    body: {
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

  const meRes = await invokeHandler(authHandler, {
    method: 'GET',
    url: '/api/auth/me',
    cookie: studentReg.cookie
  });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.json().user.name, 'Pedro');
  assert.equal(meRes.json().user.totalStars, 3);

  // Aluno NÃO recebe bestSolution em /api/worlds
  const studentWorlds = await invokeHandler(worldsHandler, {
    method: 'GET',
    cookie: studentReg.cookie
  });
  assert.equal(studentWorlds.status, 200);
  assert.equal(studentWorlds.json()[0].levels[0].bestSolution, undefined);

  // Professor RECEBE bestSolution em /api/worlds
  const teacherReg = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Prof. Carla',
      email: 'carla@loopbot.dev',
      role: 'teacher',
      password: 'LoopBot2@'
    }
  });
  const teacherWorlds = await invokeHandler(worldsHandler, {
    method: 'GET',
    cookie: teacherReg.cookie
  });
  assert.equal(teacherWorlds.status, 200);
  assert.ok(Array.isArray(teacherWorlds.json()[0].levels[0].bestSolution));
  assert.equal(teacherWorlds.json()[0].levels[0].bestSolution.length, 3);
});
