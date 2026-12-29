// Four phones, two homes, everyone for themselves. Usage: node test/fyra.mjs [baseURL] [relay]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('/opt/npm-tools/node_modules/playwright'); } })();
const BASE = process.argv[2]?.startsWith('http') ? process.argv[2] : 'http://127.0.0.1:8080', RELAY = process.argv.includes('relay'), errs = [];
const b = await chromium.launch({ ...(process.env.HTTPS_PROXY && BASE.startsWith('https') ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
let code; const P = {};
for (const [n, pl] of [['Lelle', 'Stockholm'], ['Kerstin', 'Stockholm'], ['Anna', 'Skellefteå'], ['Peder', 'Skellefteå']]) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, permissions: ['camera', 'microphone'] }), p = P[n] = await c.newPage();
  p.on('pageerror', e => errs.push(n + ': ' + e.message)); await p.goto(`${BASE}/?${RELAY ? 'rela&' : ''}${code ? 'bord=' + code : ''}`); if (!code) await p.click('#new');
  await p.fill('#names', n); await p.fill('#place', pl); await p.click('#sit .btn.big'); await p.waitForSelector('#bar .codebtn'); code ||= await p.evaluate(() => window.__lb.S.code);
}
const { Lelle: L, Kerstin: K, Anna: A, Peder: D } = P, st = p => p.evaluate(() => window.__lb.S), shot = (p, n) => p.screenshot({ path: `shots/f-${n}.png` });
await L.waitForFunction(() => { const x = [...window.__lb.mesh.peers.values()]; return x.length === 2 && x.every(p => p.state === 'connected'); }, null, { timeout: 30000 }); await L.waitForTimeout(3000);
console.log('länkar', await L.evaluate(async () => { const o = []; for (const x of window.__lb.mesh.peers.values()) { const s = [...(await x.pc.getStats()).values()], q = s.find(r => r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded'); o.push([s.find(r => r.id === q?.localCandidateId)?.candidateType, s.find(r => r.type === 'inbound-rtp' && r.kind === 'video')?.framesDecoded, Math.round(q?.currentRoundTripTime * 1000) + ' ms']); } return o; }));
await L.click('[data-set=form][data-v=person]'); await L.waitForFunction(() => window.__lb.S.teams.length === 4); await shot(L, 'lobby'); await L.click('.start'); await L.waitForSelector('.own .hand .tile'); await shot(A, 'duka');
for (const p of Object.values(P)) { for (let i = 0; i < 4; i++) { await p.locator('.own .hand .tile').first().tap(); await p.locator(`.own .plate[data-slot="${i}"]`).tap(); await p.waitForFunction(i => window.__lb.S.teams.find(t => t.id === window.__lb.S.mine[0]).plates[i], i); } await p.locator('#prompt .btn').tap(); }
await L.waitForFunction(() => window.__lb.S.game.phase === 'card'); await L.waitForTimeout(700); await shot(K, 'kort'); await K.tap('#prompt .btn'); await L.waitForTimeout(900);
await K.tap('.own .tool.fork'); await K.waitForTimeout(200); await A.tap('.own .tool.fork'); await L.waitForTimeout(900); await shot(D, 'gafflar'); await shot(L, 'svarar');
await D.tap('[data-view=bord]'); await D.waitForTimeout(600); await shot(D, 'bordsvy'); await D.setViewportSize({ width: 844, height: 390 }); await D.waitForTimeout(600); await shot(D, 'liggande'); await D.tap('[data-view=folj]'); await D.waitForTimeout(600); await shot(D, 'liggande-folj');
await L.tap('#prompt .btn'); await L.waitForFunction(() => window.__lb.S.game.phase === 'counter'); await K.tap('#prompt .btn'); await K.waitForSelector('#prompt .no'); await K.tap('#prompt .no'); await L.waitForSelector('#prompt .yes'); await L.waitForTimeout(700); await L.tap('#prompt .yes'); await L.waitForFunction(() => window.__lb.S.game.phase === 'move'); await L.waitForTimeout(700); await shot(K, 'flytt'); await D.waitForTimeout(300); await shot(D, 'liggande-flytt');
const m = (await st(L)).game.turn.moves; console.log('flyttar', m, 'förväntat: Kerstin +2, Anna får tillbaka gaffeln');
// the audio device of Stockholm vanishes: Kerstin's phone must take over sound
await L.context().close(); await K.waitForFunction(() => { const s = window.__lb.S; return s.audio.Stockholm === JSON.parse(localStorage['lb.id']).id; }, null, { timeout: 8000 });
console.log('ljudet tog över', await K.evaluate(() => ({ mic: window.__lb.mesh.stream.getAudioTracks()[0].enabled, hörs: [...document.querySelectorAll('.face:not(.self) video')].filter(v => !v.muted).length })));
console.log('fel', errs); await b.close(); process.exit(errs.length ? 1 : 0);
