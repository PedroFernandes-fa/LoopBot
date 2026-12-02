import { state } from './state.js';

let audioCtx = null;

function beep(freq, duration = 0.08, type = 'square', volume = 0.06, delay = 0) {
  if (!state.soundOn) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = audioCtx || new AudioContextClass();
    const start = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // Ignore Web Audio errors when blocked
  }
}

export const sound = {
  step: () => beep(520, 0.07),
  turn: () => beep(380, 0.07, 'triangle'),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.18, 'triangle', 0.08, i * 0.12)),
  error: () => {
    beep(160, 0.35, 'sawtooth', 0.08);
    beep(110, 0.4, 'sawtooth', 0.06, 0.1);
  }
};

export function initSoundToggle() {
  const btn = document.getElementById('f-som');
  btn.addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    btn.textContent = state.soundOn ? '🔊 Som' : '🔇 Sem som';
  });
}
