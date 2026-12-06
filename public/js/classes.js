/**
 * Controlador do Sistema de Turmas (#s-turma, gestão na Área do Professor
 * e entrada/visualização de turma pelo Aluno).
 */
import { api } from './api.js';
import { isTeacher, setPlayer, state } from './state.js';
import { go } from './navigation.js';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildInviteLink(code) {
  return `${window.location.origin}/?convite=${encodeURIComponent(code)}`;
}

function formatRankBadge(rank) {
  if (rank === 1) return '🥇 1º';
  if (rank === 2) return '🥈 2º';
  if (rank === 3) return '🥉 3º';
  return `#${rank}`;
}

export function openClassScreen(classId) {
  state.currentClassId = classId;
  go('turma');
}

export async function renderTeacherClasses() {
  const container = document.getElementById('p-turmas');
  if (!container) return;
  container.innerHTML = '<p class="muted">Carregando turmas...</p>';

  try {
    const classes = await api.listClasses();
    if (!classes.length) {
      container.innerHTML = '<p class="muted">Você ainda não possui turmas. Crie sua primeira turma acima.</p>';
      return;
    }

    container.innerHTML = classes
      .map(
        (cls) => `
          <div class="class-card">
            <div class="class-card-info">
              <h3>${escapeHtml(cls.name)}</h3>
              <p class="muted" style="margin:0;font-size:14px">
                ${cls.studentCount} aluno${cls.studentCount === 1 ? '' : 's'} ·
                ${cls.teacherCount} professor${cls.teacherCount === 1 ? '' : 'es'} ·
                Código: <b>${escapeHtml(cls.inviteCode)}</b>
              </p>
            </div>
            <button type="button" class="btn" data-open-class="${escapeHtml(cls.id)}">Abrir turma</button>
          </div>
        `
      )
      .join('');
  } catch (err) {
    console.error(err);
    container.innerHTML = '<p class="muted">Erro ao carregar turmas.</p>';
  }
}

export async function renderStudentClassBar() {
  const bar = document.getElementById('student-class-bar');
  const joinBox = document.getElementById('student-join-box');
  const myClassBox = document.getElementById('student-my-class-box');
  const classNameEl = document.getElementById('student-class-name');
  const feedbackEl = document.getElementById('join-feedback');
  if (!bar || !state.player || isTeacher()) return;

  if (feedbackEl) {
    feedbackEl.textContent = '';
    feedbackEl.classList.add('hidden');
  }

  try {
    const classes = await api.listClasses();
    const myClass = classes[0] || null;
    if (myClass) {
      state.currentClassId = myClass.id;
      classNameEl.textContent = myClass.name;
      joinBox.classList.add('hidden');
      myClassBox.classList.remove('hidden');
    } else {
      joinBox.classList.remove('hidden');
      myClassBox.classList.add('hidden');
    }
  } catch (err) {
    console.error('Erro ao verificar turma do aluno:', err);
  }
}

