/**
 * Configuração e integração do Google Blockly no LoopBot.
 * Define os blocos customizados (início, andar, virar, repetir N, enquanto e até),
 * monta a toolbox conforme o mundo, conta blocos usados, toca som ao encaixar
 * e serializa os blocos encaixados em JSON para envio à API /api/simulate.
 */
import { sound } from './sound.js';

let workspace = null;
let blocksDefined = false;
let suppressSounds = false;

function defineCustomBlocks() {
  if (blocksDefined) return;
  blocksDefined = true;

  Blockly.common.defineBlocksWithJsonArray([
    {
      type: 'lb_inicio',
      message0: 'quando ▶ executar',
      nextStatement: null,
      colour: '#14182B',
      tooltip: 'O programa começa aqui'
    },
    {
      type: 'lb_andar',
      message0: 'andar',
      previousStatement: null,
      nextStatement: null,
      colour: '#3B7DD8',
      tooltip: 'Anda uma casa para frente'
    },
    {
      type: 'lb_esq',
      message0: 'virar à esquerda ⟲',
      previousStatement: null,
      nextStatement: null,
      colour: '#8A5CD6'
    },
    {
      type: 'lb_dir',
      message0: 'virar à direita ⟳',
      previousStatement: null,
      nextStatement: null,
      colour: '#8A5CD6'
    },
    {
      type: 'lb_repetir',
      message0: 'repetir %1 vezes',
      args0: [{ type: 'field_number', name: 'N', value: 3, min: 1, max: 20, precision: 1 }],
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      colour: '#E07A1F',
      tooltip: 'Repete os blocos de dentro N vezes'
    },
    {
      type: 'lb_enquanto',
      message0: 'enquanto houver caminho à frente, repetir',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      colour: '#C2185B',
      tooltip: 'Testa antes e repete enquanto não houver parede na frente (while)'
    },
    {
      type: 'lb_ate',
      message0: 'enquanto não chegar na bandeira, repetir',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      colour: '#C2185B',
      tooltip: 'Testa antes e repete até o robô chegar na bandeira (while)'
    },
    {
      type: 'lb_faca_enquanto',
      message0: 'repetir',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      message2: 'enquanto houver caminho à frente',
      previousStatement: null,
      nextStatement: null,
      colour: '#00897B',
      tooltip: 'Executa ao menos uma vez e repete enquanto houver caminho à frente (do-while)'
    },
    {
      type: 'lb_faca_ate',
      message0: 'repetir',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      message2: 'enquanto não chegar na bandeira',
      previousStatement: null,
      nextStatement: null,
      colour: '#00897B',
      tooltip: 'Executa ao menos uma vez e repete até chegar na bandeira (do-while)'
    }
  ]);
}

function buildToolbox(worldIndex) {
  const blockItem = (type) => ({ kind: 'block', type });
  const contents = [blockItem('lb_andar'), blockItem('lb_esq'), blockItem('lb_dir')];

  // Mundo 2: somente for ("repetir X, Y vezes")
  if (worldIndex === 1) {
    contents.push(blockItem('lb_repetir'));
  }
  // Mundo 3: somente while ("enquanto Y for verdadeiro, repetir X")
  if (worldIndex === 2) {
    contents.push(blockItem('lb_enquanto'));
    contents.push(blockItem('lb_ate'));
  }
  // Mundo 4: somente do-while ("repetir X, enquanto Y for verdadeiro")
  if (worldIndex === 3) {
    contents.push(blockItem('lb_faca_enquanto'));
    contents.push(blockItem('lb_faca_ate'));
  }
  // Mundo 5: todos os laços para aninhamento e combinações
  if (worldIndex >= 4) {
    contents.push(blockItem('lb_repetir'));
    contents.push(blockItem('lb_enquanto'));
    contents.push(blockItem('lb_ate'));
    contents.push(blockItem('lb_faca_enquanto'));
    contents.push(blockItem('lb_faca_ate'));
  }

  return { kind: 'flyoutToolbox', contents };
}

export function ensureWorkspace(onChange) {
  defineCustomBlocks();
  if (!workspace) {
    workspace = Blockly.inject('blockly', {
      toolbox: buildToolbox(0),
      renderer: 'zelos',
      sounds: false,
      trashcan: false,
      move: { scrollbars: true, drag: true, wheel: false },
      zoom: { controls: false, startScale: 1, wheel: true },
      grid: { spacing: 24, length: 2, colour: '#E4DED2', snap: true }
    });
    workspace.addChangeListener((event) => {
      if (!event.isUiEvent) {
        if (!suppressSounds) {
          if (event.type === Blockly.Events.BLOCK_MOVE && event.newParentId && event.newParentId !== event.oldParentId) {
            sound.snap();
          } else if (event.type === Blockly.Events.BLOCK_CREATE) {
            sound.snap();
          } else if (event.type === Blockly.Events.BLOCK_DELETE) {
            sound.remove();
          }
        }
        if (onChange) {
          onChange();
        }
      }
    });
  }
  return workspace;
}

