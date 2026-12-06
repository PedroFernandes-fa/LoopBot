/**
 * Controlador principal da tela de fase (#s-fase).
 * Desenha o tabuleiro 7x7, posiciona o robô e a bandeira, envia o programa
 * montado no Blockly para /api/simulate, anima passo a passo o resultado
 * com destaque de blocos/som e exibe os modais de vitória ou erro.
 */
import { api } from './api.js';
import { state, getCurrentWorld, getCurrentLevel, isTeacher } from './state.js';
import { sound } from './sound.js';
import { go } from './navigation.js';
import {
  resetWorkspaceForWorld,
  clearUserBlocks,
  loadProgramBlocks,
  resizeWorkspace,
  highlightBlock,
  countUsedBlocks,
  serializeProgram
} from './blockly-setup.js';

let gridSize = 7;
let robotPos = { x: 0, y: 0, d: 1 };
let startPos = { x: 0, y: 0, d: 1 };
let flagPos = { x: 0, y: 0 };
let rotationDeg = 0;
let speedMultiplier = 1;
let debugSession = null;
let hintUsedInLevel = false;

const ACTION_LABELS = {
  MOVE: 'andar',
  TURN_LEFT: 'virar à esquerda ⟲',
  TURN_RIGHT: 'virar à direita ⟳',
  CRASH: 'colisão com parede!'
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function clearDebugSession({ resetPosition = false } = {}) {
  debugSession = null;
  highlightBlock(null);
  const bar = document.getElementById('f-debug-bar');
  const stopBtn = document.getElementById('f-stop-debug');
  if (bar) bar.classList.add('hidden');
  if (stopBtn) stopBtn.classList.add('hidden');
  if (resetPosition) {
    resetRobot();
  }
}

function updateDebugBar(step, totalSteps) {
  const bar = document.getElementById('f-debug-bar');
  const stepEl = document.getElementById('f-debug-step');
  const loopsEl = document.getElementById('f-debug-loops');
  const stopBtn = document.getElementById('f-stop-debug');
  if (!bar || !stepEl || !loopsEl) return;

  bar.classList.remove('hidden');
  if (stopBtn) stopBtn.classList.remove('hidden');

  const actionText = ACTION_LABELS[step.action] || step.action;
  stepEl.textContent = `Debug · Passo ${step.stepNumber || 1}/${totalSteps}: ${actionText}`;

  const stack = Array.isArray(step.loopStack) ? step.loopStack : [];
  if (!stack.length) {
    loopsEl.innerHTML = '<span class="debug-pill">Fora de laço</span>';
  } else {
    loopsEl.innerHTML = stack
      .map((frame) => {
        const counter = frame.total ? `${frame.iteration}/${frame.total}` : `iteração ${frame.iteration}`;
        return `<span class="debug-pill">${frame.label} (${counter})</span>`;
      })
      .join(' › ');
  }
}

function applySingleStep(step, robotEl) {
  highlightBlock(step.blockId);

  if (step.action === 'MOVE') {
    robotPos.x = step.x;
    robotPos.y = step.y;
    robotPos.d = step.direction;
    drawPieces();
    sound.step();
    return 380;
  }
  if (step.action === 'TURN_LEFT') {
    robotPos.d = step.direction;
    rotationDeg -= 90;
    robotEl.style.transform = `rotate(${rotationDeg}deg)`;
    sound.turn();
    return 320;
  }
  if (step.action === 'TURN_RIGHT') {
    robotPos.d = step.direction;
    rotationDeg += 90;
    robotEl.style.transform = `rotate(${rotationDeg}deg)`;
    sound.turn();
    return 320;
  }
  if (step.action === 'CRASH') {
    robotEl.classList.remove('crash');
    robotEl.offsetHeight;
    robotEl.classList.add('crash');
    sound.error();
    return 450;
  }
  return 200;
}

function finishSimulationResult(result) {
  if (result.status === 'VICTORY') {
    showVictory(result);
  } else {
    if (result.status !== 'CRASH') {
      sound.error();
    }
    showError(result.title, result.hint);
  }
}

export function updateBlockCount() {
  const level = getCurrentLevel();
  if (!level) return;
  const used = countUsedBlocks();
  document.getElementById('f-count').innerHTML =
    `Blocos usados: <b>${used}</b> · meta para 3 estrelas: <b>${level.maxBlocks}</b>`;
}

export function drawPieces() {
  const board = document.getElementById('board');
  if (!board || !board.children.length) return;

  const cell = board.children[0];
  const cw = cell.offsetWidth;
  const ch = cell.offsetHeight;
  const gap = 5;
  const pad = 10;

  const place = (el, x, y) => {
    if (!el) return;
    el.style.width = `${cw}px`;
    el.style.height = `${ch}px`;
    el.style.left = `${pad + x * (cw + gap)}px`;
    el.style.top = `${pad + y * (ch + gap)}px`;
  };

  place(document.getElementById('p-flag'), flagPos.x, flagPos.y);
  const robotEl = document.getElementById('p-robo');
  place(robotEl, robotPos.x, robotPos.y);
  if (robotEl) {
    robotEl.style.transform = `rotate(${rotationDeg}deg)`;
  }
}

function resetRobot() {
  robotPos = { ...startPos };
  rotationDeg = (robotPos.d - 2) * 90;
  const robotEl = document.getElementById('p-robo');
  if (!robotEl) return;
  robotEl.style.transition = 'none';
  drawPieces();
  robotEl.style.transform = `rotate(${rotationDeg}deg)`;
  robotEl.offsetHeight;
  robotEl.style.transition = '';
}

export function openLevel() {
  const world = getCurrentWorld();
  const level = getCurrentLevel();
  if (!world || !level) return;

  gridSize = level.map.length;
  const grid = level.map.map((row) => row.split(''));

  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const ch = grid[y][x];
      if ('>v<^'.includes(ch)) {
        startPos = { x, y, d: '^>v<'.indexOf(ch) };
        grid[y][x] = '.';
      }
      if (ch === 'F') {
        flagPos = { x, y };
      }
    }
  }

  document.getElementById('f-title').textContent = `${world.name} · Fase ${state.currentLevel + 1}`;
  const goalEl = document.getElementById('f-goal');
  goalEl.innerHTML =
    `<div class="goal-row">` +
    `<span><b>Objetivo:</b> leve o robô até a bandeira usando no máximo <b>${level.maxBlocks}</b> blocos para ganhar 3 estrelas.</span>` +
    `<button type="button" class="btn ghost btn-sm" id="b-toggle-hint">💡 Ver dica</button>` +
    `</div>` +
    `<div class="goal-hint hidden" id="f-hint"><b>Dica:</b> ${level.hint}</div>`;

  hintUsedInLevel = false;
  const hintBtn = document.getElementById('b-toggle-hint');
  const hintBox = document.getElementById('f-hint');
  hintBtn.addEventListener('click', () => {
    const isHidden = hintBox.classList.toggle('hidden');
    if (!isHidden) {
      hintUsedInLevel = true;
    }
    hintBtn.textContent = isHidden ? '💡 Ver dica' : 'Ocultar dica';
  });

  const board = document.getElementById('board');
  board.innerHTML = '';
  board.style.gridTemplateColumns = `repeat(${gridSize}, 1fr)`;
  board.style.gridTemplateRows = `repeat(${gridSize}, 1fr)`;

  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const cell = document.createElement('div');
      cell.className = `cell${grid[y][x] === '#' ? ' wall' : ''}`;
      board.appendChild(cell);
    }
  }

  board.insertAdjacentHTML(
    'beforeend',
    `<div class="piece" id="p-flag">
       <svg viewBox="0 0 40 40">
         <rect x="10" y="4" width="4" height="32" rx="2" fill="#F4F1EA"/>
         <path d="M14 5 L34 12 L14 19 Z" fill="#FF8A3D"/>
       </svg>
     </div>
     <div class="piece robot" id="p-robo">
       <svg viewBox="0 0 100 100">
         <rect x="15" y="30" width="70" height="55" rx="14" fill="#2BA898"/>
         <rect x="30" y="45" width="14" height="14" rx="4" fill="#14182B"/>
         <rect x="56" y="45" width="14" height="14" rx="4" fill="#14182B"/>
         <rect x="38" y="68" width="24" height="7" rx="3" fill="#14182B"/>
         <line x1="50" y1="30" x2="50" y2="12" stroke="#2BA898" stroke-width="5"/>
         <circle cx="50" cy="10" r="7" fill="#FF8A3D"/>
         <path d="M50 92 L42 84 L58 84 Z" fill="#FF8A3D"/>
       </svg>
     </div>`
  );

  robotPos = { ...startPos };
  rotationDeg = (startPos.d - 2) * 90;

  go('fase');
  clearDebugSession();
  resetWorkspaceForWorld(state.currentWorld, () => {
    if (debugSession) clearDebugSession({ resetPosition: true });
    updateBlockCount();
  });
  updateBlockCount();
  setTimeout(() => {
    resizeWorkspace();
    drawPieces();
  }, 50);
}

