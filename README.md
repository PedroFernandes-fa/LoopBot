# LoopBot (Node.js + Vercel)

Aplicação educacional para ensinar laços de repetição programando um robô com blocos (Blockly), refatorada em arquitetura modular **100% Node.js (ES Modules)** pronta para deploy direto na **Vercel**, sem dependências externas obrigatórias.

**Acesse online:** https://loop-bot-blue.vercel.app/

## Estrutura do Projeto

```text
LoopBot/
├── package.json              # Scripts dev e test (Node.js >= 20)
├── vercel.json               # Configuração da Vercel e cache para o Blockly
├── scripts/
│   └── dev-server.js         # Servidor HTTP local (dev)
├── lib/
│   ├── worlds-catalog.js     # Catálogo dos 3 mundos, cenas introdutórias e 9 fases
│   ├── simulator.js          # Simulador do robô, estrelas e blocos economizados
│   ├── storage.js            # Persistência (arquivo local / Upstash Redis / fallback)
│   └── http-helpers.js       # Helpers de JSON e parsing de body
├── api/                      # Vercel Serverless Functions
│   ├── health.js             # GET /api/health
│   ├── worlds.js             # GET /api/worlds
│   ├── players.js            # GET / POST / DELETE /api/players
│   └── simulate.js           # POST /api/simulate
├── public/                   # Frontend estático servido pela Vercel CDN
│   ├── index.html
│   ├── css/                  # base.css, screens.css, game.css
│   ├── vendor/               # blockly_compressed.js, pt-br.js
│   └── js/                   # api.js, state.js, sound.js, navigation.js, worlds.js,
│                             # video.js, blockly-setup.js, game.js, professor.js, main.js
└── tests/
    ├── simulator.test.js     # Testes unitários do simulador
    └── api.test.js           # Testes de integração dos endpoints HTTP
```

## Como executar localmente

```powershell
node scripts/dev-server.js
```

Acesse: **http://localhost:3000**

Para rodar todos os testes:

```powershell
node --test
```
