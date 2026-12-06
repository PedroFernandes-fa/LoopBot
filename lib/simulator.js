/**
 * Motor de simulação do robô no backend.
 * Interpreta os blocos enviados pelo Blockly (sequência, repetir N vezes,
 * repetir enquanto houver caminho e repetir até chegar na bandeira),
 * grava cada passo para animação no frontend e calcula estrelas e blocos economizados.
 */
import { getLevel } from './worlds-catalog.js';

// Vetores de deslocamento para as 4 direções: 0=Norte(^), 1=Leste(>), 2=Sul(v), 3=Oeste(<)
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
// Limite máximo de iterações para detectar laços infinitos com segurança
const MAX_STEPS = 400;

class CrashError extends Error {}
class InfiniteLoopError extends Error {}

export function countBlocks(blocks) {
  if (!Array.isArray(blocks)) return 0;
  let total = 0;
  for (const block of blocks) {
    total++;
    if (Array.isArray(block.body) && block.body.length > 0) {
      total += countBlocks(block.body);
    }
  }
  return total;
}

export function calculateStars(blocksUsed, maxBlocks) {
  if (blocksUsed <= maxBlocks) return 3;
  if (blocksUsed <= maxBlocks + 2) return 2;
  return 1;
}

function createBoardState(mapRows) {
  const size = mapRows.length;
  const grid = mapRows.map((row) => row.split(''));
  let x = 0;
  let y = 0;
  let direction = 1;
  let flagX = 0;
  let flagY = 0;
  const dirs = '^>v<';

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const ch = grid[row][col];
      const dirIdx = dirs.indexOf(ch);
      if (dirIdx >= 0) {
        x = col;
        y = row;
        direction = dirIdx;
        grid[row][col] = '.';
      } else if (ch === 'F') {
        flagX = col;
        flagY = row;
      }
    }
  }

  return {
    grid,
    size,
    x,
    y,
    direction,
    flagX,
    flagY,
    tickCount: 0,
    commandsExecuted: 0,
    steps: [],
    loopStack: [],
    snapshotLoops() {
      return this.loopStack.map((frame) => ({ ...frame }));
    },
    pushStep(step) {
      this.steps.push({
        stepNumber: this.steps.length + 1,
        ...step,
        loopStack: this.snapshotLoops()
      });
    },
    tick() {
      if (++this.tickCount > MAX_STEPS) {
        throw new InfiniteLoopError();
      }
    },
    isPathAheadFree() {
      const nx = this.x + DX[this.direction];
      const ny = this.y + DY[this.direction];
      return nx >= 0 && ny >= 0 && nx < this.size && ny < this.size && this.grid[ny][nx] !== '#';
    },
    isAtFlag() {
      return this.x === this.flagX && this.y === this.flagY;
    },
    moveForward() {
      this.x += DX[this.direction];
      this.y += DY[this.direction];
    },
    turn(delta) {
      this.direction = (this.direction + delta + 4) % 4;
    }
  };
}

function executeBlocks(blocks, state) {
  if (!Array.isArray(blocks)) return;

  for (const block of blocks) {
    state.tick();
    const type = block?.type || '';

    switch (type) {
      case 'lb_andar': {
        if (!state.isPathAheadFree()) {
          state.pushStep({
            blockId: block.id,
            action: 'CRASH',
            x: state.x,
            y: state.y,
            direction: state.direction
          });
          throw new CrashError();
        }
        state.moveForward();
        state.commandsExecuted++;
        state.pushStep({
          blockId: block.id,
          action: 'MOVE',
          x: state.x,
          y: state.y,
          direction: state.direction
        });
        break;
      }
      case 'lb_esq': {
        state.turn(-1);
        state.commandsExecuted++;
        state.pushStep({
          blockId: block.id,
          action: 'TURN_LEFT',
          x: state.x,
          y: state.y,
          direction: state.direction
        });
        break;
      }
      case 'lb_dir': {
        state.turn(1);
        state.commandsExecuted++;
        state.pushStep({
          blockId: block.id,
          action: 'TURN_RIGHT',
          x: state.x,
          y: state.y,
          direction: state.direction
        });
        break;
      }
      case 'lb_repetir': {
        const rawTimes = Number(block.repeatCount);
        const times = Number.isFinite(rawTimes) ? Math.max(0, Math.min(Math.trunc(rawTimes), 100)) : 0;
        const frame = { type: 'for', label: `repetir ${times}x`, iteration: 0, total: times };
        state.loopStack.push(frame);
        try {
          for (let i = 0; i < times; i++) {
            frame.iteration = i + 1;
            executeBlocks(block.body, state);
          }
        } finally {
          state.loopStack.pop();
        }
        break;
      }
      case 'lb_enquanto': {
        const frame = { type: 'while', label: 'enquanto caminho', iteration: 0, total: null };
        state.loopStack.push(frame);
        try {
          while (state.isPathAheadFree()) {
            state.tick();
            frame.iteration++;
            executeBlocks(block.body, state);
          }
        } finally {
          state.loopStack.pop();
        }
        break;
      }
      case 'lb_ate': {
        const frame = { type: 'while', label: 'enquanto não bandeira', iteration: 0, total: null };
        state.loopStack.push(frame);
        try {
          while (!state.isAtFlag()) {
            state.tick();
            if (!Array.isArray(block.body) || block.body.length === 0) {
              throw new InfiniteLoopError();
            }
            frame.iteration++;
            executeBlocks(block.body, state);
          }
        } finally {
          state.loopStack.pop();
        }
        break;
      }
      case 'lb_faca_enquanto': {
        const frame = { type: 'do-while', label: 'repetir...enquanto caminho', iteration: 0, total: null };
        state.loopStack.push(frame);
        try {
          do {
            state.tick();
            if (!Array.isArray(block.body) || block.body.length === 0) {
              throw new InfiniteLoopError();
            }
            frame.iteration++;
            executeBlocks(block.body, state);
          } while (state.isPathAheadFree());
        } finally {
          state.loopStack.pop();
        }
        break;
      }
      case 'lb_faca_ate': {
        const frame = { type: 'do-while', label: 'repetir...até bandeira', iteration: 0, total: null };
        state.loopStack.push(frame);
        try {
          do {
            state.tick();
            if (!Array.isArray(block.body) || block.body.length === 0) {
              throw new InfiniteLoopError();
            }
            frame.iteration++;
            executeBlocks(block.body, state);
          } while (!state.isAtFlag());
        } finally {
          state.loopStack.pop();
        }
        break;
      }
      default:
        break;
    }
  }
}

