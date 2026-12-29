// Board camera: an extra phone films the real board for the other place. Usage: node test/kamera.mjs [baseURL]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('/opt/npm-tools/node_modules/playwright'); } })();
const BASE = process.argv[2] || 'http://127.0.0.1:8080', errs = [];
const b = await chromium.launch({ ...(process.env.HTTPS_PROXY && BASE.startsWith('https') ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const open = async (n, code, w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, permissions: ['camera', 'microphone'] }), p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); await p.goto(BASE + (code ? '/?bord=' + code : '/')); if (!code) await p.click('#new'); return p; };
const sit = async (p, n, pl) => { await p.fill('#names', n); await p.fill('#place', pl); await p.click('#sit .btn.big'); await p.waitForSelector('#bar .codebtn'); };
const L = await open('L', '', 1280, 760); await sit(L, 'Lelle, Kerstin', 'Stockholm'); const code = await L.evaluate(() => window.__lb.S.code);
const A = await open('A', code, 1180, 820); await sit(A, 'Anna', 'Skellefteå'); const P = await open('P', code, 390, 844); await sit(P, 'Peder', 'Skellefteå');
const K = await open('K', code, 844, 390); await K.fill('#place', 'Stockholm'); await K.click('#ascam'); await K.waitForSelector('#camself h2');
const seen = p => p.waitForFunction(() => { const v = document.querySelector('#live:not([hidden]) video'); return v && v.videoWidth > 0; }, null, { timeout: 30000 }); await seen(A); await seen(P); await A.waitForTimeout(1500);
await A.waitForTimeout(600); await A.screenshot({ path: 'shots/k-riktigt.png' }); console.log('utan parti:', await A.locator('#prompt p').textContent());
await L.click('[data-set=deck][data-v=lada]'); await L.waitForSelector('#cats'); await L.waitForTimeout(400); await L.screenshot({ path: 'shots/k-lobby.png' }); await L.click('.start');
await A.waitForSelector('.own .hand .tile');
console.log('ser brädet', await A.evaluate(() => { const v = document.querySelector('#live video'); return [v.videoWidth, v.videoHeight]; }), 'Lelle ser knappen:', await L.isVisible('#livebtn'), '| ansikten hos Anna:', await A.locator('.face:not(.self)').count(), '|', await K.locator('.seen').textContent());
await A.screenshot({ path: 'shots/k-platta.png' }); await P.screenshot({ path: 'shots/k-mobil.png' }); await K.screenshot({ path: 'shots/k-kamera.png' });
await A.click('#live button'); await A.waitForTimeout(500); await A.screenshot({ path: 'shots/k-stor.png' }); await A.click('#live button'); await K.click('#crot'); await A.waitForSelector('#live[data-rot="1"]');
for (const p of [L, A]) { for (let i = 0; i < 4; i++) { await p.locator('.own .hand .tile').first().click(); await p.locator(`.own .plate[data-slot="${i}"]`).click(); await p.waitForFunction(i => window.__lb.S.teams.find(t => t.id === window.__lb.S.mine[0]).plates[i], i); } await p.locator('#prompt .btn').click(); }
await L.waitForFunction(() => window.__lb.S.game.phase === 'card'); await L.click('#prompt .btn'); await A.waitForFunction(() => window.__lb.S.game.phase === 'question'); await A.waitForTimeout(700); await A.screenshot({ path: 'shots/k-fraga-live.png' });
await A.click('#livebtn'); await A.waitForSelector('#cardwrap .card'); await A.waitForTimeout(800); await A.screenshot({ path: 'shots/k-fraga.png' });
await K.click('#cout'); await A.waitForSelector('#livebtn', { state: 'hidden' }); console.log('kameran bort, fel', errs); await b.close(); process.exit(errs.length ? 1 : 0);
