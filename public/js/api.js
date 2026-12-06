/**
 * Cliente HTTP do frontend para comunicação com as APIs do backend (/api/*).
 * Envia o cookie de sessão HttpOnly automaticamente via credentials: 'same-origin'.
 */
async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });

  if (response.status === 204) {
    return null;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const err = new Error(data?.error || `Erro HTTP ${response.status} em ${url}`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  getHealth() {
    return requestJson('/api/health');
  },

  getWorlds() {
    return requestJson('/api/worlds');
  },

  async register({ name, email, password, role }) {
    const data = await requestJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role })
    });
    return data.user;
  },

  async login({ email, password }) {
    const data = await requestJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    return data.user;
  },

  logout() {
    return requestJson('/api/auth/logout', { method: 'POST' });
  },

  async me() {
    const data = await requestJson('/api/auth/me');
    return data.user;
  },

  listPlayers() {
    return requestJson('/api/players');
  },

  clearAllProgress() {
    return requestJson('/api/players', { method: 'DELETE' });
  },

  simulateProgram(payload) {
    return requestJson('/api/simulate', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }
};
