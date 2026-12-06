/**
 * Catálogo e motor de avaliação de medalhas (conquistas) do LoopBot.
 * Avalia automaticamente o progresso e estatísticas do usuário para
 * desbloquear medalhas sem depender de chamadas extras.
 */
import { TOTAL_LEVELS, WORLDS } from './worlds-catalog.js';

function isWorldCompleted(progress, worldIndex) {
  const world = WORLDS[worldIndex];
  if (!world) return false;
  return world.levels.every((_, levelIndex) => (progress[`${worldIndex}-${levelIndex}`] || 0) > 0);
}

function isWorldPerfect(progress, worldIndex) {
  const world = WORLDS[worldIndex];
  if (!world) return false;
  return world.levels.every((_, levelIndex) => (progress[`${worldIndex}-${levelIndex}`] || 0) >= 3);
}

export const BADGE_CATALOG = [
  {
    id: 'first_win',
    icon: '🚀',
    title: 'Primeiro Passo',
    description: 'Conclua sua primeira fase no LoopBot.',
    check: (progress) => Object.keys(progress).length >= 1
  },
  {
    id: 'world_1',
    icon: '🧭',
    title: 'Mestre da Sequência',
    description: 'Conclua todas as fases do Mundo 1.',
    check: (progress) => isWorldCompleted(progress, 0)
  },
  {
    id: 'world_2',
    icon: '🔁',
    title: 'Mestre do For',
    description: 'Conclua todas as fases do Mundo 2.',
    check: (progress) => isWorldCompleted(progress, 1)
  },
  {
    id: 'world_3',
    icon: '❓',
    title: 'Mestre do While',
    description: 'Conclua todas as fases do Mundo 3.',
    check: (progress) => isWorldCompleted(progress, 2)
  },
  {
    id: 'world_4',
    icon: '▶️',
    title: 'Mestre do Do-While',
    description: 'Conclua todas as fases do Mundo 4.',
    check: (progress) => isWorldCompleted(progress, 3)
  },
  {
    id: 'world_5',
    icon: '🏆',
    title: 'Arquiteto de Laços',
    description: 'Conclua todas as fases do Mundo 5.',
    check: (progress) => isWorldCompleted(progress, 4)
  },
  {
    id: 'perfect_world',
    icon: '⭐',
    title: 'Perfeccionista',
    description: 'Conquiste 3 estrelas em todas as fases de um mundo.',
    check: (progress) => WORLDS.some((_, worldIndex) => isWorldPerfect(progress, worldIndex))
  },
  {
    id: 'no_hint_5',
    icon: '🧠',
    title: 'Sem Dicas',
    description: 'Conclua 5 fases diferentes sem abrir a dica.',
    check: (_progress, stats) => Array.isArray(stats?.noHintLevels) && stats.noHintLevels.length >= 5
  },
  {
    id: 'all_stars',
    icon: '👑',
    title: 'Lenda do LoopBot',
    description: `Conquiste 3 estrelas em todas as ${TOTAL_LEVELS} fases.`,
    check: (progress) => {
      const totalStars = Object.values(progress).reduce((acc, v) => acc + v, 0);
      return Object.keys(progress).length >= TOTAL_LEVELS && totalStars >= TOTAL_LEVELS * 3;
    }
  }
];

export function evaluateUserBadges(user) {
  const progress = user?.progress || {};
  const stats = user?.stats || {};
  const existing = user?.badges && typeof user.badges === 'object' ? { ...user.badges } : {};
  const newlyUnlocked = [];
  const now = new Date().toISOString();

  for (const badge of BADGE_CATALOG) {
    if (!existing[badge.id] && badge.check(progress, stats)) {
      existing[badge.id] = now;
      newlyUnlocked.push({
        id: badge.id,
        icon: badge.icon,
        title: badge.title,
        description: badge.description,
        unlockedAt: now
      });
    }
  }

  return { badgesMap: existing, newlyUnlocked };
}

export function getBadgesForUser(user) {
  const progress = user?.progress || {};
  const stats = user?.stats || {};
  const stored = user?.badges && typeof user.badges === 'object' ? user.badges : {};

  return BADGE_CATALOG.map((badge) => {
    const unlockedAt = stored[badge.id] || null;
    const unlocked = Boolean(unlockedAt) || badge.check(progress, stats);
    return {
      id: badge.id,
      icon: badge.icon,
      title: badge.title,
      description: badge.description,
      unlocked,
      unlockedAt
    };
  });
}
