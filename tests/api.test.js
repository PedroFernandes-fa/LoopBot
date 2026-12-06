/**
 * Testes de integração dos endpoints da API (/api/health, /api/worlds,
 * /api/players e /api/simulate), executando os handlers diretamente em memória.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

process.env.LOOPBOT_DATA_FILE = path.join(os.tmpdir(), `loopbot-api-test-${process.pid}.json`);

import healthHandler from '../api/health.js';
import worldsHandler from '../api/worlds.js';
import playersHandler from '../api/players.js';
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

test('GET /api/worlds retorna os 3 mundos com 3 fases cada', async () => {
  const res = await invokeHandler(worldsHandler, { method: 'GET' });
  assert.equal(res.status, 200);
  const worlds = res.json();
  assert.equal(worlds.length, 3);
  assert.equal(worlds[0].name, 'Mundo 1');
  assert.equal(worlds[0].levels.length, 3);
  assert.equal(worlds[2].theme, 'Repetir com condição');
});

test('Fluxo completo autenticado: aluno joga, professor lista e apaga progresso', async () => {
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

  const teacherReg = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Professora Maria',
      email: 'maria@loopbot.dev',
      role: 'teacher',
      password: 'LoopBot2@'
    }
  });
  assert.equal(teacherReg.status, 201);

  const listRes = await invokeHandler(playersHandler, {
    method: 'GET',
    cookie: teacherReg.cookie
  });
  assert.equal(listRes.status, 200);
  const list = listRes.json();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Pedro');
  assert.equal(list[0].totalStars, 3);

  const delAfter = await invokeHandler(playersHandler, {
    method: 'DELETE',
    cookie: teacherReg.cookie
  });
  assert.equal(delAfter.status, 204);
});
