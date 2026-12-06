/**
 * Testes unitários da camada de persistência Upstash Redis REST (lib/storage.js),
 * simulando as chamadas HTTP ["GET", ...] e ["SET", ...] via mock de fetch.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAllProgress,
  createUser,
  getStorageMode,
  listStudents,
  recordUserVictory
} from '../lib/storage.js';

test('Upstash Redis REST: cria usuário, salva, lê e limpa progresso corretamente', async () => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.UPSTASH_REDIS_REST_URL;
  const originalToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  const fakeRedis = new Map();
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://fake-upstash.example.com');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer secret-token');

    const [cmd, key, val] = JSON.parse(options.body);
    if (cmd === 'GET') {
      return {
        ok: true,
        status: 200,
        json: async () => ({ result: fakeRedis.get(key) ?? null })
      };
    }
    if (cmd === 'SET') {
      fakeRedis.set(key, val);
      return {
        ok: true,
        status: 200,
        json: async () => ({ result: 'OK' })
      };
    }
    throw new Error(`Unexpected Redis command: ${cmd}`);
  };

  process.env.UPSTASH_REDIS_REST_URL = 'https://fake-upstash.example.com/';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'secret-token';

  try {
    assert.equal(getStorageMode(), 'redis');

    const created = await createUser({
      name: 'Pedro',
      email: 'pedro@escola.com',
      role: 'student',
      passwordHash: 'hash-mock',
      passwordSalt: 'salt-mock'
    });
    assert.equal(created.name, 'Pedro');
    assert.equal(created.role, 'student');
    assert.equal(created.completedLevels, 0);

    const updated = await recordUserVictory(created.id, 0, 0, 3);
    assert.equal(updated.completedLevels, 1);
    assert.equal(updated.totalStars, 3);
    assert.equal(updated.lastLevel, 'Mundo 1 · Fase 1');

    const students = await listStudents();
    assert.equal(students.length, 1);
    assert.equal(students[0].completedLevels, 1);

    await clearAllProgress();
    const afterClear = await listStudents();
    assert.equal(afterClear.length, 1);
    assert.equal(afterClear[0].completedLevels, 0);
    assert.equal(afterClear[0].totalStars, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = originalUrl;
    if (originalToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = originalToken;
  }
});
