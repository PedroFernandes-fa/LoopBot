/**
 * Estado global compartilhado do frontend.
 * Armazena os mundos carregados, o jogador atual, preferências de som,
 * mundo/fase selecionados e helpers para lembrar o último nome digitado.
 */
const LAST_PLAYER_KEY = 'loopbot_last_player';

export const state = {
  worlds: [],
  player: {
    name: 'Aluno',
    lastLevel: '',
    progress: {},
    completedLevels: 0,
    totalLevels: 9,
    totalStars: 0,
    maxStars: 27
  },
  soundOn: true,
  currentWorld: 0,
  currentLevel: 0,
  running: false
};

export function loadLastPlayerName() {
  try {
    return localStorage.getItem(LAST_PLAYER_KEY) || '';
  } catch {
    return '';
  }
}

export function saveLastPlayerName(name) {
  try {
    localStorage.setItem(LAST_PLAYER_KEY, name);
  } catch {
    // Ignore storage errors
  }
}

export function getCurrentWorld() {
  return state.worlds[state.currentWorld];
}

export function getCurrentLevel() {
  const world = getCurrentWorld();
  return world ? world.levels[state.currentLevel] : null;
}
