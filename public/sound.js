/** Quiet synthesised cues. */
let ctx = null, on = true;
export const unlock = () => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); };
export const setSound = v => { on = v; };
const tone = (f, at, len, vol = .1, type = 'sine') => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02); };
/** A blast: a hard crack, falling thunder and falling sparks. */
const blast = () => {
  const n = ctx.sampleRate * 1.3, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(110, t + .9); g.gain.value = .55; s.connect(f).connect(g).connect(ctx.destination); s.start();
  const o = ctx.createOscillator(), k = ctx.createGain(); o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(34, t + .6); k.gain.setValueAtTime(.5, t); k.gain.exponentialRampToValueAtTime(.0001, t + .8); o.connect(k).connect(ctx.destination); o.start(); o.stop(t + .85);
  [1900, 2500, 1500, 2100].forEach((x, i) => tone(x, .22 + i * .09, .16, .03, 'triangle'));
};
const S = { tile: () => tone(900, 0, .06, .05), read: () => tone(520, 0, .2, .07), challenge: blast, swap: () => { tone(600, 0, .12); tone(450, .1, .2); }, write: () => tone(700, 0, .15), right: () => [523, 659, 784].forEach((f, i) => tone(f, i * .08, .4, .09, 'triangle')), wrong: () => { tone(220, 0, .22, .12, 'triangle'); tone(175, .16, .35, .12, 'triangle'); }, pawn: () => tone(240, 0, .1, .12), round: () => { tone(440, 0, .15); tone(660, .1, .25); }, win: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * .12, .8, .1, 'triangle')), gong: () => tone(196, 0, 1.6, .15), undo: () => tone(300, 0, .12, .07) };
export const play = k => { if (on && ctx?.state === 'running') S[k]?.(); };
