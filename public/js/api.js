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

  async register({ name, email, password, role, inviteCode }) {
    const payload = { name, email, password, role };
    if (inviteCode) {
      payload.inviteCode = inviteCode;
    }
    return requestJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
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
  },

  listClasses() {
    return requestJson('/api/classes');
  },

  async createClass(name) {
    const data = await requestJson('/api/classes', {
      method: 'POST',
      body: JSON.stringify({ name })
    });
    return data.class;
  },

  getClassDetail(classId) {
    return requestJson(`/api/classes/detail?id=${encodeURIComponent(classId)}`);
  },

  async lookupInvite(code) {
    const data = await requestJson(`/api/classes/invite?code=${encodeURIComponent(code)}`);
    return data.invite;
  },

  async regenerateInvite(classId) {
    const data = await requestJson('/api/classes/invite', {
      method: 'POST',
      body: JSON.stringify({ classId })
    });
    return data.class;
  },

  joinClass(inviteCode) {
    return requestJson('/api/classes/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCode })
    });
  },

  async addClassTeacher(classId, email) {
    const data = await requestJson('/api/classes/teachers', {
      method: 'POST',
      body: JSON.stringify({ classId, email })
    });
    return data.class;
  },

  async removeClassTeacher(classId, teacherId) {
    const data = await requestJson('/api/classes/teachers', {
      method: 'DELETE',
      body: JSON.stringify({ classId, teacherId })
    });
    return data.class;
  }
};
