/**
 * Testes unitários da camada de persistência Upstash Redis REST (lib/storage.js),
 * simulando as chamadas HTTP ["GET", ...] e ["SET", ...] via mock de fetch.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAllPlayers,
  getStorageMode,
  listPlayers,
  loginOrCreatePlayer,
  recordPlayerVictory
} from '../lib/storage.js';

test('Upstash Redis REST: salva, lê e limpa progresso corretamente', async () => {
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

    const created = await loginOrCreatePlayer('Pedro');
    assert.equal(created.name, 'Pedro');
    assert.equal(created.completedLevels, 0);

    const updated = await recordPlayerVictory('Pedro', 0, 0, 3);
    assert.equal(updated.completedLevels, 1);
    assert.equal(updated.totalStars, 3);
    assert.equal(updated.lastLevel, 'Mundo 1 · Fase 1');

    const players = await listPlayers();
    assert.equal(players.length, 1);
    assert.equal(players[0].completedLevels, 1);

    await clearAllPlayers();
    const empty = await listPlayers();
    assert.equal(empty.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = originalUrl;
    if (originalToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = originalToken;
  }
});
