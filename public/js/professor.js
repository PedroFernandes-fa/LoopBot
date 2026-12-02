/**
 * Controlador da Área do Professor (#s-professor).
 * Carrega a lista de alunos e progresso via /api/players, verifica o status
 * de persistência em /api/health e implementa a confirmação em 2 cliques
 * para o botão "Apagar progresso".
 */
import { api } from './api.js';
import { state } from './state.js';

let clearArmed = false;

function escapeHtml(value) {
  return String(value).replace(/[<>&]/g, '');
}

export async function renderProfessor() {
  const container = document.getElementById('p-tabela');
  container.innerHTML = '<p class="muted">Carregando progresso...</p>';

  try {
    const [players, health] = await Promise.all([
      api.listPlayers(),
      api.getHealth().catch(() => null)
    ]);

    const noticeHtml =
      health && health.storage === 'memory'
        ? '<p class="muted" style="margin:0 0 12px;font-size:13px;color:var(--brown)">Aviso: banco na nuvem (Upstash Redis) ainda não conectado — o progresso fica salvo apenas neste dispositivo.</p>'
        : '';

    if (!players.length) {
      container.innerHTML = `${noticeHtml}<p class="muted">Ninguém jogou ainda.</p>`;
      return;
    }

    const rows = players
      .map((p) => {
        const pct = p.totalLevels > 0 ? (p.completedLevels / p.totalLevels) * 100 : 0;
        return `
          <tr>
            <td><b>${escapeHtml(p.name)}</b></td>
            <td>
              <div style="display:flex;gap:10px;align-items:center">
                <div class="pbar"><i style="width:${pct}%"></i></div>
                ${p.completedLevels}/${p.totalLevels}
              </div>
            </td>
            <td>${p.totalStars} ★ de ${p.maxStars}</td>
            <td>${escapeHtml(p.lastLevel || '-')}</td>
          </tr>
        `;
      })
      .join('');

    container.innerHTML = `
      ${noticeHtml}
      <div class="table-wrap">
        <table>
          <tr>
            <th>Aluno</th>
            <th>Fases concluídas</th>
            <th>Estrelas</th>
            <th>Última fase</th>
          </tr>
          ${rows}
        </table>
      </div>
    `;
  } catch (err) {
    console.error(err);
    container.innerHTML = '<p class="muted">Erro ao carregar dados do servidor.</p>';
  }
}

export function initProfessorControls() {
  const btn = document.getElementById('p-apagar');
  btn.addEventListener('click', async () => {
    if (!clearArmed) {
      clearArmed = true;
      btn.textContent = 'Clique de novo para confirmar';
      setTimeout(() => {
        clearArmed = false;
        btn.textContent = 'Apagar progresso';
      }, 3000);
      return;
    }

    clearArmed = false;
    btn.textContent = 'Apagar progresso';
    try {
      await api.clearAllProgress();
      state.player = {
        ...state.player,
        lastLevel: '',
        progress: {},
        completedLevels: 0,
        totalStars: 0
      };
      await renderProfessor();
    } catch (err) {
      console.error(err);
    }
  });
}