function showError(title, hint) {
  document.getElementById('e-title').textContent = title;
  document.getElementById('e-dica').textContent = hint;
  document.getElementById('o-erro').classList.add('show');
}

function showVictory(result) {
  sound.victory();
  if (result.player) {
    state.player = result.player;
  }

  document.getElementById('a-stars').innerHTML = [0, 1, 2]
    .map((i) => (i < result.stars ? '★' : '<span class="off">★</span>'))
    .join('');

  let statsHtml =
    `<div class="stat"><b>${result.blocksUsed}</b>blocos usados</div>` +
    `<div class="stat"><b>${result.maxBlocks}</b>meta</div>`;

  if (result.blocksSaved > 0) {
    statsHtml += `<div class="stat"><b>${result.blocksSaved}</b>blocos economizados com laço</div>`;
  }

  document.getElementById('a-stats').innerHTML = statsHtml;
  const badgesEl = document.getElementById('a-badges');
  if (badgesEl) {
    const newBadges = Array.isArray(result.newBadges) ? result.newBadges : [];
    if (newBadges.length) {
      badgesEl.innerHTML =
        `<span class="new-badges-title">🏅 Nova${newBadges.length > 1 ? 's' : ''} medalha${newBadges.length > 1 ? 's' : ''} desbloqueada${newBadges.length > 1 ? 's' : ''}!</span>` +
        `<div class="new-badges-list">${newBadges
          .map((b) => `<span class="new-badge-chip">${b.icon} <b>${b.title}</b></span>`)
          .join('')}</div>`;
      badgesEl.classList.remove('hidden');
    } else {
      badgesEl.innerHTML = '';
      badgesEl.classList.add('hidden');
    }
  }
  document.getElementById('a-dica').textContent = result.hint;

  const world = getCurrentWorld();
  const isLastLevel = state.currentLevel === world.levels.length - 1;
  document.getElementById('a-prox').textContent = isLastLevel
    ? (state.currentWorld < state.worlds.length - 1 ? 'Próximo mundo' : 'Ver mundos')
    : 'Próxima fase';

  document.getElementById('o-acerto').classList.add('show');
}

