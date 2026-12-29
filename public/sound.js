/** Small synthesised table sounds. No audio files. */
let ctx = null, on = true;
export const unlock = () => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); };
export const setSound = v => { on = v; };

function tone(f, at, len, vol = .12, type = 'sine', to = f) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02);
}
function noise(at, len, vol, freq, q = 1) {
  const n = Math.ceil(ctx.sampleRate * len), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f).connect(g).connect(ctx.destination); s.start(ctx.currentTime + at);
}
const wood = (at = 0, v = 1) => { noise(at, .06, .5 * v, 900, 2); tone(190, at, .09, .2 * v, 'sine', 90); };
const glass = (at, f) => { tone(f, at, 1.1, .07); tone(f * 2.76, at, .7, .035); tone(f * 5.4, at, .3, .015); };
const S = {
  tile: () => { noise(0, .04, .4, 2600, 3); tone(1250, 0, .12, .05); }, pawn: () => wood(), served: () => { glass(0, 1500); wood(.12, .6); },
  deal: () => [0, .09, .18, .27].forEach(t => noise(t, .05, .4, 2200, 2)), draw: () => noise(0, .18, .3, 1800, .7), flip: () => { noise(0, .22, .35, 1400, .6); wood(.2, .5); },
  fork: () => { tone(2350, 0, .5, .08, 'triangle'); tone(3900, 0, .35, .04); wood(.02, .8); }, swap: () => { noise(0, .4, .2, 1100, .5); glass(.35, 1900); },
  candle: () => { noise(0, .35, .25, 3200, .6); tone(520, .2, .6, .06); }, right: () => [523, 659, 784].forEach((f, i) => tone(f, i * .09, .5, .1, 'triangle')),
  wrong: () => { tone(233, 0, .28, .13, 'triangle', 200); tone(175, .2, .45, .13, 'triangle', 140); }, toast: () => { glass(0, 1870); glass(.07, 2240); glass(.5, 1690); },
  win: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * .13, .9, .1, 'triangle')); glass(.8, 1870); glass(.9, 2240); },
  knock: () => { wood(0, 1.6); wood(.16, 1.6); wood(.32, 1.8); }, gong: () => { tone(180, 0, 1.8, .16); tone(271, 0, 1.2, .08); }, undo: () => tone(420, 0, .18, .08, 'sine', 260), sit: () => { wood(0, .7); wood(.14, .5); },
};
export const play = k => { if (on && ctx?.state === 'running') S[k]?.(); };
