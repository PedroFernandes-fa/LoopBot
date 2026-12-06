/**
 * Controlador de autenticação no frontend (Login, Cadastro, validação
 * visual de senha forte, fluxo de convite de turma, Logout e visibilidade por perfil).
 */
import { api } from './api.js';
import {
  clearPendingInvite,
  clearPlayer,
  getRoleLabel,
  isAuthenticated,
  isTeacher,
  setPlayer,
  state
} from './state.js';
import { go } from './navigation.js';

export function checkPasswordStrength(password) {
  const value = typeof password === 'string' ? password : '';
  return {
    minLength: value.length >= 8,
    hasLowercase: /[a-z]/.test(value),
    hasUppercase: /[A-Z]/.test(value),
    hasNumber: /\d/.test(value),
    hasSymbol: /[^A-Za-z0-9]/.test(value)
  };
}

function showError(el, message) {
  el.textContent = message;
  el.classList.remove('hidden');
}

function hideError(el) {
  el.textContent = '';
  el.classList.add('hidden');
}

let setAuthTabFn = () => {};

export function syncAuthUI() {
  const loggedIn = isAuthenticated();
  const teacher = isTeacher();

  document.getElementById('auth-card').classList.toggle('hidden', loggedIn);
  document.getElementById('auth-welcome').classList.toggle('hidden', !loggedIn);

  if (loggedIn) {
    document.getElementById('welcome-name').textContent = state.player.name;
    document.getElementById('welcome-role').textContent = getRoleLabel(state.player.role);
  }

  document.querySelectorAll('.teacher-only').forEach((el) => {
    el.classList.toggle('hidden', !teacher);
  });

  document.querySelectorAll('.student-only').forEach((el) => {
    el.classList.toggle('hidden', !loggedIn || teacher);
  });

  applyPendingInviteUI();
}

export function applyPendingInviteUI() {
  const banner = document.getElementById('invite-banner');
  const classNameEl = document.getElementById('invite-class-name');
  const studentRadio = document.querySelector('input[name="reg-role"][value="student"]');
  const teacherRadio = document.querySelector('input[name="reg-role"][value="teacher"]');
  const teacherOption = teacherRadio ? teacherRadio.closest('.role-option') : null;

  if (!banner) return;

  if (state.pendingInvite && !isAuthenticated()) {
    classNameEl.textContent = state.pendingInvite.name;
    banner.classList.remove('hidden');
    if (studentRadio) studentRadio.checked = true;
    if (teacherRadio) teacherRadio.disabled = true;
    if (teacherOption) teacherOption.classList.add('disabled');
    setAuthTabFn('register');
  } else {
    banner.classList.add('hidden');
    if (teacherRadio) teacherRadio.disabled = false;
    if (teacherOption) teacherOption.classList.remove('disabled');
  }
}

function updatePasswordChecklist(password) {
  const checks = checkPasswordStrength(password);
  document.querySelectorAll('#pwd-rules li').forEach((li) => {
    const rule = li.dataset.rule;
    li.classList.toggle('ok', Boolean(checks[rule]));
  });
  return Object.values(checks).every(Boolean);
}

export function initAuthControls({ onAuthSuccess }) {
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const formLogin = document.getElementById('form-login');
  const formRegister = document.getElementById('form-register');
  const loginError = document.getElementById('login-error');
  const regError = document.getElementById('reg-error');
  const regPassword = document.getElementById('reg-password');

  function switchTab(mode) {
    const isLogin = mode === 'login';
    tabLogin.classList.toggle('active', isLogin);
    tabRegister.classList.toggle('active', !isLogin);
    tabLogin.setAttribute('aria-selected', String(isLogin));
    tabRegister.setAttribute('aria-selected', String(!isLogin));
    formLogin.classList.toggle('hidden', !isLogin);
    formRegister.classList.toggle('hidden', isLogin);
    hideError(loginError);
    hideError(regError);
  }

  setAuthTabFn = switchTab;

  tabLogin.addEventListener('click', () => switchTab('login'));
  tabRegister.addEventListener('click', () => switchTab('register'));

  regPassword.addEventListener('input', () => {
    updatePasswordChecklist(regPassword.value);
  });

  formLogin.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideError(loginError);

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
      showError(loginError, 'Preencha e-mail e senha para entrar.');
      return;
    }

    const submitBtn = document.getElementById('b-login');
    submitBtn.disabled = true;
    try {
      const user = await api.login({ email, password });
      setPlayer(user);
      syncAuthUI();
      formLogin.reset();
      await onAuthSuccess(user);
    } catch (err) {
      showError(loginError, err.message || 'Não foi possível entrar.');
    } finally {
      submitBtn.disabled = false;
    }
  });

  formRegister.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideError(regError);

    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const inviteCode = state.pendingInvite ? state.pendingInvite.inviteCode : '';
    const roleInput = formRegister.querySelector('input[name="reg-role"]:checked');
    const role = inviteCode ? 'student' : (roleInput ? roleInput.value : 'student');
    const password = regPassword.value;
    const confirm = document.getElementById('reg-password-confirm').value;

    if (name.length < 2) {
      showError(regError, 'Informe seu nome (mínimo de 2 caracteres).');
      return;
    }
    if (!email) {
      showError(regError, 'Informe um e-mail válido.');
      return;
    }
    if (!updatePasswordChecklist(password)) {
      showError(regError, 'A senha precisa atender a todos os requisitos de segurança acima.');
      return;
    }
    if (password !== confirm) {
      showError(regError, 'As senhas digitadas não coincidem.');
      return;
    }

    const submitBtn = document.getElementById('b-register');
    submitBtn.disabled = true;
    try {
      const result = await api.register({ name, email, password, role, inviteCode });
      setPlayer(result.user);
      if (result.joinedClass) {
        state.currentClassId = result.joinedClass.id;
        clearPendingInvite();
      }
      syncAuthUI();
      formRegister.reset();
      updatePasswordChecklist('');
      await onAuthSuccess(result.user, { joinedClass: result.joinedClass });
    } catch (err) {
      showError(regError, err.message || 'Não foi possível criar a conta.');
    } finally {
      submitBtn.disabled = false;
    }
  });

  document.addEventListener('click', async (event) => {
    const logoutBtn = event.target.closest('[data-logout]');
    if (!logoutBtn) return;

    try {
      await api.logout();
    } catch (err) {
      console.error('Erro ao encerrar sessão:', err);
    } finally {
      clearPlayer();
      syncAuthUI();
      go('inicio');
    }
  });
}
