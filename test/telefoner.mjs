// Phones only, all four with camera: are all four faces visible during play? Usage: node test/telefoner.mjs [baseURL]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('/opt/npm-tools/node_modules/playwright'); } })(); await import('./scener.mjs');
const BASE = process.argv[2] || 'http://127.0.0.1:8080', errs = [], P = {}; let code;
const b = await chromium.launch({ ...(process.env.HTTPS_PROXY && BASE.startsWith('https') ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), args: ['--use-file-for-fake-video-capture=/tmp/folk.y4m', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
for (const [n, pl, w, h] of [['Lelle', 'Stockholm', 390, 844], ['Kerstin', 'Stockholm', 360, 640], ['Anna', 'Skellefteå', 390, 780], ['Peder', 'Skellefteå', 412, 915]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, permissions: ['camera', 'microphone'] }), p = P[n] = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message));
  await p.goto(BASE + (code ? '/?bord=' + code : '/')); await p.click(code ? '#newseat' : '#new'); await p.fill('#names', n); await p.fill('#place', pl); await p.click('#sit .btn.big'); await p.waitForSelector('#share'); code ||= await p.evaluate(() => window.__lb.S.code);
}
const L = P.Lelle, st = () => L.evaluate(() => window.__lb.S); await L.waitForFunction(() => window.__lb.S.teams.length === 4); await L.click('#content .big');
for (let i = 0; i < 200; i++) {
  const s = await st(), g = s.game, r = s.rev; if (!g) { await L.waitForTimeout(100); continue; } if (g.phase === 'card') break;
  const go = async (p, sel) => { await p.waitForFunction(r => window.__lb.S.rev >= r, r); await p.locator(sel).first().click({ timeout: 8000 }); await L.waitForFunction(r => window.__lb.S.rev > r, r); };
  if (g.phase === 'swap') { await go(P[s.teams.find(t => !t.swapped).name], '#prompt .btn:has-text("Behåll")'); continue; }
  const t = s.teams.find(t => !t.ready), p = P[t.name], have = t.hand.length + t.slots.filter(Boolean).length, used = s.teams.flatMap(t => [...t.hand, ...t.slots.filter(Boolean)].map(b => b.cat));
  if (have < 4) { if (!(await p.evaluate(() => document.querySelector('#dlg').open))) await p.click(`[data-bag="${t.id}"]`); await go(p, `#dlg [data-cat="${s.cats.find(c => !used.includes(c))}"]`); if (have === 3) await p.waitForFunction(() => !document.querySelector('#dlg').open); }
  else if (t.hand.length) { await p.locator('.team.own .hand .tile').first().click(); await go(p, `.team.own li[data-slot="${t.slots.lastIndexOf(null)}"]`); } else await go(p, '#prompt .btn:has-text("Klart")');
}
await L.waitForTimeout(3500); let bad = 0;
for (const n in P) { await P[n].screenshot({ path: `shots/t-${n}.png` }); const v = await P[n].evaluate(() => [...document.querySelectorAll('#faces figure')].map(f => { const r = f.getBoundingClientRect(), v = f.querySelector('video'); return { w: Math.round(r.width), h: Math.round(r.height), inne: r.top >= 0 && r.bottom <= innerHeight, bild: !!v?.videoWidth }; })); if (v.length !== 4 || v.some(x => !x.inne || !x.bild || x.h < 70)) bad++; console.log(n, JSON.stringify(v)); }
console.log('fel', errs, 'telefoner där inte alla fyra syns:', bad); await b.close(); process.exit(errs.length || bad ? 1 : 0);
