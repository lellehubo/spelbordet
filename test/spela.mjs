// Plays with real browsers and fake cameras. Usage: node test/spela.mjs [baseURL] [relay]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('/opt/npm-tools/node_modules/playwright'); } })();
const BASE = process.argv[2] || 'http://127.0.0.1:8080', RELAY = process.argv.includes('relay'), OUT = 'shots'; mkdirSync(OUT, { recursive: true });
const errs = [], log = (...a) => console.log(...a);
const b = await chromium.launch({ ...(process.env.HTTPS_PROXY && BASE.startsWith('https') ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
async function sit(name, place, code, vp, touch) {
  const c = await b.newContext({ viewport: vp, hasTouch: !!touch, isMobile: !!touch, permissions: ['camera', 'microphone'] }), p = await c.newPage();
  p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(name + ' konsol: ' + m.text()); });
  await p.goto(BASE + '/?' + (RELAY ? 'rela&' : '') + (code ? 'bord=' + code : '')); if (!code) { await p.screenshot({ path: `${OUT}/0-hall.png` }); await p.click('#new'); }
  await p.fill('#names', name); await p.fill('#place', place); await p.waitForTimeout(500); if (!code) await p.screenshot({ path: `${OUT}/1-plats.png` });
  await p.click('#sit .btn.big'); await p.waitForSelector('#bar .codebtn'); return p;
}
const st = p => p.evaluate(() => window.__lb.S), shot = async (ps, n) => { for (const [k, p] of Object.entries(ps)) await p.screenshot({ path: `${OUT}/${n}-${k}.png` }); };
const A = await sit('Lelle, Kerstin', 'Stockholm', '', { width: 1280, height: 760 }), code = (await st(A)).code;
const B = await sit('Anna, Peder', 'Skellefteå', code, { width: 1180, height: 820 }), C = await sit('Kerstin', 'stockholm', code, { width: 390, height: 844 }, true);
const all = { laptop: A, platta: B, mobil: C };
await A.waitForFunction(() => [...window.__lb.mesh.peers.values()].some(p => p.state === 'connected'), null, { timeout: 25000 });
await A.waitForFunction(() => { const v = document.querySelector('.face:not(.self) video'); return v && v.videoWidth > 0; }, null, { timeout: 15000 });
const rtc = async p => p.evaluate(async () => { const out = []; for (const [id, x] of window.__lb.mesh.peers) { const s = [...(await x.pc.getStats()).values()], pair = s.find(r => r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded'); out.push({ st: x.state, typ: s.find(r => r.id === pair?.localCandidateId)?.candidateType, bild: s.find(r => r.type === 'inbound-rtp' && r.kind === 'video')?.framesDecoded, ljud: s.find(r => r.type === 'inbound-rtp' && r.kind === 'audio')?.packetsReceived }); } return out; });
await A.waitForTimeout(2500); log('video', { A: await rtc(A), B: await rtc(B), C: await rtc(C) });
const audio = p => p.evaluate(() => ({ mic: window.__lb.mesh.stream.getAudioTracks()[0].enabled, hörs: [...document.querySelectorAll('.face:not(.self) video')].filter(v => !v.muted).length }));
log('ljud', { A: await audio(A), B: await audio(B), C: await audio(C) }); await shot(all, '2-lobby');
await A.click('[data-set=length][data-v=kort]'); await A.click('.start'); await A.waitForSelector('.own .hand .tile'); await A.waitForTimeout(400); await shot(all, '3-duka');
async function lay(p) {
  for (let i = 0; i < 4; i++) {
    const t = p.locator('.own .hand .tile').first(), pl = p.locator(`.own .plate[data-slot="${i}"]`), a = await t.boundingBox(), z = await pl.boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move((a.x + z.x) / 2, z.y, { steps: 4 }); await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 4 }); if (!i) await p.screenshot({ path: `${OUT}/4-drag.png` }); await p.mouse.up(); await p.waitForTimeout(650);
  }
}
await lay(B); for (let i = 0; i < 4; i++) { await C.locator('.own .hand .tile').first().tap(); await C.locator(`.own .plate[data-slot="${i}"]`).tap(); await C.waitForTimeout(250); }
log('dukat', (await st(A)).game.teams.map(t => t.plates.map(x => x?.cat)));
await A.click('#prompt .btn'); await B.click('#prompt .btn'); await A.waitForTimeout(800); await shot(all, '5-kort');
const own = { t0: A, t1: B }; let guard = 0, forks = 0, swaps = 0, drags = 0, seen = new Set();
while (guard++ < 700) {
  const s = await st(A), g = s.game, T = g.turn, snap = async k => { if (!seen.has(k)) { seen.add(k); await A.waitForTimeout(750); await shot(all, k); } };
  if (g.phase === 'over') break;
  const act = T && own[T.team], opp = T && own[T.team === 't0' ? 't1' : 't0'], oid = T && (T.team === 't0' ? 't1' : 't0');
  const go = async (p, sel) => { await p.waitForFunction(r => window.__lb.S.rev >= r, s.rev); await p.click(sel, { timeout: 5000 }); await A.waitForFunction(r => window.__lb.S.rev > r, s.rev, { timeout: 6000 }); };
  if (g.phase === 'place') { const t = g.teams.find(t => !t.ready), p = own[t.id]; if (t.hand.length) { await p.waitForFunction(r => window.__lb.S.rev >= r, s.rev); await p.locator('.own .hand .tile').first().click(); await go(p, `.own .plate[data-slot="${t.plates.findIndex(x => !x)}"]`); } else await go(p, '#prompt .btn'); }
  else if (g.phase === 'card') {
    if (!swaps && g.teams.find(t => t.id === 't0').spoon) { swaps++; await A.click('.own .tool.spoon'); await A.waitForTimeout(200); await A.screenshot({ path: `${OUT}/6-skicka.png` }); await A.click('#mine .plate[data-slot="3"] .tile'); await A.click('#others .plate[data-slot="3"] .tile'); await A.waitForTimeout(700); continue; }
    await go(opp, '#prompt .btn:has-text("Läs kortet")');
  } else if (g.phase === 'question') {
    await snap('7-fraga');
    if (forks < 3 && !T.forks.length && g.teams.find(t => t.id === oid).forks) {
      forks++; await opp.waitForSelector('.tool.fork.can'); const f = await opp.locator('.own .tool.fork').boundingBox(), c = await opp.locator('.card').boundingBox();
      await opp.mouse.move(f.x + 12, f.y + 20); await opp.mouse.down(); await opp.mouse.move(f.x, c.y + c.height, { steps: 5 }); await opp.mouse.move(c.x + c.width / 2, c.y + c.height * .7, { steps: 6 }); await opp.mouse.up(); await A.waitForFunction(r => window.__lb.S.rev > r, s.rev, { timeout: 4000 }); continue;
    }
    await go(act, '#prompt .btn:has-text("Vi har svarat")');
  } else if (g.phase === 'counter') { await snap('8-mothugg'); await go(A, '#prompt .btn'); }
  else if (g.phase === 'judge') { await snap('9-dom'); const f = T.verdict === null ? null : T.forks.find(f => f.verdict === null), p = f ? own[f.team === 't0' ? 't1' : 't0'] : opp; await go(p, f ? '#prompt .yes' : forks < 3 && T.forks.length ? '#prompt .no' : Math.random() < .7 ? '#prompt .yes' : '#prompt .no'); }
  else if (g.phase === 'move') {
    const m = T.moves[0], p = own[m.team], t = g.teams.find(t => t.id === m.team); await p.waitForFunction(r => window.__lb.S.rev >= r, s.rev); await p.waitForTimeout(150);
    if (drags < 3) {
      drags++; const q = await p.evaluate(([id, to]) => { const r = document.querySelector('#boardwrap').getBoundingClientRect(), a = document.querySelector(`.pawn[data-team="${id}"]`).getBoundingClientRect(), g = window.__lb.geo, z = g.pts[Math.max(0, Math.min(to, g.pts.length - 1))]; return { a: [a.x + a.width / 2, a.y + a.height / 2], b: [r.x + z.x, r.y + z.y - g.cell * .25] }; }, [m.team, t.pos + m.steps]);
      await p.mouse.move(...q.a); await p.mouse.down(); await p.mouse.move(...q.b, { steps: 8 }); await snap('10-flytt'); await p.mouse.up(); await A.waitForFunction(r => window.__lb.S.rev > r, s.rev, { timeout: 4000 });
    } else await go(p, '#prompt .btn');
  }
}
const e = (await st(A)).game; log('slut', { steg: guard, runda: e.round, fas: e.phase, pos: e.teams.map(t => t.pos), gafflar: forks, byten: swaps, drag: drags });
await A.waitForTimeout(2600); await shot(all, '11-vinst');
await A.click('#prompt .btn'); await A.waitForTimeout(500); await B.click('#cheers'); await A.waitForTimeout(900); await shot(all, '12-skal'); await A.waitForTimeout(3500);
await A.click('#menu'); await A.waitForTimeout(300); await A.screenshot({ path: `${OUT}/13-meny.png` }); await A.click('#mr'); await A.waitForTimeout(200); await A.screenshot({ path: `${OUT}/14-regler.png` }); await A.click('.shutx');
await A.click('#whisper'); await B.waitForTimeout(400); log('viskar', await audio(A), await B.locator('.face .tag:visible').allTextContents()); await A.click('#whisper');
// reload in the middle of a game: same seat, video returns
await B.reload(); await B.click('#back'); await B.waitForSelector('#bar .codebtn'); await B.waitForFunction(() => [...window.__lb.mesh.peers.values()].filter(p => p.state === 'connected').length === 2, null, { timeout: 25000 }); log('omladdning', await rtc(B), (await st(B)).mine);
log('fel', errs); await b.close(); process.exit(errs.length || e.phase !== 'over' ? 1 : 0);