async function replaySteps(steps) {
  const robotEl = document.getElementById('p-robo');

  for (const step of steps) {
    const baseDelay = applySingleStep(step, robotEl);
    await wait(Math.round(baseDelay / speedMultiplier));
  }

  highlightBlock(null);
}

export function initGameControls(onOpenVideo) {
  const execBtn = document.getElementById('f-exec');
  const stepBtn = document.getElementById('f-step');
  const stopDebugBtn = document.getElementById('f-stop-debug');
  const speedBtn = document.getElementById('f-speed');

  if (speedBtn) {
    speedBtn.addEventListener('click', () => {
      speedMultiplier = speedMultiplier === 1 ? 2 : 1;
      speedBtn.textContent = `⚡ ${speedMultiplier}x`;
    });
  }

  if (stopDebugBtn) {
    stopDebugBtn.addEventListener('click', () => {
      if (state.running) return;
      clearDebugSession({ resetPosition: true });
    });
  }

  if (stepBtn) {
    stepBtn.addEventListener('click', async () => {
      if (state.running) return;
      sound.unlock();

      if (!debugSession) {
        const blocks = serializeProgram();
        if (!blocks.length) {
          showError('Nenhum bloco encaixado', 'Arraste os blocos e encaixe embaixo de "quando ▶ executar".');
          return;
        }

        state.running = true;
        stepBtn.disabled = true;
        execBtn.disabled = true;
        resetRobot();

        try {
          const result = await api.simulateProgram({
            playerName: state.player.name,
            worldIndex: state.currentWorld,
            levelIndex: state.currentLevel,
            blocks,
            usedHint: hintUsedInLevel
          });

          const steps = Array.isArray(result.steps) ? result.steps : [];
          if (!steps.length) {
            finishSimulationResult(result);
            return;
          }

          debugSession = { result, steps, index: 0 };
        } catch (err) {
          console.error(err);
          sound.error();
          showError('Algo deu errado', 'Não foi possível iniciar o modo passo a passo.');
          return;
        } finally {
          state.running = false;
          stepBtn.disabled = false;
          execBtn.disabled = false;
        }
      }

      const robotEl = document.getElementById('p-robo');
      const step = debugSession.steps[debugSession.index];
      debugSession.index++;

      applySingleStep(step, robotEl);
      updateDebugBar(step, debugSession.steps.length);

      if (debugSession.index >= debugSession.steps.length) {
        const finalResult = debugSession.result;
        state.running = true;
        stepBtn.disabled = true;
        execBtn.disabled = true;
        await wait(380);
        clearDebugSession();
        state.running = false;
        stepBtn.disabled = false;
        execBtn.disabled = false;
        finishSimulationResult(finalResult);
      }
    });
  }

  execBtn.addEventListener('click', async () => {
    if (state.running) return;
    clearDebugSession();
    sound.unlock();

    const blocks = serializeProgram();
    if (!blocks.length) {
      showError('Nenhum bloco encaixado', 'Arraste os blocos e encaixe embaixo de "quando ▶ executar".');
      return;
    }

    state.running = true;
    execBtn.disabled = true;
    if (stepBtn) stepBtn.disabled = true;
    resetRobot();
    await wait(250);

    try {
      const result = await api.simulateProgram({
        playerName: state.player.name,
        worldIndex: state.currentWorld,
        levelIndex: state.currentLevel,
        blocks,
        usedHint: hintUsedInLevel
      });

      await replaySteps(result.steps || []);
      finishSimulationResult(result);
    } catch (err) {
      console.error(err);
      highlightBlock(null);
      sound.error();
      showError('Algo deu errado', 'Não foi possível executar o programa no servidor. Tente de novo.');
    } finally {
      state.running = false;
      execBtn.disabled = false;
      if (stepBtn) stepBtn.disabled = false;
    }
  });

  document.getElementById('f-limpar').addEventListener('click', () => {
    if (state.running) return;
    clearDebugSession();
    clearUserBlocks();
    resetRobot();
    updateBlockCount();
  });

  const solutionBtn = document.getElementById('f-solucao');
  if (solutionBtn) {
    solutionBtn.addEventListener('click', () => {
      if (state.running || !isTeacher()) return;
      const level = getCurrentLevel();
      if (!level || !Array.isArray(level.bestSolution)) return;
      clearDebugSession();
      loadProgramBlocks(level.bestSolution);
      resetRobot();
      updateBlockCount();
    });
  }

  document.getElementById('e-tentar').addEventListener('click', () => {
    document.getElementById('o-erro').classList.remove('show');
    resetRobot();
  });

  document.getElementById('a-denovo').addEventListener('click', () => {
    document.getElementById('o-acerto').classList.remove('show');
    resetRobot();
  });

  document.getElementById('a-prox').addEventListener('click', () => {
    document.getElementById('o-acerto').classList.remove('show');
    const world = getCurrentWorld();
    if (state.currentLevel < world.levels.length - 1) {
      state.currentLevel++;
      openLevel();
    } else if (state.currentWorld < state.worlds.length - 1) {
      state.currentWorld++;
      state.currentLevel = 0;
      onOpenVideo();
    } else {
      go('mundos');
    }
  });

  window.addEventListener('resize', () => {
    resizeWorkspace();
    drawPieces();
  });
}