export function resetWorkspaceForWorld(worldIndex, onChange) {
  const ws = ensureWorkspace(onChange);
  suppressSounds = true;
  try {
    ws.updateToolbox(buildToolbox(worldIndex));
    ws.clear();
    const startBlock = ws.newBlock('lb_inicio');
    startBlock.initSvg();
    startBlock.render();
    startBlock.moveBy(30, 30);
    startBlock.setDeletable(false);
  } finally {
    setTimeout(() => {
      suppressSounds = false;
    }, 0);
  }
}

export function clearUserBlocks() {
  if (!workspace) return;
  suppressSounds = true;
  try {
    const startBlock = workspace.getAllBlocks(false).find((b) => b.type === 'lb_inicio');
    const next = startBlock ? startBlock.getNextBlock() : null;
    if (next) {
      next.dispose(false);
    }
    workspace.getTopBlocks(false).forEach((b) => {
      if (b.type !== 'lb_inicio') {
        b.dispose(false);
      }
    });
  } finally {
    setTimeout(() => {
      suppressSounds = false;
    }, 0);
  }
}

export function resizeWorkspace() {
  if (workspace) {
    Blockly.svgResize(workspace);
  }
}

export function highlightBlock(blockId) {
  if (!workspace) return;
  try {
    workspace.highlightBlock(blockId);
  } catch {
    // Ignore highlight errors
  }
}

export function countUsedBlocks() {
  if (!workspace) return 0;
  const startBlock = workspace.getAllBlocks(false).find((b) => b.type === 'lb_inicio');
  if (!startBlock) return 0;

  let count = 0;
  const walk = (block) => {
    while (block) {
      count++;
      if (block.getInput && block.getInput('DO')) {
        const inner = block.getInputTargetBlock('DO');
        if (inner) walk(inner);
      }
      block = block.getNextBlock();
    }
  };
  walk(startBlock.getNextBlock());
  return count;
}

export function serializeProgram() {
  if (!workspace) return [];
  const startBlock = workspace.getAllBlocks(false).find((b) => b.type === 'lb_inicio');
  if (!startBlock) return [];

  const serializeChain = (block) => {
    const nodes = [];
    while (block) {
      const node = {
        id: block.id,
        type: block.type,
        repeatCount: block.type === 'lb_repetir' ? Number(block.getFieldValue('N')) : null,
        body: []
      };
      if (block.getInput && block.getInput('DO')) {
        const inner = block.getInputTargetBlock('DO');
        if (inner) {
          node.body = serializeChain(inner);
        }
      }
      nodes.push(node);
      block = block.getNextBlock();
    }
    return nodes;
  };

  return serializeChain(startBlock.getNextBlock());
}

/**
 * Monta programaticamente uma árvore de blocos (ex.: melhor solução do professor)
 * encaixada abaixo do bloco inicial `lb_inicio`.
 */
export function loadProgramBlocks(nodes) {
  if (!workspace || !Array.isArray(nodes)) return;
  clearUserBlocks();

  suppressSounds = true;
  try {
    const startBlock = workspace.getAllBlocks(false).find((b) => b.type === 'lb_inicio');
    if (!startBlock) return;

    const buildChain = (list) => {
      let first = null;
      let prev = null;

      for (const node of list) {
        const block = workspace.newBlock(node.type);
        if (node.type === 'lb_repetir' && node.repeatCount !== undefined && node.repeatCount !== null) {
          block.setFieldValue(String(node.repeatCount), 'N');
        }
        block.initSvg();
        block.render();

        if (Array.isArray(node.body) && node.body.length && block.getInput('DO')) {
          const innerFirst = buildChain(node.body);
          if (innerFirst && innerFirst.previousConnection) {
            block.getInput('DO').connection.connect(innerFirst.previousConnection);
          }
        }

        if (!first) {
          first = block;
        } else if (prev && prev.nextConnection && block.previousConnection) {
          prev.nextConnection.connect(block.previousConnection);
        }
        prev = block;
      }

      return first;
    };

    const head = buildChain(nodes);
    if (head && startBlock.nextConnection && head.previousConnection) {
      startBlock.nextConnection.connect(head.previousConnection);
    }
  } finally {
    setTimeout(() => {
      suppressSounds = false;
    }, 0);
  }
}