export async function renderClassDetail() {
  const titleEl = document.getElementById('t-title');
  const subtitleEl = document.getElementById('t-subtitle');
  const teacherPanel = document.getElementById('t-teacher-panel');
  const rankingContainer = document.getElementById('t-ranking');

  if (!state.currentClassId) {
    go(isTeacher() ? 'professor' : 'mundos');
    return;
  }

  rankingContainer.innerHTML = '<p class="muted">Carregando progresso e ranking...</p>';

  try {
    const detail = await api.getClassDetail(state.currentClassId);
    titleEl.textContent = detail.name;
    subtitleEl.textContent =
      `Professores: ${detail.teachers.map((t) => t.name).join(', ')} · ` +
      `${detail.studentCount} aluno${detail.studentCount === 1 ? '' : 's'}`;

    const teacher = isTeacher();
    teacherPanel.classList.toggle('hidden', !teacher);

    if (teacher) {
      document.getElementById('t-invite-code').textContent = detail.inviteCode || '-';
      document.getElementById('t-invite-link').value = detail.inviteCode
        ? buildInviteLink(detail.inviteCode)
        : '';

      const teachersListEl = document.getElementById('t-teachers-list');
      const canRemove = detail.teachers.length > 1;
      teachersListEl.innerHTML = detail.teachers
        .map(
          (t) => `
            <li>
              <span><b>${escapeHtml(t.name)}</b> <small class="muted">(${escapeHtml(t.email)})</small></span>
              <button
                type="button"
                class="btn ghost btn-sm"
                data-remove-teacher="${escapeHtml(t.id)}"
                ${canRemove ? '' : 'disabled title="Toda turma precisa de pelo menos 1 professor"'}
              >Remover</button>
            </li>
          `
        )
        .join('');
    }

    if (!detail.ranking.length) {
      rankingContainer.innerHTML = '<p class="muted">Nenhum aluno matriculado nesta turma ainda.</p>';
      return;
    }

    const rows = detail.ranking
      .map((student) => {
        const pct = student.totalLevels > 0 ? (student.completedLevels / student.totalLevels) * 100 : 0;
        const isMe = state.player && state.player.id === student.id;
        const unlockedBadges = (student.badges || []).filter((b) => b.unlocked);
        const badgesHtml = unlockedBadges.length
          ? unlockedBadges
              .map((b) => `<span class="rank-badge-icon" title="${escapeHtml(b.title)}">${b.icon}</span>`)
              .join('')
          : '<span class="muted">-</span>';
        return `
          <tr class="${isMe ? 'me-row' : ''}">
            <td><b>${formatRankBadge(student.rank)}</b></td>
            <td><b>${escapeHtml(student.name)}</b>${isMe ? ' <span class="me-tag">Você</span>' : ''}</td>
            <td>
              <div style="display:flex;gap:10px;align-items:center">
                <div class="pbar"><i style="width:${pct}%"></i></div>
                ${student.completedLevels}/${student.totalLevels}
              </div>
            </td>
            <td>${student.totalStars} ★ de ${student.maxStars}</td>
            <td><div class="rank-badges">${badgesHtml}</div></td>
            <td>${escapeHtml(student.lastLevel || '-')}</td>
          </tr>
        `;
      })
      .join('');

    rankingContainer.innerHTML = `
      <div class="table-wrap">
        <table>
          <tr>
            <th>Posição</th>
            <th>Aluno</th>
            <th>Fases concluídas</th>
            <th>Estrelas</th>
            <th>Medalhas</th>
            <th>Última fase</th>
          </tr>
          ${rows}
        </table>
      </div>
    `;
  } catch (err) {
    console.error(err);
    rankingContainer.innerHTML = `<p class="muted">${escapeHtml(err.message || 'Erro ao carregar turma.')}</p>`;
  }
}

async function copyText(text, feedbackEl, label) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    }
    feedbackEl.textContent = `${label} copiado!`;
    feedbackEl.classList.remove('hidden');
    setTimeout(() => feedbackEl.classList.add('hidden'), 2500);
  } catch {
    feedbackEl.textContent = `Copie manualmente: ${text}`;
    feedbackEl.classList.remove('hidden');
  }
}

