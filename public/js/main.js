/**
 * Ponto de entrada (bootstrap) do frontend do LoopBot.
 * Inicializa todos os módulos (navegação, autenticação, turmas, som, vídeo, jogo e professor),
 * detecta links de convite (?convite=CODIGO), restaura a sessão via /api/auth/me
 * e carrega os mundos da API.
 */
import { api } from './api.js';
import {
  clearPendingInvite,
  isAuthenticated,
  isTeacher,
  setPendingInvite,
  setPlayer,
  state
} from './state.js';
import { initSoundToggle } from './sound.js';
import { go, initNavigation, registerNavigationHooks } from './navigation.js';
import { renderWorlds } from './worlds.js';
import { openVideo, stopVideo, initVideoControls } from './video.js';
import { resizeWorkspace } from './blockly-setup.js';
import { openLevel, drawPieces, initGameControls } from './game.js';
import { initAuthControls, syncAuthUI } from './auth.js';
import {
  initClassControls,
  openClassScreen,
  renderClassDetail,
  renderStudentClassBar,
  renderTeacherClasses
} from './classes.js';
import { initProfileControls, renderProfile } from './profile.js';

function handleSelectLevel(worldIndex, levelIndex) {
  state.currentWorld = worldIndex;
  state.currentLevel = levelIndex;
  if (levelIndex === 0) {
    openVideo();
  } else {
    openLevel();
  }
}

async function ensureWorldsLoaded({ force = false } = {}) {
  if (state.worlds.length && !force) return;
  try {
    state.worlds = await api.getWorlds();
  } catch (err) {
    console.error('Erro ao carregar mundos:', err);
  }
}

async function loadInviteFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const code = (params.get('convite') || '').trim();
  if (!code) return null;

  try {
    const invite = await api.lookupInvite(code);
    setPendingInvite(invite);
    return invite;
  } catch (err) {
    console.warn('Convite inválido na URL:', err.message);
    clearPendingInvite();
    return null;
  }
}

async function enterAfterAuth(user, { joinedClass } = {}) {
  await ensureWorldsLoaded({ force: true });

  if (joinedClass) {
    openClassScreen(joinedClass.id);
    return;
  }

  // Se havia um convite pendente na URL e o usuário entrou como aluno, tenta vincular automaticamente
  if (state.pendingInvite && user.role === 'student') {
    const inviteCode = state.pendingInvite.inviteCode;
    clearPendingInvite();
    try {
      const result = await api.joinClass(inviteCode);
      setPlayer(result.user);
      syncAuthUI();
      openClassScreen(result.joinedClass.id);
      return;
    } catch (err) {
      console.warn('Não foi possível vincular automaticamente à turma:', err.message);
    }
  }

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
  initClassControls();
  initProfileControls();

  registerNavigationHooks({
    canEnter(screenId) {
      if (screenId === 'inicio') return true;
      if (!isAuthenticated()) return 'inicio';
      if (screenId === 'professor' && !isTeacher()) return 'mundos';
      return true;
    },
    onLeaveVideo: stopVideo,
    onEnterWorlds: () => {
      renderWorlds(handleSelectLevel);
      renderStudentClassBar();
    },
    onEnterProfessor: renderTeacherClasses,
    onEnterTurma: renderClassDetail,
    onEnterPerfil: renderProfile,
    onEnterLevel: () => {
      resizeWorkspace();
      drawPieces();
    }
  });

  initAuthControls({ onAuthSuccess: enterAfterAuth });

  await Promise.all([ensureWorldsLoaded(), loadInviteFromUrl()]);
  syncAuthUI();

  try {
    const user = await api.me();
    setPlayer(user);
    syncAuthUI();
    await enterAfterAuth(user);
  } catch {
    // Sem sessão ativa — permanece na tela de login/cadastro (com convite aplicado, se houver)
    syncAuthUI();
  }
}

bootstrap();
