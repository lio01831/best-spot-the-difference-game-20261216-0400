// Tiny synthesized sound effects (WebAudio oscillators, no audio files).
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, t0, dur, type = 'sine', gain = 0.12) {
  const ac = ensure();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + t0);
  g.gain.setValueAtTime(gain, ac.currentTime + t0);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(ac.currentTime + t0);
  osc.stop(ac.currentTime + t0 + dur + 0.02);
}

export const sfx = {
  found(streak = 0) { const b = 660 + Math.min(streak, 8) * 45; tone(b, 0, 0.14, 'sine', 0.14); tone(b * 1.5, 0.07, 0.18, 'sine', 0.11); },
  wrong() { tone(150, 0, 0.2, 'square', 0.05); tone(118, 0.05, 0.22, 'square', 0.045); },
  hint() { tone(1175, 0, 0.16, 'triangle', 0.1); tone(1568, 0.1, 0.22, 'triangle', 0.09); },
  click() { tone(520, 0, 0.06, 'triangle', 0.07); },
  complete() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.12)); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.13, 0.34, 'triangle', 0.12)); },
};
