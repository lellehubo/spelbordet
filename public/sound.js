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
/** A hen: a buzzy throat with a quick rise and fall. */
function cluck(at, f = 420, len = .09, v = .16, up = 1.5) {
  const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * up, t + len * .4); o.frequency.linearRampToValueAtTime(f * .7, t + len);
  b.type = 'bandpass'; b.frequency.value = f * 2.6; b.Q.value = 2.2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(b).connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02);
}
const cackle = (at = 0) => { cluck(at); cluck(at + .13, 400); cluck(at + .25, 430); cluck(at + .4, 520, .42, .24, 1.9); };
const plop = at => { tone(300, at, .13, .2, 'sine', 820); };
const S = {
  tile: () => { cluck(0, 1500, .07, .1, 1.3); cluck(.09, 1700, .06, .08, 1.3); }, pawn: () => { wood(0, .5); cluck(.02, 480, .07, .12); }, served: () => { glass(0, 1500); wood(.12, .6); },
  deal: () => [0, .09, .18, .27].forEach(t => noise(t, .05, .4, 2200, 2)), draw: () => noise(0, .18, .3, 1800, .7), flip: () => { noise(0, .22, .35, 1400, .6); wood(.2, .5); },
  egg: () => { plop(0); cackle(.15); }, swap: () => { noise(0, .3, .25, 900, .5); [.1, .2, .28, .4, .5].forEach((t, i) => cluck(t, 520 + i * 60, .08, .16)); },
  nap: () => { tone(140, 0, .7, .14, 'sawtooth', 90); tone(700, .7, .4, .05, 'sine', 1100); }, right: () => [523, 659, 784].forEach((f, i) => tone(f, i * .09, .5, .1, 'triangle')),
  wrong: () => { cluck(0, 330, .2, .2, 1); cluck(.24, 250, .5, .2, .9); }, toast: () => { glass(0, 1870); glass(.07, 2240); glass(.5, 1690); },
  win: () => { cackle(0); cackle(.9); [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.7 + i * .12, .8, .1, 'triangle')); },
  knock: () => cackle(), gong: () => { tone(180, 0, 1.8, .16); tone(271, 0, 1.2, .08); }, undo: () => tone(420, 0, .18, .08, 'sine', 260), sit: () => { cluck(0); cluck(.12, 460); },
};
export const play = k => { if (on && ctx?.state === 'running') S[k]?.(); };