export function initClassControls() {
  // Criar turma (Professor)
  const createForm = document.getElementById('form-create-class');
  const createInput = document.getElementById('new-class-name');
  const createError = document.getElementById('create-class-error');

  if (createForm) {
    createForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      createError.classList.add('hidden');
      const name = createInput.value.trim();
      if (name.length < 2) {
        createError.textContent = 'Informe um nome com pelo menos 2 caracteres.';
        createError.classList.remove('hidden');
        return;
      }

      try {
        await api.createClass(name);
        createInput.value = '';
        await renderTeacherClasses();
      } catch (err) {
        createError.textContent = err.message || 'Não foi possível criar a turma.';
        createError.classList.remove('hidden');
      }
    });
  }

  // Abrir turma (lista do professor)
  document.addEventListener('click', (event) => {
    const openBtn = event.target.closest('[data-open-class]');
    if (openBtn) {
      openClassScreen(openBtn.dataset.openClass);
    }
  });

  // Voltar da tela da turma
  const backBtn = document.getElementById('t-voltar');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      go(isTeacher() ? 'professor' : 'mundos');
    });
  }

  // Aluno: entrar em turma por código
  const joinBtn = document.getElementById('b-join-class');
  const joinInput = document.getElementById('join-code-input');
  const joinFeedback = document.getElementById('join-feedback');
  if (joinBtn) {
    joinBtn.addEventListener('click', async () => {
      const code = joinInput.value.trim();
      joinFeedback.classList.add('hidden');
      if (!code) {
        joinFeedback.textContent = 'Digite o código da turma.';
        joinFeedback.classList.remove('hidden');
        return;
      }

      try {
        const result = await api.joinClass(code);
        setPlayer(result.user);
        state.currentClassId = result.joinedClass.id;
        joinInput.value = '';
        await renderStudentClassBar();
      } catch (err) {
        joinFeedback.textContent = err.message || 'Não foi possível entrar na turma.';
        joinFeedback.classList.remove('hidden');
      }
    });
  }

  // Aluno: abrir minha turma e ranking
  const openMyClassBtn = document.getElementById('b-open-my-class');
  if (openMyClassBtn) {
    openMyClassBtn.addEventListener('click', () => {
      if (state.currentClassId) {
        openClassScreen(state.currentClassId);
      }
    });
  }

  // Professor: copiar código, copiar link, regenerar convite
  const inviteMsg = document.getElementById('t-invite-msg');
  const copyCodeBtn = document.getElementById('b-copy-code');
  const copyLinkBtn = document.getElementById('b-copy-link');
  const regenBtn = document.getElementById('b-regen-invite');

  if (copyCodeBtn) {
    copyCodeBtn.addEventListener('click', () => {
      const code = document.getElementById('t-invite-code').textContent.trim();
      if (code && code !== '-') copyText(code, inviteMsg, 'Código');
    });
  }

  if (copyLinkBtn) {
    copyLinkBtn.addEventListener('click', () => {
      const link = document.getElementById('t-invite-link').value.trim();
      if (link) copyText(link, inviteMsg, 'Link de convite');
    });
  }

  if (regenBtn) {
    regenBtn.addEventListener('click', async () => {
      if (!state.currentClassId) return;
      try {
        await api.regenerateInvite(state.currentClassId);
        await renderClassDetail();
        inviteMsg.textContent = 'Novo código gerado!';
        inviteMsg.classList.remove('hidden');
        setTimeout(() => inviteMsg.classList.add('hidden'), 2500);
      } catch (err) {
        inviteMsg.textContent = err.message || 'Erro ao gerar novo código.';
        inviteMsg.classList.remove('hidden');
      }
    });
  }

  // Professor: exportar relatório CSV da turma
  const exportCsvBtn = document.getElementById('b-export-csv');
  if (exportCsvBtn) {
    exportCsvBtn.addEventListener('click', () => {
      if (!state.currentClassId || !isTeacher()) return;
      window.location.href = `/api/classes/export?id=${encodeURIComponent(state.currentClassId)}`;
    });
  }

  // Professor: adicionar e remover professores da turma
  const addTeacherForm = document.getElementById('form-add-teacher');
  const addTeacherEmail = document.getElementById('add-teacher-email');
  const teacherMsg = document.getElementById('t-teacher-msg');

  if (addTeacherForm) {
    addTeacherForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      teacherMsg.classList.add('hidden');
      const email = addTeacherEmail.value.trim();
      if (!email || !state.currentClassId) return;

      try {
        await api.addClassTeacher(state.currentClassId, email);
        addTeacherEmail.value = '';
        await renderClassDetail();
      } catch (err) {
        teacherMsg.textContent = err.message || 'Erro ao adicionar professor.';
        teacherMsg.classList.remove('hidden');
      }
    });
  }

  document.addEventListener('click', async (event) => {
    const removeBtn = event.target.closest('[data-remove-teacher]');
    if (!removeBtn || !state.currentClassId) return;
    teacherMsg.classList.add('hidden');
    const teacherId = removeBtn.dataset.removeTeacher;

    try {
      await api.removeClassTeacher(state.currentClassId, teacherId);
      if (state.player && teacherId === state.player.id) {
        state.currentClassId = null;
        go('professor');
      } else {
        await renderClassDetail();
      }
    } catch (err) {
      teacherMsg.textContent = err.message || 'Erro ao remover professor.';
      teacherMsg.classList.remove('hidden');
    }
  });
}