export function simulateProgram({ worldIndex, levelIndex, blocks }) {
  const level = getLevel(worldIndex, levelIndex);
  if (!level) {
    const error = new Error(`Fase não encontrada: mundo ${worldIndex}, fase ${levelIndex}`);
    error.statusCode = 404;
    throw error;
  }

  const program = Array.isArray(blocks) ? blocks : [];
  if (program.length === 0) {
    return {
      status: 'EMPTY',
      title: 'Nenhum bloco encaixado',
      hint: 'Arraste os blocos e encaixe embaixo de "quando ▶ executar".',
      steps: [],
      blocksUsed: 0,
      maxBlocks: level.maxBlocks,
      commandsExecuted: 0,
      blocksSaved: 0,
      stars: 0,
      player: null
    };
  }

  const blocksUsed = countBlocks(program);
  const state = createBoardState(level.map);

  try {
    executeBlocks(program, state);
  } catch (err) {
    if (err instanceof CrashError) {
      return {
        status: 'CRASH',
        title: 'O robô bateu na parede!',
        hint: 'Confira os comandos e a direção do robô. Se precisar, clique em "Ver dica".',
        steps: state.steps,
        blocksUsed,
        maxBlocks: level.maxBlocks,
        commandsExecuted: state.commandsExecuted,
        blocksSaved: 0,
        stars: 0,
        player: null
      };
    }
    if (err instanceof InfiniteLoopError) {
      return {
        status: 'INFINITE_LOOP',
        title: 'Laço sem fim!',
        hint: 'O robô ficou repetindo para sempre. Confira o que está dentro do laço.',
        steps: state.steps,
        blocksUsed,
        maxBlocks: level.maxBlocks,
        commandsExecuted: state.commandsExecuted,
        blocksSaved: 0,
        stars: 0,
        player: null
      };
    }
    throw err;
  }

  if (state.isAtFlag()) {
    const stars = calculateStars(blocksUsed, level.maxBlocks);
    const blocksSaved =
      worldIndex > 0 && state.commandsExecuted > blocksUsed
        ? state.commandsExecuted - blocksUsed
        : 0;
    const hint =
      stars < 3
        ? 'Tente de novo usando menos blocos para ganhar 3 estrelas!'
        : 'Perfeito! Você usou o mínimo de blocos.';

    return {
      status: 'VICTORY',
      title: 'Fase concluída!',
      hint,
      steps: state.steps,
      blocksUsed,
      maxBlocks: level.maxBlocks,
      commandsExecuted: state.commandsExecuted,
      blocksSaved,
      stars,
      player: null
    };
  }

  return {
    status: 'INCOMPLETE',
    title: 'O robô não chegou na bandeira',
    hint: 'O programa acabou antes da bandeira. Se precisar, clique em "Ver dica".',
    steps: state.steps,
    blocksUsed,
    maxBlocks: level.maxBlocks,
    commandsExecuted: state.commandsExecuted,
    blocksSaved: 0,
    stars: 0,
    player: null
  };
}
