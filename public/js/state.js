/**
 * Estado global compartilhado do frontend.
 * Armazena os mundos carregados, o usuário autenticado, turma selecionada,
 * convite pendente da URL, preferências de som e mundo/fase selecionados.
 */
export const state = {
  worlds: [],
  player: null,
  currentClassId: null,
  pendingInvite: null,
  soundOn: true,
  currentWorld: 0,
  currentLevel: 0,
  running: false
};

export function setPlayer(user) {
  state.player = user || null;
}

export function clearPlayer() {
  state.player = null;
  state.currentClassId = null;
}

export function setPendingInvite(invite) {
  state.pendingInvite = invite || null;
}

export function clearPendingInvite() {
  state.pendingInvite = null;
  if (typeof window !== 'undefined' && window.history && window.location.search.includes('convite=')) {
    const url = new URL(window.location.href);
    url.searchParams.delete('convite');
    window.history.replaceState({}, '', url.pathname + url.search);
  }
}

export function isAuthenticated() {
  return Boolean(state.player && state.player.id);
}

export function isTeacher() {
  return Boolean(state.player && state.player.role === 'teacher');
}

export function getRoleLabel(role) {
  return role === 'teacher' ? 'Professor' : 'Aluno';
}

export function getCurrentWorld() {
  return state.worlds[state.currentWorld];
}

export function getCurrentLevel() {
  const world = getCurrentWorld();
  return world ? world.levels[state.currentLevel] : null;
}
