/**
 * Testes unitários e de integração do Sistema de Medalhas (lib/badges.js + /api/simulate).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

process.env.LOOPBOT_DATA_FILE = path.join(os.tmpdir(), `loopbot-badges-test-${process.pid}.json`);

import { resetAllUsers } from '../lib/storage.js';
import { WORLDS } from '../lib/worlds-catalog.js';
import authHandler from '../api/auth.js';
import simulateHandler from '../api/simulate.js';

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

test('Desbloqueia first_win, world_1, perfect_world e no_hint_5 sem duplicar newBadges', async () => {
  await resetAllUsers();

  const reg = await invokeHandler(authHandler, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Bia',
      email: 'bia@loopbot.dev',
      role: 'student',
      password: 'LoopBot1!'
    }
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.json().user.badgeCount, 0);

  // Fase 1-1 sem dica -> desbloqueia first_win
  const win1 = await invokeHandler(simulateHandler, {
    method: 'POST',
    cookie: reg.cookie,
    body: {
      worldIndex: 0,
      levelIndex: 0,
      blocks: WORLDS[0].levels[0].bestSolution,
      usedHint: false
    }
  });
  assert.equal(win1.status, 200);
  assert.deepEqual(
    win1.json().newBadges.map((b) => b.id),
    ['first_win']
  );

  // Repetir a mesma Fase 1-1 não dispara newBadges novamente nem duplica no_hint_5
  const repeatWin = await invokeHandler(simulateHandler, {
    method: 'POST',
    cookie: reg.cookie,
    body: {
      worldIndex: 0,
      levelIndex: 0,
      blocks: WORLDS[0].levels[0].bestSolution,
      usedHint: false
    }
  });
  assert.equal(repeatWin.json().newBadges.length, 0);

  // Conclui Fases 1-2 e 1-3 com 3 estrelas -> desbloqueia world_1 e perfect_world
  await invokeHandler(simulateHandler, {
    method: 'POST',
    cookie: reg.cookie,
    body: {
      worldIndex: 0,
      levelIndex: 1,
      blocks: WORLDS[0].levels[1].bestSolution,
      usedHint: false
    }
  });
  const win3 = await invokeHandler(simulateHandler, {
    method: 'POST',
    cookie: reg.cookie,
    body: {
      worldIndex: 0,
      levelIndex: 2,
      blocks: WORLDS[0].levels[2].bestSolution,
      usedHint: false
    }
  });
  const unlockedIds3 = win3.json().newBadges.map((b) => b.id).sort();
  assert.deepEqual(unlockedIds3, ['perfect_world', 'world_1']);

  // Conclui Fase 2-1 COM dica (não conta para no_hint_5)
  const win4Hint = await invokeHandler(simulateHandler, {
    method: 'POST',
    cookie: reg.cookie,
    body: {
      worldIndex: 1,
      levelIndex: 0,
      blocks: WORLDS[1].levels[0].bestSolution,
      usedHint: true
    }
  });
  assert.equal(win4Hint.json().newBadges.length, 0);

  // Conclui Fases 2-2 e 2-3 SEM dica -> atinge 5 fases distintas sem dica e desbloqueia no_hint_5
  await invokeHandler(simulateHandler, {
    method: 'POST',
    cookie: reg.cookie,
    body: {
      worldIndex: 1,
      levelIndex: 1,
      blocks: WORLDS[1].levels[1].bestSolution,
      usedHint: false
    }
  });
  const win5NoHint = await invokeHandler(simulateHandler, {
    method: 'POST',
    cookie: reg.cookie,
    body: {
      worldIndex: 1,
      levelIndex: 2,
      blocks: WORLDS[1].levels[2].bestSolution,
      usedHint: false
    }
  });
  assert.deepEqual(
    win5NoHint.json().newBadges.map((b) => b.id),
    ['no_hint_5']
  );
  assert.equal(win5NoHint.json().player.badgeCount, 4);
});
