/**
 * Estado global compartilhado do frontend.
 * Armazena os mundos carregados, o usuário autenticado, preferências de som
 * e o mundo/fase selecionados.
 */
export const state = {
  worlds: [],
  player: null,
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
