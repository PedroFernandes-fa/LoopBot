/**
 * Catálogo estático dos 5 mundos, cenas introdutórias e 23 fases do LoopBot:
 * - Mundo 1 (3 fases): Sequência
 * - Mundo 2 (5 fases): Repetir X, Y vezes (for)
 * - Mundo 3 (5 fases): Enquanto Y for verdadeiro, repetir X (while)
 * - Mundo 4 (5 fases): Repetir X, enquanto Y for verdadeiro (do-while)
 * - Mundo 5 (5 fases): Laços aninhados e combinações
 *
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
    theme: 'Repetir X, Y vezes (for)',
    description: 'Usar o laço com contagem fixa para repetir comandos.',
    color: '#2BA898',
    scenes: [
      {
        caption: 'Quando sabemos exatamente quantas vezes repetir, usamos o laço <span style="color:#FF8A3D">for</span>.',
        visualHtml:
          '<div class="mini"><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span></div>'
      },
      {
        caption: 'O bloco <span style="color:#FF8A3D">repetir Y vezes</span> executa X exatamente Y vezes!',
        visualHtml:
          '<div class="mini"><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span><span class="mb a">andar</span></div><span class="vs">=</span><span class="mb r">repetir 5 vezes<span class="in"><span class="mb a">andar</span></span></span>'
      },
      {
        caption: 'Você também pode colocar vários comandos dentro do mesmo laço para repetir um padrão.',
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
        hint: 'Encontre o padrão que se repete na escada de 3 degraus e coloque dentro do laço.',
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
      },
      {
        index: 3,
        maxBlocks: 8,
        hint: 'O caminho em U tem três retas de 4 casas com duas viradas à direita.',
        map: ['#######', '#>....#', '#####.#', '#####.#', '#####.#', '#F....#', '#######'],
        bestSolution: [
          { type: 'lb_repetir', repeatCount: 4, body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_repetir', repeatCount: 4, body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_repetir', repeatCount: 4, body: [{ type: 'lb_andar' }] }
        ]
      },
      {
        index: 4,
        maxBlocks: 5,
        hint: 'Uma escada completa de 4 degraus usando apenas um laço repetir.',
        map: ['#######', '#>.####', '##..###', '###..##', '####..#', '#####F#', '#######'],
        bestSolution: [
          {
            type: 'lb_repetir',
            repeatCount: 4,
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
    theme: 'Enquanto Y for verdadeiro, repetir X (while)',
    description: 'Testar a condição antes de repetir cada passo.',
    color: '#8A5CD6',
    scenes: [
      {
        caption: 'No laço <span style="color:#FF8A3D">while</span>, primeiro testamos a condição e depois repetimos.',
        visualHtml: '<span style="font-size:70px">🤖 ❓ 🚩</span>'
      },
      {
        caption:
          '<span style="color:#FF8A3D">enquanto houver caminho à frente, repetir</span>: o robô verifica antes de dar cada passo.',
        visualHtml:
          '<span class="mb w">enquanto houver caminho à frente, repetir<span class="in"><span class="mb a">andar</span></span></span>'
      },
      {
        caption:
          '<span style="color:#FF8A3D">enquanto não chegar na bandeira, repetir</span>: ideal para repetir padrões até o objetivo.',
        visualHtml:
          '<span class="mb w">enquanto não chegar na bandeira, repetir<span class="in"><span class="mb a">andar</span><span class="mb v">virar à direita ⟳</span></span></span>'
      }
    ],
    levels: [
      {
        index: 0,
        maxBlocks: 2,
        hint: 'Use "enquanto houver caminho à frente, repetir" com andar dentro.',
        map: ['#######', '#######', '#######', '#>....F', '#######', '#######', '#######'],
        bestSolution: [
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] }
        ]
      },
      {
        index: 1,
        maxBlocks: 5,
        hint: 'Ande enquanto houver caminho, vire à direita e ande novamente até a parede.',
        map: ['#######', '#>...##', '####.##', '####.##', '####.##', '####F##', '#######'],
        bestSolution: [
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] }
        ]
      },
      {
        index: 2,
        maxBlocks: 8,
        hint: 'Três corredores em Z: observe para qual lado virar em cada canto.',
        map: ['#######', '#>..###', '###.###', '###.###', '###..F#', '#######', '#######'],
        bestSolution: [
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_esq' },
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] }
        ]
      },
      {
        index: 3,
        maxBlocks: 5,
        hint: 'Use "enquanto não chegar na bandeira, repetir" com o padrão da escada dentro.',
        map: ['#######', '#>.####', '##..###', '###..##', '####..#', '#####F#', '#######'],
        bestSolution: [
          {
            type: 'lb_ate',
            body: [
              { type: 'lb_andar' },
              { type: 'lb_dir' },
              { type: 'lb_andar' },
              { type: 'lb_esq' }
            ]
          }
        ]
      },
      {
        index: 4,
        maxBlocks: 8,
        hint: 'Percorra o corredor em U usando "enquanto houver caminho à frente" em cada trecho.',
        map: ['#######', '#>....#', '#####.#', '#####.#', '#####.#', '#F....#', '#######'],
        bestSolution: [
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] }
        ]
      }
    ]
  },
  {
    index: 3,
    name: 'Mundo 4',
    theme: 'Repetir X, enquanto Y for verdadeiro (do-while)',
    description: 'Executar primeiro e verificar a condição ao final.',
    color: '#00897B',
    scenes: [
      {
        caption: 'No laço <span style="color:#FF8A3D">do-while</span>, o robô executa os comandos primeiro e testa a condição no final.',
        visualHtml: '<span style="font-size:70px">🤖▶️❓</span>'
      },
      {
        caption:
          '<span style="color:#FF8A3D">repetir ... enquanto houver caminho à frente</span>: garante ao menos uma execução antes de checar a parede.',
        visualHtml:
          '<span class="mb d">repetir<span class="in"><span class="mb a">andar</span></span>enquanto houver caminho à frente</span>'
      },
      {
        caption:
          '<span style="color:#FF8A3D">repetir ... enquanto não chegar na bandeira</span>: repete o bloco e confere se já alcançou a bandeira.',
        visualHtml:
          '<span class="mb d">repetir<span class="in"><span class="mb a">andar</span><span class="mb v">virar à direita ⟳</span></span>enquanto não chegar na bandeira</span>'
      }
    ],
    levels: [
      {
        index: 0,
        maxBlocks: 2,
        hint: 'Use "repetir ... enquanto houver caminho à frente" com andar dentro.',
        map: ['#######', '#######', '#######', '#>....F', '#######', '#######', '#######'],
        bestSolution: [
          { type: 'lb_faca_enquanto', body: [{ type: 'lb_andar' }] }
        ]
      },
      {
        index: 1,
        maxBlocks: 5,
        hint: 'Use do-while no primeiro trecho, vire à direita e use do-while até a bandeira.',
        map: ['#######', '#>...##', '####.##', '####.##', '####.##', '####F##', '#######'],
        bestSolution: [
          { type: 'lb_faca_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_faca_enquanto', body: [{ type: 'lb_andar' }] }
        ]
      },
      {
        index: 2,
        maxBlocks: 8,
        hint: 'Suba até o topo, vire à direita, atravesse e desça até a bandeira.',
        map: ['#######', '#.....#', '#.###.#', '#.###.#', '#.###.#', '#^###F#', '#######'],
        bestSolution: [
          { type: 'lb_faca_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_faca_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_faca_enquanto', body: [{ type: 'lb_andar' }] }
        ]
      },
      {
        index: 3,
        maxBlocks: 5,
        hint: 'Coloque o padrão de um degrau dentro de "repetir ... enquanto não chegar na bandeira".',
        map: ['#######', '#>.####', '##..###', '###..##', '####..#', '#####F#', '#######'],
        bestSolution: [
          {
            type: 'lb_faca_ate',
            body: [
              { type: 'lb_andar' },
              { type: 'lb_dir' },
              { type: 'lb_andar' },
              { type: 'lb_esq' }
            ]
          }
        ]
      },
      {
        index: 4,
        maxBlocks: 8,
        hint: 'O robô começa olhando para a esquerda: percorra os 3 corredores com do-while.',
        map: ['#######', '#....F#', '#.#####', '#.#####', '#....<#', '#######', '#######'],
        bestSolution: [
          { type: 'lb_faca_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_faca_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_faca_enquanto', body: [{ type: 'lb_andar' }] }
        ]
      }
    ]
  },
  {
    index: 4,
    name: 'Mundo 5',
    theme: 'Laços aninhados e combinações',
    description: 'Combinar for, while e do-while — inclusive um laço dentro do outro.',
    color: '#D84315',
    scenes: [
      {
        caption: 'Um laço pode ficar <span style="color:#FF8A3D">dentro de outro laço</span>! Chamamos isso de laço aninhado.',
        visualHtml:
          '<span class="mb r">repetir 3 vezes<span class="in"><span class="mb r">repetir 4 vezes<span class="in"><span class="mb a">andar</span></span></span><span class="mb v">virar à direita ⟳</span></span></span>'
      },
      {
        caption: 'Você pode combinar <span style="color:#FF8A3D">for</span>, <span style="color:#C2185B">while</span> e <span style="color:#2BA898">do-while</span> para resolver labirintos com poucos blocos.',
        visualHtml:
          '<span class="mb w">enquanto não chegar na bandeira, repetir<span class="in"><span class="mb w">enquanto houver caminho à frente, repetir<span class="in"><span class="mb a">andar</span></span></span><span class="mb v">virar à direita ⟳</span></span></span>'
      },
      {
        caption: 'Todos os blocos estão liberados. Encontre a solução mais elegante!',
        visualHtml: '<span style="font-size:70px">🤖🏆🚩</span>'
      }
    ],
    levels: [
      {
        index: 0,
        maxBlocks: 4,
        hint: 'Aninhe um "repetir 4 vezes" dentro de um "repetir 3 vezes" com uma virada.',
        map: ['#######', '#>....#', '#####.#', '#####.#', '#####.#', '#F....#', '#######'],
        bestSolution: [
          {
            type: 'lb_repetir',
            repeatCount: 3,
            body: [
              { type: 'lb_repetir', repeatCount: 4, body: [{ type: 'lb_andar' }] },
              { type: 'lb_dir' }
            ]
          }
        ]
      },
      {
        index: 1,
        maxBlocks: 4,
        hint: 'Os 3 corredores têm tamanhos diferentes: combine for por fora e while por dentro.',
        map: ['#######', '#>....#', '#####.#', '#####.#', '###F..#', '#######', '#######'],
        bestSolution: [
          {
            type: 'lb_repetir',
            repeatCount: 3,
            body: [
              { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] },
              { type: 'lb_dir' }
            ]
          }
        ]
      },
      {
        index: 2,
        maxBlocks: 4,
        hint: 'Espiral horária: aninhe "enquanto houver caminho" dentro de "enquanto não chegar na bandeira".',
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
      },
      {
        index: 3,
        maxBlocks: 4,
        hint: 'Espiral anti-horária: use do-while aninhado virando sempre à esquerda.',
        map: ['#######', '#.....#', '#.###.#', '#.#F#.#', '#.#.#.#', '#...#^#', '#######'],
        bestSolution: [
          {
            type: 'lb_faca_ate',
            body: [
              { type: 'lb_faca_enquanto', body: [{ type: 'lb_andar' }] },
              { type: 'lb_esq' }
            ]
          }
        ]
      },
      {
        index: 4,
        maxBlocks: 10,
        hint: 'Desafio final: combine for para os 2 degraus iniciais com while e do-while nos corredores finais.',
        map: ['#######', '#>.####', '##..###', '###...#', '#####.#', '#####F#', '#######'],
        bestSolution: [
          {
            type: 'lb_repetir',
            repeatCount: 2,
            body: [
              { type: 'lb_andar' },
              { type: 'lb_dir' },
              { type: 'lb_andar' },
              { type: 'lb_esq' }
            ]
          },
          { type: 'lb_enquanto', body: [{ type: 'lb_andar' }] },
          { type: 'lb_dir' },
          { type: 'lb_faca_enquanto', body: [{ type: 'lb_andar' }] }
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
