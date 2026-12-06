/**
 * Camada de persistência de usuários (alunos e professores) e progresso.
 * Escolhe automaticamente o armazenamento conforme o ambiente:
 * 1. Upstash Redis (via API REST) quando as variáveis de ambiente estão configuradas na Vercel;
 * 2. Memória temporária na Vercel se nenhum Redis estiver conectado;
 * 3. Arquivo local JSON (./data/users.json) durante o desenvolvimento no PC.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { TOTAL_LEVELS, getWorld } from './worlds-catalog.js';
import { evaluateUserBadges, getBadgesForUser } from './badges.js';
import { createHttpError } from './http-helpers.js';

const REDIS_KEY = 'loopbot:users:v1';
function getLocalDataFile() {
  return process.env.LOOPBOT_DATA_FILE || path.join(process.cwd(), 'data', 'users.json');
}

let memoryStore = { users: {}, classes: {} };

function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

function isServerlessReadonlyEnv() {
  return Boolean(process.env.VERCEL);
}

export function normalizeName(rawName) {
  if (typeof rawName !== 'string') return '';
  return rawName.replace(/[<>&]/g, '').trim().slice(0, 50);
}

export function normalizeEmail(rawEmail) {
  if (typeof rawEmail !== 'string') return '';
  return rawEmail.trim().toLowerCase();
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

function normalizeStore(parsed) {
  return {
    users: parsed && parsed.users ? parsed.users : {},
    classes: parsed && parsed.classes ? parsed.classes : {}
  };
}

export async function readStore() {
  const redis = getRedisConfig();
  if (redis) {
    const payload = await runRedisCommand(redis, ['GET', REDIS_KEY]);
    if (!payload.result) return { users: {}, classes: {} };
    const parsed = typeof payload.result === 'string' ? JSON.parse(payload.result) : payload.result;
    return normalizeStore(parsed);
  }

  if (isServerlessReadonlyEnv()) {
    return normalizeStore(memoryStore);
  }

  try {
    const raw = await fs.readFile(getLocalDataFile(), 'utf8');
    return normalizeStore(JSON.parse(raw));
  } catch (err) {
    if (err.code === 'ENOENT') return { users: {}, classes: {} };
    throw err;
  }
}

export async function writeStore(store) {
  const normalized = normalizeStore(store);
  const redis = getRedisConfig();
  if (redis) {
    await runRedisCommand(redis, ['SET', REDIS_KEY, JSON.stringify(normalized)]);
    return;
  }

  if (isServerlessReadonlyEnv()) {
    memoryStore = normalized;
    return;
  }

  const dataFile = getLocalDataFile();
  await fs.mkdir(path.dirname(dataFile), { recursive: true });
  await fs.writeFile(dataFile, JSON.stringify(normalized, null, 2), 'utf8');
}

export function toPublicUser(user) {
  if (!user) return null;
  const progress = user.progress || {};
  const values = Object.values(progress);
  const totalStars = values.reduce((acc, v) => acc + v, 0);
  const badges = getBadgesForUser(user);
  const badgeCount = badges.filter((b) => b.unlocked).length;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    classId: user.role === 'student' ? (user.classId || null) : null,
    createdAt: user.createdAt,
    lastLevel: user.lastLevel || '',
    progress,
    completedLevels: Object.keys(progress).length,
    totalLevels: TOTAL_LEVELS,
    totalStars,
    maxStars: TOTAL_LEVELS * 3,
    badges,
    badgeCount
  };
}

export async function createUser({ name, email, role, passwordHash, passwordSalt, classId = null }) {
  const normalizedName = normalizeName(name);
  const normalizedEmail = normalizeEmail(email);

  const store = await readStore();
  const exists = Object.values(store.users).some((u) => u.email === normalizedEmail);
  if (exists) {
    throw createHttpError(409, 'Já existe uma conta cadastrada com este e-mail.');
  }

  const user = {
    id: crypto.randomUUID(),
    name: normalizedName,
    email: normalizedEmail,
    role,
    classId: role === 'student' ? (classId || null) : null,
    passwordHash,
    passwordSalt,
    createdAt: new Date().toISOString(),
    lastLevel: '',
    progress: {},
    stats: { noHintLevels: [] },
    badges: {}
  };

  store.users[user.id] = user;
  await writeStore(store);
  return toPublicUser(user);
}

export async function findUserByEmail(rawEmail) {
  const normalizedEmail = normalizeEmail(rawEmail);
  if (!normalizedEmail) return null;
  const store = await readStore();
  return Object.values(store.users).find((u) => u.email === normalizedEmail) || null;
}

export async function findUserById(userId) {
  if (!userId) return null;
  const store = await readStore();
  const user = store.users[userId];
  return user ? toPublicUser(user) : null;
}

export async function recordUserVictory(userId, worldIndex, levelIndex, stars, { usedHint = false } = {}) {
  const world = getWorld(worldIndex);
  const store = await readStore();
  const user = store.users[userId];
  if (!user) {
    throw createHttpError(404, 'Usuário não encontrado.');
  }
  const key = `${worldIndex}-${levelIndex}`;
  const prevStars = user.progress[key] || 0;
  user.progress[key] = Math.max(prevStars, stars);
  user.lastLevel = `${world ? world.name : `Mundo ${worldIndex + 1}`} · Fase ${levelIndex + 1}`;

  if (!user.stats || typeof user.stats !== 'object') {
    user.stats = { noHintLevels: [] };
  }
  if (!Array.isArray(user.stats.noHintLevels)) {
    user.stats.noHintLevels = [];
  }
  if (!usedHint && !user.stats.noHintLevels.includes(key)) {
    user.stats.noHintLevels.push(key);
  }

  const { badgesMap, newlyUnlocked } = evaluateUserBadges(user);
  user.badges = badgesMap;

  await writeStore(store);
  return {
    ...toPublicUser(user),
    newBadges: newlyUnlocked
  };
}

export async function listStudents() {
  const store = await readStore();
  return Object.values(store.users)
    .filter((u) => u.role === 'student')
    .map((u) => toPublicUser(u))
    .sort((a, b) => b.totalStars - a.totalStars || a.name.localeCompare(b.name, 'pt-BR'));
}

export async function clearAllProgress() {
  const store = await readStore();
  for (const user of Object.values(store.users)) {
    user.progress = {};
    user.lastLevel = '';
    user.stats = { noHintLevels: [] };
    user.badges = {};
  }
  await writeStore(store);
}

export async function resetAllUsers() {
  await writeStore({ users: {}, classes: {} });
}

export function getStorageMode() {
  if (getRedisConfig()) return 'redis';
  if (isServerlessReadonlyEnv()) return 'memory';
  return 'file';
}
