/**
 * Testes unitários do motor de simulação (lib/simulator.js):
 * valida sequência, laço repetir N vezes, laços condicionais na espiral,
 * colisão com parede, detecção de laço infinito e caminho incompleto.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateProgram } from '../lib/simulator.js';
import { WORLDS } from '../lib/worlds-catalog.js';

test('Mundo 1 Fase 1: completa com 3 estrelas em sequência', () => {
  const result = simulateProgram({
    worldIndex: 0,
    levelIndex: 0,
    blocks: [
      { id: 'b1', type: 'lb_andar', body: [] },
      { id: 'b2', type: 'lb_andar', body: [] },
      { id: 'b3', type: 'lb_andar', body: [] }
    ]
  });

  assert.equal(result.status, 'VICTORY');
  assert.equal(result.stars, 3);
  assert.equal(result.blocksUsed, 3);
  assert.equal(result.steps.length, 3);
});

test('Mundo 2 Fase 1: calcula blocos economizados com laço repetir', () => {
  const result = simulateProgram({
    worldIndex: 1,
    levelIndex: 0,
    blocks: [
      {
        id: 'r1',
        type: 'lb_repetir',
        repeatCount: 5,
        body: [{ id: 'a1', type: 'lb_andar', body: [] }]
      }
    ]
  });

  assert.equal(result.status, 'VICTORY');
  assert.equal(result.stars, 3);
  assert.equal(result.blocksUsed, 2);
  assert.equal(result.commandsExecuted, 5);
  assert.equal(result.blocksSaved, 3);
});

test('Mundo 5 Fase 3: resolve a espiral com laços condicionais aninhados', () => {
  const result = simulateProgram({
    worldIndex: 4,
    levelIndex: 2,
    blocks: [
      {
        id: 'u1',
        type: 'lb_ate',
        body: [
          {
            id: 'w1',
            type: 'lb_enquanto',
            body: [{ id: 'a1', type: 'lb_andar', body: [] }]
          },
          { id: 'd1', type: 'lb_dir', body: [] }
        ]
      }
    ]
  });

  assert.equal(result.status, 'VICTORY');
  assert.equal(result.stars, 3);
  assert.equal(result.blocksUsed, 4);
  assert.ok(result.blocksSaved > 0);
});

test('Detecta colisão com parede', () => {
  const result = simulateProgram({
    worldIndex: 0,
    levelIndex: 0,
    blocks: [
      { id: 'b1', type: 'lb_esq', body: [] },
      { id: 'b2', type: 'lb_andar', body: [] }
    ]
  });

  assert.equal(result.status, 'CRASH');
  assert.equal(result.steps.length, 2);
  assert.equal(result.steps[1].action, 'CRASH');
});

test('Detecta laço infinito', () => {
  const result = simulateProgram({
    worldIndex: 2,
    levelIndex: 0,
    blocks: [
      {
        id: 'u1',
        type: 'lb_ate',
        body: [{ id: 'd1', type: 'lb_dir', body: [] }]
      }
    ]
  });

  assert.equal(result.status, 'INFINITE_LOOP');
});

test('Detecta programa incompleto que não alcança a bandeira', () => {
  const result = simulateProgram({
    worldIndex: 0,
    levelIndex: 0,
    blocks: [{ id: 'b1', type: 'lb_andar', body: [] }]
  });

  assert.equal(result.status, 'INCOMPLETE');
});

test('Todas as 23 melhores soluções (bestSolution) completam a fase com 3 estrelas', () => {
  let totalChecked = 0;
  WORLDS.forEach((world, worldIndex) => {
    world.levels.forEach((level, levelIndex) => {
      totalChecked++;
      assert.ok(Array.isArray(level.bestSolution) && level.bestSolution.length > 0);
      const result = simulateProgram({
        worldIndex,
        levelIndex,
        blocks: level.bestSolution
      });
      assert.equal(
        result.status,
        'VICTORY',
        `Falha na solução do Mundo ${worldIndex + 1} Fase ${levelIndex + 1}: ${result.status}`
      );
      assert.equal(
        result.stars,
        3,
        `Solução do Mundo ${worldIndex + 1} Fase ${levelIndex + 1} deveria dar 3 estrelas (deu ${result.stars})`
      );
    });
  });
  assert.equal(totalChecked, 23);
});

test('Debug mode: passos registram stepNumber e loopStack em laços aninhados', () => {
  const result = simulateProgram({
    worldIndex: 1,
    levelIndex: 2,
    blocks: [
      {
        id: 'outer',
        type: 'lb_repetir',
        repeatCount: 3,
        body: [
          {
            id: 'inner',
            type: 'lb_repetir',
            repeatCount: 4,
            body: [{ id: 'm1', type: 'lb_andar', body: [] }]
          },
          { id: 't1', type: 'lb_dir', body: [] }
        ]
      }
    ]
  });

  assert.equal(result.status, 'VICTORY');
  assert.equal(result.steps.length, 15);
  assert.equal(result.steps[0].stepNumber, 1);
  assert.equal(result.steps[0].loopStack.length, 2);
  assert.equal(result.steps[0].loopStack[0].iteration, 1);
  assert.equal(result.steps[0].loopStack[0].total, 3);
  assert.equal(result.steps[0].loopStack[1].iteration, 1);
  assert.equal(result.steps[0].loopStack[1].total, 4);

  // 5º passo é a 1ª virada à direita (apenas dentro do laço externo)
  assert.equal(result.steps[4].action, 'TURN_RIGHT');
  assert.equal(result.steps[4].loopStack.length, 1);
  assert.equal(result.steps[4].loopStack[0].iteration, 1);

  // 6º passo é o 1º andar da 2ª iteração do laço externo
  assert.equal(result.steps[5].loopStack.length, 2);
  assert.equal(result.steps[5].loopStack[0].iteration, 2);
  assert.equal(result.steps[5].loopStack[1].iteration, 1);
});
