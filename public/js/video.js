/**
 * Controlador das cenas introdutórias animadas (#s-video) exibidas antes
 * da primeira fase de cada mundo, com barra de progresso automática e botões
 * de Rever, Pular e Ir para a fase.
 */
import { getCurrentWorld } from './state.js';
import { go } from './navigation.js';

let videoTimer = null;

export function stopVideo() {
  clearTimeout(videoTimer);
  videoTimer = null;
}

function playScene(sceneIndex) {
  stopVideo();
  const world = getCurrentWorld();
  if (!world) return;

  const scenes = world.scenes;
  const playerEl = document.getElementById('player');
  playerEl.querySelectorAll('.scene, .scene-vis').forEach((node) => node.remove());

  const captionEl = document.createElement('div');
  captionEl.className = 'scene';
  captionEl.innerHTML = scenes[sceneIndex].caption;

  const visualEl = document.createElement('div');
  visualEl.className = 'scene-vis';
  visualEl.innerHTML = scenes[sceneIndex].visualHtml;

  playerEl.prepend(visualEl);
  playerEl.prepend(captionEl);

  document.getElementById('v-prog').style.width = `${((sceneIndex + 1) / scenes.length) * 100}%`;

  if (sceneIndex < scenes.length - 1) {
    videoTimer = setTimeout(() => playScene(sceneIndex + 1), 4200);
  }
}

export function openVideo() {
  const world = getCurrentWorld();
  if (!world) return;
  document.getElementById('v-title').textContent = `${world.name}: ${world.theme}`;
  go('video');
  playScene(0);
}

export function initVideoControls(onGoToLevel) {
  document.getElementById('v-rever').addEventListener('click', () => playScene(0));
  document.getElementById('v-pular').addEventListener('click', onGoToLevel);
  document.getElementById('v-ir').addEventListener('click', onGoToLevel);
}
