/**
 * Controlador de navegação entre as telas da SPA (#s-inicio, #s-mundos,
 * #s-video, #s-fase, #s-professor e #s-turma). Escuta cliques em elementos [data-go],
 * aplica guardas de autenticação/perfil e dispara callbacks de ciclo de vida.
 */
const hooks = {
  canEnter: () => true,
  onLeaveVideo: () => {},
  onEnterWorlds: () => {},
  onEnterProfessor: () => {},
  onEnterTurma: () => {},
  onEnterPerfil: () => {},
  onEnterLevel: () => {}
};

export function registerNavigationHooks(newHooks) {
  Object.assign(hooks, newHooks);
}

export function go(screenId) {
  const guardResult = hooks.canEnter(screenId);
  if (guardResult === false) return;
  const targetScreen = typeof guardResult === 'string' ? guardResult : screenId;

  document.querySelectorAll('.screen').forEach((screen) => {
    screen.classList.toggle('show', screen.id === `s-${targetScreen}`);
  });
  document.querySelectorAll('.overlay').forEach((overlay) => {
    overlay.classList.remove('show');
  });

  if (targetScreen !== 'video') {
    hooks.onLeaveVideo();
  }
  if (targetScreen === 'mundos') {
    hooks.onEnterWorlds();
  }
  if (targetScreen === 'professor') {
    hooks.onEnterProfessor();
  }
  if (targetScreen === 'turma') {
    hooks.onEnterTurma();
  }
  if (targetScreen === 'perfil') {
    hooks.onEnterPerfil();
  }
  if (targetScreen === 'fase') {
    setTimeout(() => hooks.onEnterLevel(), 30);
  }
}

export function initNavigation() {
  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-go]');
    if (target) {
      go(target.dataset.go);
    }
  });
}
