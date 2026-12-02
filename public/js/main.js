/**
 * Ponto de entrada (bootstrap) do frontend do LoopBot.
 * Inicializa todos os módulos (navegação, som, vídeo, jogo e professor),
 * carrega os mundos da API e configura o botão "Jogar" da tela inicial.
 */
import { api } from './api.js';
import { state, loadLastPlayerName, saveLastPlayerName } from './state.js';
import { initSoundToggle } from './sound.js';
import { go, initNavigation, registerNavigationHooks } from './navigation.js';
import { renderWorlds } from './worlds.js';
import { openVideo, stopVideo, initVideoControls } from './video.js';
import { resizeWorkspace } from './blockly-setup.js';
import { openLevel, drawPieces, initGameControls } from './game.js';
import { renderProfessor, initProfessorControls } from './professor.js';

function handleSelectLevel(worldIndex, levelIndex) {
  state.currentWorld = worldIndex;
  state.currentLevel = levelIndex;
  if (levelIndex === 0) {
    openVideo();
  } else {
    openLevel();
  }
}

async function bootstrap() {
  initNavigation();
  initSoundToggle();
  initVideoControls(openLevel);
  initGameControls(openVideo);
  initProfessorControls();

  registerNavigationHooks({
    onLeaveVideo: stopVideo,
    onEnterWorlds: () => renderWorlds(handleSelectLevel),
    onEnterProfessor: renderProfessor,
    onEnterLevel: () => {
      resizeWorkspace();
      drawPieces();
    }
  });

  const nameInput = document.getElementById('nome');
  nameInput.value = loadLastPlayerName();

  try {
    state.worlds = await api.getWorlds();
  } catch (err) {
    console.error('Erro ao carregar mundos:', err);
  }

  document.getElementById('b-jogar').addEventListener('click', async () => {
    const rawName = nameInput.value.trim() || 'Aluno';
    try {
      const player = await api.loginPlayer(rawName);
      state.player = player;
      saveLastPlayerName(player.name);
      if (!state.worlds.length) {
        state.worlds = await api.getWorlds();
      }
      go('mundos');
    } catch (err) {
      console.error('Erro ao iniciar sessão do jogador:', err);
    }
  });
}

bootstrap();
