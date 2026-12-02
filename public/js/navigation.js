/**
 * Controlador de navegação entre as telas da SPA (#s-inicio, #s-mundos,
 * #s-video, #s-fase e #s-professor). Escuta cliques em elementos [data-go]
 * e dispara callbacks de ciclo de vida ao entrar ou sair de cada tela.
 */
const hooks = {
  onLeaveVideo: () => {},
  onEnterWorlds: () => {},
  onEnterProfessor: () => {},
  onEnterLevel: () => {}
};

export function registerNavigationHooks(newHooks) {
  Object.assign(hooks, newHooks);
}

export function go(screenId) {
  document.querySelectorAll('.screen').forEach((screen) => {
    screen.classList.toggle('show', screen.id === `s-${screenId}`);
  });
  document.querySelectorAll('.overlay').forEach((overlay) => {
    overlay.classList.remove('show');
  });

  if (screenId !== 'video') {
    hooks.onLeaveVideo();
  }
  if (screenId === 'mundos') {
    hooks.onEnterWorlds();
  }
  if (screenId === 'professor') {
    hooks.onEnterProfessor();
  }
  if (screenId === 'fase') {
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
