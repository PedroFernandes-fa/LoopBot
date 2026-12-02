/**
 * Sintetizador de efeitos sonoros usando Web Audio API (sem arquivos MP3).
 * Gera os sons de encaixar/remover blocos, passo do robô, virada, vitória e erro,
 * além de destravar o AudioContext no primeiro clique/toque e controlar o botão de Som.
 */
import { state } from './state.js';

let audioCtx = null;

function ensureAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function beep(freq, duration = 0.08, type = 'square', volume = 0.06, delay = 0) {
  if (!state.soundOn) return;
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // Ignore Web Audio errors when blocked
  }
}

export const sound = {
  unlock: () => {
    try {
      ensureAudioContext();
    } catch {
      // Ignore unlock errors
    }
  },
  snap: () => beep(660, 0.045, 'triangle', 0.07),
  remove: () => beep(260, 0.055, 'triangle', 0.05),
  step: () => beep(520, 0.07),
  turn: () => beep(380, 0.07, 'triangle'),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.18, 'triangle', 0.08, i * 0.12)),
  error: () => {
    beep(160, 0.35, 'sawtooth', 0.08);
    beep(110, 0.4, 'sawtooth', 0.06, 0.1);
  }
};

export function initSoundToggle() {
  const unlockOnce = () => {
    sound.unlock();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });

  const btn = document.getElementById('f-som');
  btn.addEventListener('click', () => {
    sound.unlock();
    state.soundOn = !state.soundOn;
    btn.textContent = state.soundOn ? '🔊 Som' : '🔇 Sem som';
  });
}
