/**
 * Controlador da página de Perfil (#s-perfil).
 * Exibe os dados da conta autenticada (nome, e-mail, tipo de conta, data de criação),
 * resumo de progresso nas fases e as turmas vinculadas ao usuário.
 */
import { api } from './api.js';
import { getRoleLabel, isTeacher, setPlayer, state } from './state.js';
import { go } from './navigation.js';
import { openClassScreen } from './classes.js';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getInitials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDate(iso) {
  if (!iso) return '-';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export async function renderProfile() {
  const container = document.getElementById('pf-content');
  if (!container) return;

  container.innerHTML = '<p class="muted">Carregando informações do perfil...</p>';

  try {
    const [freshUser, classes] = await Promise.all([
      api.me().catch(() => state.player),
      api.listClasses().catch(() => [])
    ]);

    if (!freshUser) {
      go('inicio');
      return;
    }

    setPlayer(freshUser);

    const teacher = freshUser.role === 'teacher';
    const pct = freshUser.totalLevels > 0
      ? Math.round((freshUser.completedLevels / freshUser.totalLevels) * 100)
      : 0;

    let classesHtml = '';
    if (teacher) {
      if (!classes.length) {
        classesHtml = '<p class="muted" style="margin:0">Você ainda não criou nem participa de nenhuma turma.</p>';
      } else {
        classesHtml = `
          <ul class="profile-classes-list">
            ${classes
              .map(
                (cls) => `
                  <li>
                    <span>
                      <b>${escapeHtml(cls.name)}</b>
                      <small class="muted"> · ${cls.studentCount} aluno${cls.studentCount === 1 ? '' : 's'} · Código: ${escapeHtml(cls.inviteCode || '-')}</small>
                    </span>
                    <button type="button" class="btn btn-sm" data-profile-class="${escapeHtml(cls.id)}">Abrir</button>
                  </li>
                `
              )
              .join('')}
          </ul>
        `;
      }
    } else if (classes.length) {
      const cls = classes[0];
      classesHtml = `
        <div class="profile-student-class">
          <div>
            <b>${escapeHtml(cls.name)}</b>
            <p class="muted" style="margin:2px 0 0;font-size:13px">
              Professores: ${escapeHtml((cls.teachers || []).map((t) => t.name).join(', ') || '-')}
            </p>
          </div>
          <button type="button" class="btn btn-sm" data-profile-class="${escapeHtml(cls.id)}">Ver turma e ranking</button>
        </div>
      `;
    } else {
      classesHtml = '<p class="muted" style="margin:0">Você ainda não está matriculado em nenhuma turma.</p>';
    }

    container.innerHTML = `
      <div class="profile-grid">
        <div class="profile-card">
          <div class="profile-header">
            <div class="profile-avatar" aria-hidden="true">${escapeHtml(getInitials(freshUser.name))}</div>
            <div>
              <h3>${escapeHtml(freshUser.name)}</h3>
              <span class="role-badge profile-role">${escapeHtml(getRoleLabel(freshUser.role))}</span>
            </div>
          </div>
          <dl class="profile-details">
            <div>
              <dt>E-mail</dt>
              <dd>${escapeHtml(freshUser.email)}</dd>
            </div>
            <div>
              <dt>Tipo de conta</dt>
              <dd>${escapeHtml(getRoleLabel(freshUser.role))}</dd>
            </div>
            <div>
              <dt>Conta criada em</dt>
              <dd>${escapeHtml(formatDate(freshUser.createdAt))}</dd>
            </div>
            <div>
              <dt>Privilégios</dt>
              <dd>${teacher ? 'Criar/gerenciar turmas, convites, fases desbloqueadas e melhores soluções' : 'Jogar fases, salvar progresso, participar de turma e ver ranking'}</dd>
            </div>
          </dl>
        </div>

        <div class="profile-card">
          <h3>Progresso no LoopBot</h3>
          <div class="profile-stats">
            <div class="stat">
              <b>${freshUser.completedLevels}/${freshUser.totalLevels}</b>
              fases concluídas (${pct}%)
            </div>
            <div class="stat">
              <b>${freshUser.totalStars} ★</b>
              de ${freshUser.maxStars} estrelas
            </div>
          </div>
          <div class="pbar" style="width:100%;height:12px"><i style="width:${pct}%"></i></div>
          <p class="muted" style="margin:10px 0 0;font-size:14px">
            Última fase concluída: <b>${escapeHtml(freshUser.lastLevel || 'Nenhuma fase concluída ainda')}</b>
          </p>
        </div>
      </div>

      <div class="profile-card" style="margin-top:16px">
        <h3>Medalhas (${freshUser.badgeCount || 0}/${(freshUser.badges || []).length})</h3>
        <div class="badges-grid">
          ${(freshUser.badges || [])
            .map(
              (b) => `
                <div class="badge-card${b.unlocked ? ' unlocked' : ' locked'}">
                  <span class="badge-icon" aria-hidden="true">${b.icon}</span>
                  <div>
                    <b>${escapeHtml(b.title)}</b>
                    <p>${escapeHtml(b.description)}</p>
                    ${b.unlocked && b.unlockedAt ? `<small>Conquistada em ${escapeHtml(formatDate(b.unlockedAt))}</small>` : '<small>Bloqueada</small>'}
                  </div>
                </div>
              `
            )
            .join('')}
        </div>
      </div>

      <div class="profile-card" style="margin-top:16px">
        <h3>${teacher ? 'Minhas turmas' : 'Minha turma'}</h3>
        ${classesHtml}
      </div>
    `;
  } catch (err) {
    console.error(err);
    container.innerHTML = '<p class="muted">Erro ao carregar dados do perfil.</p>';
  }
}

export function initProfileControls() {
  const backBtn = document.getElementById('pf-voltar');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      go(isTeacher() ? 'professor' : 'mundos');
    });
  }

  document.addEventListener('click', (event) => {
    const classBtn = event.target.closest('[data-profile-class]');
    if (classBtn) {
      openClassScreen(classBtn.dataset.profileClass);
    }
  });
}
