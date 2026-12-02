/**
 * Cliente HTTP do frontend para comunicação com as APIs do backend (/api/*).
 * Também mantém um cache sincronizado no localStorage para evitar perda
 * de progresso caso o servidor esteja sem banco externo conectado.
 */
const LOCAL_DB_KEY = 'loopbot_players_cache_v1';

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  if (!response.ok) {
    throw new Error(`Erro HTTP ${response.status} em ${url}`);
  }
  if (response.status === 204) {
    return null;
  }
  return response.json();
}

function readLocalPlayers() {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalPlayers(map) {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function mergePlayer(serverPlayer, localPlayer) {
  if (!localPlayer) return serverPlayer;
  const mergedProgress = { ...(localPlayer.progress || {}) };
  for (const [k, v] of Object.entries(serverPlayer.progress || {})) {
    mergedProgress[k] = Math.max(mergedProgress[k] || 0, v);
  }
  const totalLevels = serverPlayer.totalLevels || localPlayer.totalLevels || 9;
  const values = Object.values(mergedProgress);
  return {
    name: serverPlayer.name,
    lastLevel: serverPlayer.lastLevel || localPlayer.lastLevel || '',
    progress: mergedProgress,
    completedLevels: Object.keys(mergedProgress).length,
    totalLevels,
    totalStars: values.reduce((a, b) => a + b, 0),
    maxStars: totalLevels * 3
  };
}

function cachePlayer(player) {
  if (!player || !player.name) return;
  const map = readLocalPlayers();
  map[player.name] = mergePlayer(player, map[player.name]);
  writeLocalPlayers(map);
  return map[player.name];
}

export const api = {
  getHealth() {
    return requestJson('/api/health');
  },

  getWorlds() {
    return requestJson('/api/worlds');
  },

  async loginPlayer(name) {
    const serverPlayer = await requestJson('/api/players', {
      method: 'POST',
      body: JSON.stringify({ name })
    });
    return cachePlayer(serverPlayer);
  },

  async listPlayers() {
    const serverPlayers = await requestJson('/api/players');
    const localMap = readLocalPlayers();
    const mergedMap = { ...localMap };

    for (const p of serverPlayers) {
      mergedMap[p.name] = mergePlayer(p, mergedMap[p.name]);
    }
    writeLocalPlayers(mergedMap);
    return Object.values(mergedMap);
  },

  async clearAllProgress() {
    await requestJson('/api/players', { method: 'DELETE' });
    writeLocalPlayers({});
  },

  async simulateProgram(payload) {
    const result = await requestJson('/api/simulate', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (result.status === 'VICTORY' && result.player) {
      result.player = cachePlayer(result.player);
    }
    return result;
  }
};
