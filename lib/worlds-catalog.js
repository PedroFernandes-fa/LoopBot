/**
 * Catálogo estático dos mundos, cenas introdutórias e fases do LoopBot.
 * Legenda dos mapas 7x7:
 * '#' = parede | '.' = caminho livre | 'F' = bandeira | '^ > v <' = início e direção do robô
 */
export const WORLDS = [
  {
    index: 0,
    name: 'Mundo 1',
    theme: 'Sequência',
    description: 'Dar comandos em ordem para o robô andar.',
    color: '#FF8A3D',
    scenes: [
      {
        caption: 'Um programa é uma sequência de comandos.',
        visualHtml:
          '<div class="mini"><span class="mb a">andar</span><span class="mb v">virar à direita ⟳</span><span class="mb a">andar</span></div>'
      },
      {
        caption: 'O robô faz um comando de cada vez, de cima para baixo.',
        visualHtml:
          '<div class="mini"><span class="mb a">1. andar</span><span class="mb a">2. andar</span><span class="mb a">3. andar</span></div>'
      },
      {
        caption: 'Se a ordem estiver errada, ele vai para o lugar errado. Pense antes de executar!',
        visualHtml: '<span style="font-size:70px">🤖➡️🚩</span>'
      }
    ],
    levels: [
      {
        index: 0,
        maxBlocks: 3,
        hint: 'Conte quantas casas faltam até a bandeira.',
        map: ['#######', '#######', '#######', '#>..F##', '#######', '#######', '#######'],
        bestSolution: [
          { type: 'lb_andar' },
          { type: 'lb_andar' },
          { type: 'lb_andar' }
        ]
      },
      {
        index: 1,
        maxBlocks: 5,
        hint: 'O robô precisa virar quando chegar no canto.',
        map: ['#######', '#>..###', '###.###', '###F###', '#######', '#######', '#######'],
        bestSolution: [
          { type: 'lb_andar' },
          { type: 'lb_andar' },
          { type: 'lb_dir' },
          { type: 'lb_andar' },
          { type: 'lb_andar' }
        ]
      },
      {
        index: 2,
        maxBlocks: 9,
        hint: 'Ande, vire, ande, vire... preste atenção para qual lado virar.',
        map: ['#######', '#>.####', '##..###', '###.F##', '#######', '#######', '#######'],
        bestSolution: [
          { type: 'lb_andar' },
          { type: 'lb_dir' },
          { type: 'lb_andar' },
          { type: 'lb_esq' },
          { type: 'lb_andar' },
          { type: 'lb_dir' },
          { type: 'lb_andar' },
          { type: 'lb_esq' },
          { type: 'lb_andar' }
        ]
      }
    ]
  },
  {
    index: 1,
    name: 'Mundo 2',
    theme: 'Repetir N vezes',
    description: 'Usar o laço para não repetir o mesmo bloco.',
    color: '#2BA898',
    scenes: [
      {
        caption: 'Repetir o mesmo comando várias vezes dá trabalho...',
        visualHtml:
          '<div class="mini"><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span></div>'
      },
      {
        caption: 'O bloco <span style="color:#FF8A3D">repetir N vezes</span> faz isso por você!',
        visualHtml:
          '<div class="mini"><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span></div><span class="vs">=</span><span class="mb r">repetir 5 vezes<span class="in"><span class="mb a">andar</span></span></span>'
      },
      {
        caption: 'Menos blocos, mesmo resultado. Isso é um <span style="color:#FF8A3D">laço de repetição</span>.',
        visualHtml:
          '<span class="mb r">repetir 3 vezes<span class="in"><span class="mb a">andar</span><span class="mb v">virar à direita ⟳</span></span></span>'
      }
    ],
    levels: [
      {
        index: 0,
        maxBlocks: 2,
        hint: 'Use o bloco repetir com o número de casas até a bandeira.',
        map: ['#######', '#######', '#######', '#>....F', '#######', '#######', '#######'],
        bestSolution: [
          { type: 'lb_repetir', repeatCount: 5, body: [{ type: 'lb_andar' }] }
        ]
      },
      {
        index: 1,
        maxBlocks: 5,
        hint: 'Dois laços: um para cada reta, com uma virada no meio.',
        map: ['#######', '#>....#', '#####.#', '#####.#', '#####.#', '#####F#', '#######'],
        bestSolution: [
          { type: 'lb_repetir', repeatCount: 4, body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_repetir', repeatCount: 4, body: [{ type: 'lb_andar' }] }
        ]
      },
      {
        index: 2,
        maxBlocks: 5,
        hint: 'Encontre o padrão que se repete na escada e coloque dentro do laço.',
        map: ['#######', '#>.####', '##..###', '###..##', '####F##', '#######', '#######'],
        bestSolution: [
          {
            type: 'lb_repetir',
            repeatCount: 3,
            body: [
              { type: 'lb_andar' },
              { type: 'lb_dir' },
              { type: 'lb_andar' },
              { type: 'lb_esq' }
            ]
          }
        ]
      }
    ]
  },
  {
    index: 2,
    name: 'Mundo 3',
    theme: 'Repetir com condição',
    description: 'Repetir enquanto houver caminho, ou até chegar na bandeira.',
    color: '#8A5CD6',
    scenes: [
      {
        caption: 'Às vezes não sabemos quantas vezes repetir.',
        visualHtml: '<span style="font-size:70px">🤖 ❓ 🚩</span>'
      },
      {
        caption:
          '<span style="color:#FF8A3D">repetir enquanto houver caminho</span>: o robô anda até encontrar uma parede.',
        visualHtml:
          '<span class="mb w">repetir enquanto houver caminho à frente<span class="in"><span class="mb a">andar</span></span></span>'
      },
      {
        caption:
          '<span style="color:#FF8A3D">repetir até chegar na bandeira</span>: repete até cumprir o objetivo.',
        visualHtml:
          '<span class="mb w">repetir até chegar na bandeira<span class="in"><span class="mb w">repetir enquanto houver caminho à frente<span class="in"><span class="mb a">andar</span></span></span><span class="mb v">virar à direita ⟳</span></span></span>'
      }
    ],
    levels: [
      {
        index: 0,
        maxBlocks: 2,
        hint: 'Use "repetir enquanto houver caminho à frente" com andar dentro.',
        map: ['#######', '#######', '#######', '#>....F', '#######', '#######', '#######'],
        bestSolution: [
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] }
        ]
      },
      {
        index: 1,
        maxBlocks: 5,
        hint: 'Ande até a parede, vire, e ande até a parede de novo.',
        map: ['#######', '#>...##', '####.##', '####.##', '####.##', '####F##', '#######'],
        bestSolution: [
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] }
        ]
      },
      {
        index: 2,
        maxBlocks: 4,
        hint: 'Repita até a bandeira: ande até a parede e vire à direita.',
        map: ['#######', '#>....#', '#####.#', '#..F#.#', '#.###.#', '#.....#', '#######'],
        bestSolution: [
          {
            type: 'lb_ate',
            body: [
              { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] },
              { type: 'lb_dir' }
            ]
          }
        ]
      }
    ]
  }
];

export const TOTAL_LEVELS = WORLDS.reduce((sum, w) => sum + w.levels.length, 0);

export function getWorld(worldIndex) {
  return WORLDS[worldIndex] || null;
}

export function getLevel(worldIndex, levelIndex) {
  const world = getWorld(worldIndex);
  if (!world) return null;
  return world.levels[levelIndex] || null;
}
