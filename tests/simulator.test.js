/**
 * Testes unitários do motor de simulação (lib/simulator.js):
 * valida sequência, laço repetir N vezes, laços condicionais na espiral,
 * colisão com parede, detecção de laço infinito e caminho incompleto.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateProgram } from '../lib/simulator.js';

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

test('Mundo 3 Fase 3: resolve a espiral com laços condicionais', () => {
  const result = simulateProgram({
    worldIndex: 2,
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
