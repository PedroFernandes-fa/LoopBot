/**
 * Camada de persistência de alunos e progresso.
 * Escolhe automaticamente o armazenamento conforme o ambiente:
 * 1. Upstash Redis (via API REST) quando as variáveis de ambiente estão configuradas na Vercel;
 * 2. Memória temporária na Vercel se nenhum Redis estiver conectado;
 * 3. Arquivo local JSON (./data/players.json) durante o desenvolvimento no PC.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { TOTAL_LEVELS, getWorld } from './worlds-catalog.js';

const DEFAULT_PLAYER_NAME = 'Aluno';
const REDIS_KEY = 'loopbot:players:v1';
const LOCAL_DATA_FILE = path.join(process.cwd(), 'data', 'players.json');

let memoryStore = {};

function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

function isServerlessReadonlyEnv() {
  return Boolean(process.env.VERCEL);
}

export function normalizePlayerName(rawName) {
  if (typeof rawName !== 'string') return DEFAULT_PLAYER_NAME;
  const sanitized = rawName.replace(/[<>&]/g, '').trim();
  if (!sanitized) return DEFAULT_PLAYER_NAME;
  return sanitized.slice(0, 30);
}

async function runRedisCommand(redis, commandArgs) {
  const res = await fetch(redis.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${redis.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(commandArgs)
  });
  if (!res.ok) {
    throw new Error(`Erro ao comunicar com Redis (${res.status})`);
  }
  return res.json();
}

async function readStore() {
  const redis = getRedisConfig();
  if (redis) {
    const payload = await runRedisCommand(redis, ['GET', REDIS_KEY]);
    if (!payload.result) return {};
    return typeof payload.result === 'string' ? JSON.parse(payload.result) : payload.result;
  }

  if (isServerlessReadonlyEnv()) {
    return memoryStore;
  }

  try {
    const raw = await fs.readFile(LOCAL_DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === 'ENOENT') return {};
    throw err;
  }
}

async function writeStore(store) {
  const redis = getRedisConfig();
  if (redis) {
    await runRedisCommand(redis, ['SET', REDIS_KEY, JSON.stringify(store)]);
    return;
  }

  if (isServerlessReadonlyEnv()) {
    memoryStore = store;
    return;
  }

  await fs.mkdir(path.dirname(LOCAL_DATA_FILE), { recursive: true });
  await fs.writeFile(LOCAL_DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function toSummary(name, entry) {
  const progress = entry?.progress || {};
  const values = Object.values(progress);
  const totalStars = values.reduce((acc, v) => acc + v, 0);
  return {
    name,
    lastLevel: entry?.lastLevel || '',
    progress,
    completedLevels: Object.keys(progress).length,
    totalLevels: TOTAL_LEVELS,
    totalStars,
    maxStars: TOTAL_LEVELS * 3
  };
}

export async function loginOrCreatePlayer(rawName) {
  const name = normalizePlayerName(rawName);
  const store = await readStore();
  if (!store[name]) {
    store[name] = { lastLevel: '', progress: {} };
    await writeStore(store);
  }
  return toSummary(name, store[name]);
}

export async function recordPlayerVictory(rawName, worldIndex, levelIndex, stars) {
  const world = getWorld(worldIndex);
  const name = normalizePlayerName(rawName);
  const store = await readStore();
  if (!store[name]) {
    store[name] = { lastLevel: '', progress: {} };
  }
  const key = `${worldIndex}-${levelIndex}`;
  const prevStars = store[name].progress[key] || 0;
  store[name].progress[key] = Math.max(prevStars, stars);
  store[name].lastLevel = `${world ? world.name : `Mundo ${worldIndex + 1}`} · Fase ${levelIndex + 1}`;
  await writeStore(store);
  return toSummary(name, store[name]);
}

export async function listPlayers() {
  const store = await readStore();
  return Object.entries(store).map(([name, entry]) => toSummary(name, entry));
}

export async function clearAllPlayers() {
  await writeStore({});
}

export function getStorageMode() {
  if (getRedisConfig()) return 'redis';
  if (isServerlessReadonlyEnv()) return 'memory';
  return 'file';
}
