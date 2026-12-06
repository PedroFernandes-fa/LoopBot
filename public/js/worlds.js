/**
 * Renderização da tela de seleção de mundos (#s-mundos).
 * Calcula quais mundos e fases estão liberados com base nas estrelas do jogador
 * e constrói os cartões e botões de cada fase.
 */
import { getRoleLabel, isTeacher, state } from './state.js';

function completedInWorld(worldIndex) {
  const world = state.worlds[worldIndex];
  if (!world) return 0;
  return world.levels.filter((_, i) => state.player.progress[`${worldIndex}-${i}`]).length;
}

function isWorldUnlocked(worldIndex) {
  if (isTeacher()) return true;
  if (worldIndex === 0) return true;
  const prevWorld = state.worlds[worldIndex - 1];
  return prevWorld && completedInWorld(worldIndex - 1) >= prevWorld.levels.length;
}

export function renderWorlds(onSelectLevel) {
  if (!state.player) return;
  document.getElementById('ola').textContent = `${state.player.name} (${getRoleLabel(state.player.role)})`;
  const container = document.getElementById('worlds');
  container.innerHTML = '';

  state.worlds.forEach((world, worldIndex) => {
    const unlocked = isWorldUnlocked(worldIndex);
    const card = document.createElement('div');
    card.className = `world${unlocked ? '' : ' locked'}`;
    card.style.borderTopColor = world.color;

    card.innerHTML = `
      <h3>${world.name}${unlocked ? '' : ' 🔒'}</h3>
      <span class="what">${world.theme}</span>
      <span class="muted" style="font-size:15px">${world.description}</span>
      ${unlocked ? '' : `<span style="font-size:13px;font-weight:700;color:${world.color}">Conclua o mundo anterior para liberar</span>`}
      <div class="levels"></div>
    `;

    const levelsEl = card.querySelector('.levels');
    world.levels.forEach((_, levelIndex) => {
      const stars = state.player.progress[`${worldIndex}-${levelIndex}`] || 0;
      const canPlay =
        isTeacher() ||
        (unlocked && (levelIndex === 0 || Boolean(state.player.progress[`${worldIndex}-${levelIndex - 1}`])));

      const btn = document.createElement('button');
      btn.className = `lv${stars ? ' done' : ''}`;
      btn.disabled = !canPlay;
      btn.innerHTML = `${levelIndex + 1}<small>${stars ? '★'.repeat(stars) : ''}</small>`;
      btn.addEventListener('click', () => onSelectLevel(worldIndex, levelIndex));
      levelsEl.appendChild(btn);
    });

    container.appendChild(card);
  });
}
