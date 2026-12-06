/**
 * Ponto de entrada (bootstrap) do frontend do LoopBot.
 * Inicializa todos os módulos (navegação, autenticação, som, vídeo, jogo e professor),
 * restaura a sessão existente via /api/auth/me e carrega os mundos da API.
 */
import { api } from './api.js';
import { isAuthenticated, isTeacher, setPlayer, state } from './state.js';
import { initSoundToggle } from './sound.js';
import { go, initNavigation, registerNavigationHooks } from './navigation.js';
import { renderWorlds } from './worlds.js';
import { openVideo, stopVideo, initVideoControls } from './video.js';
import { resizeWorkspace } from './blockly-setup.js';
import { openLevel, drawPieces, initGameControls } from './game.js';
import { renderProfessor, initProfessorControls } from './professor.js';
import { initAuthControls, syncAuthUI } from './auth.js';

function handleSelectLevel(worldIndex, levelIndex) {
  state.currentWorld = worldIndex;
  state.currentLevel = levelIndex;
  if (levelIndex === 0) {
    openVideo();
  } else {
    openLevel();
  }
}

async function ensureWorldsLoaded() {
  if (state.worlds.length) return;
  try {
    state.worlds = await api.getWorlds();
  } catch (err) {
    console.error('Erro ao carregar mundos:', err);
  }
}

async function enterAfterAuth(user) {
  await ensureWorldsLoaded();
  if (user.role === 'teacher') {
    go('professor');
  } else {
    go('mundos');
  }
}

async function bootstrap() {
  initNavigation();
  initSoundToggle();
  initVideoControls(openLevel);
  initGameControls(openVideo);
  initProfessorControls();

  registerNavigationHooks({
    canEnter(screenId) {
      if (screenId === 'inicio') return true;
      if (!isAuthenticated()) return 'inicio';
      if (screenId === 'professor' && !isTeacher()) return 'mundos';
      return true;
    },
    onLeaveVideo: stopVideo,
    onEnterWorlds: () => renderWorlds(handleSelectLevel),
    onEnterProfessor: renderProfessor,
    onEnterLevel: () => {
      resizeWorkspace();
      drawPieces();
    }
  });

  initAuthControls({ onAuthSuccess: enterAfterAuth });
  syncAuthUI();

  await ensureWorldsLoaded();

  try {
    const user = await api.me();
    setPlayer(user);
    syncAuthUI();
    await enterAfterAuth(user);
  } catch {
    // Sem sessão ativa — permanece na tela de login/cadastro
    syncAuthUI();
  }
}

bootstrap();
