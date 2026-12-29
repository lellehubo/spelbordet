// Four people, two homes, everyone for themselves: a whole evening through the real interface.
// Usage: node test/personer.mjs [baseURL] [delad]   ("delad" = one shared screen per home)
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('/opt/npm-tools/node_modules/playwright'); } })();
const BASE = process.argv[2]?.startsWith('http') ? process.argv[2] : 'http://127.0.0.1:8080', SHARED = process.argv.includes('delad'), tag = SHARED ? 'd' : 'p'; mkdirSync('shots', { recursive: true });
const WHO = { // strong subjects, courage to challenge
  Lelle: { s: ['Musik', 'Film', 'Förr i tiden', 'Stockholm', 'Tv-soffan', 'Böcker'], egg: .45 }, Kerstin: { s: ['Naturen', 'Norrut', 'Kroppen', 'Köket', 'Kartan', 'Labbet'], egg: .15 },
  Anna: { s: ['Böcker', 'Språk', 'Konst', 'Köket', 'Myter', 'Baren'], egg: .25 }, Peder: { s: ['Idrott', 'Prylar', 'Rymden', 'Siffror', 'Norrut', 'Labbet'], egg: .35 } };
const knows = (n, cat) => Math.random() < (WHO[n].s.includes(cat) ? .82 : .45), errs = [], finds = new Map(), note = (k, x) => { const f = finds.get(k) || { n: 0, ex: x }; f.n++; finds.set(k, f); };
const b = await chromium.launch({ ...(process.env.HTTPS_PROXY && BASE.startsWith('https') ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
let code; const D = {};
const seats = SHARED ? [['Lelle, Kerstin', 'Stockholm', 1280, 760], ['Anna, Peder', 'Skellefteå', 1180, 820]] : [['Lelle', 'Stockholm', 412, 915], ['Kerstin', 'Stockholm', 390, 844], ['Anna', 'Skellefteå', 360, 740], ['Peder', 'Skellefteå', 390, 844]];
for (const [n, pl, w, h] of seats) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !SHARED, isMobile: !SHARED, permissions: ['camera', 'microphone'] }), p = await c.newPage();
  p.on('pageerror', e => errs.push(n + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push(n + ' konsol: ' + m.text()));
  await p.goto(BASE + (code ? '/?bord=' + code : '/')); if (!code) await p.click('#new'); await p.fill('#names', n); await p.fill('#place', pl); await p.click('#sit .btn.big'); await p.waitForSelector('#bar .codebtn'); code ||= await p.evaluate(() => window.__lb.S.code);
  for (const x of n.split(', ')) D[x] = p;
}
const pages = [...new Set(Object.values(D))], L = D.Lelle, st = p => p.evaluate(() => window.__lb.S), rev = async () => (await st(L)).rev, seen = new Set();
const shoot = async k => { if (seen.has(k)) return; seen.add(k); await L.waitForTimeout(800); for (const [i, p] of pages.entries()) await p.screenshot({ path: `shots/${tag}-${k}-${i}.png` }); };
async function look(phase) { // what would annoy a person looking at this screen?
  for (const [i, p] of pages.entries()) for (const f of await p.evaluate(() => {
    const o = [], vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 1 && r.height > 1; }, q = s => [...document.querySelectorAll(s)].filter(vis), W = innerWidth, H = innerHeight;
    for (const e of q('#prompt .btn,#prompt p,.card,.setting,.tile,.tool,.pawn')) { const r = e.getBoundingClientRect(); if (r.left < -3 || r.right > W + 3 || r.bottom > H + 3) o.push('utanför skärmen: ' + e.className.toString().split(' ')[0] + (e.id || '')); }
    if (document.scrollingElement.scrollLeft || document.querySelector('#room').scrollLeft) o.push('sidan har glidit i sidled');
    for (const e of q('.side[aria-hidden=false] .body')) if (e.scrollHeight > e.clientHeight + 2) o.push('frågan får inte plats på kortet');
    for (const e of q('.tile span')) { const out = getComputedStyle(e).position === 'absolute', home = (out && e.closest('.plate')) || e.parentElement; if (e.getBoundingClientRect().width > home.getBoundingClientRect().width + (out ? 10 : 1)) o.push('ämnesnamn bredare än brickan: ' + e.textContent); }
    const hit = (a, b) => { const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return Math.min(x.right, y.right) - Math.max(x.left, y.left) > 6 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 6; };
    const c = q('.card')[0]; if (c) for (const s of q('.setting')) if (hit(c, s)) o.push('kortet täcker en dukning');
    const S = q('.setting'); S.forEach((a, i) => S.slice(i + 1).forEach(z => hit(a, z) && o.push('dukningar överlappar')));
    for (const e of q('#prompt .btn')) { const r = e.getBoundingClientRect(); if (r.height < 40) o.push('för låg knapp'); }
    return o;
  })) note(f, `${phase}, skärm ${i}`);
}
async function act(p, sel, r) { await p.waitForFunction(r => window.__lb.S.rev >= r && !document.getAnimations().some(a => a.effect?.target?.classList?.contains('tile') && a.playState === 'running' && !(a instanceof CSSAnimation)), r, { timeout: 9000 }); await p.locator(sel).first().click({ timeout: 6000 }); await L.waitForFunction(r => window.__lb.S.rev > r, r, { timeout: 9000 }); }
await L.click('[data-set=form][data-v=person]'); await L.waitForFunction(() => window.__lb.S.teams.length === 4); await shoot('lobby'); await look('lobby'); await L.click('.start'); await L.waitForSelector('.own .hand .tile');
const log = [], T0 = Date.now(), stat = Object.fromEntries(Object.keys(WHO).map(n => [n, { rätt: 0, fel: 0, mothugg: 0, vunna: 0, skålar: 0 }])), readers = {}, qs = []; const looked = new Set(); let guard = 0, swaps = 0, naps = 0, undo = false, gone = false, last = 0;
while (guard++ < 1200) {
  const s = await st(L), g = s.game, T = g.turn, r = s.rev, nm = id => g.teams.find(t => t.id === id).name, pg = id => D[nm(id)], btn = (id, t) => `#prompt .btn:has-text("${t}")`;
  if (g.phase === 'over') break; if (Date.now() - T0 > 480000) { note('hann inte klart', g.phase); break; }
  if (g.phase !== last) { last = g.phase; const k = g.phase + g.round + (T?.slot ?? ''); if (!looked.has(k) && !(await L.evaluate(() => document.body.classList.contains('toasting')))) { looked.add(k); await L.waitForTimeout(800); if (!(await L.evaluate(() => document.body.classList.contains('toasting')))) await look(g.phase); } }
  if (g.phase === 'place') {
    const t = g.teams.find(t => !t.ready), p = pg(t.id), me = `.setting.own[data-team="${t.id}"]`; if (g.teams.every(t => t.hand.length === 4)) await shoot('duka');
    if (t.hand.length) { const v = b => WHO[t.name].s.indexOf(b.cat) < 0 ? 0 : 1, b0 = [...t.hand].sort((a, z) => v(z) - v(a))[0], slot = [3, 2, 1, 0].find(i => !t.plates[i]); await p.waitForFunction(r => window.__lb.S.rev >= r, r); await p.locator(`${me} .tile[data-tile="${b0.id}"]`).click(); await act(p, `${me} .plate[data-slot="${slot}"]`, r); }
    else await act(p, SHARED ? btn(0, t.name) + `, ${btn(0, 'är klar')}` : '#prompt .btn', r);
  } else if (g.phase === 'card') {
    const me = nm(T.team), cat = g.teams.find(t => t.id === T.team).plates[T.slot].cat; await shoot('kort');
    const thief = g.teams.find(t => t.fox && t.id !== T.team && T.slot === 0 && Math.random() < .2);
    if (thief && swaps < 4) { const bad = thief.plates.map((x, i) => [x, i]).filter(([x, i]) => !thief.done[i] && !WHO[thief.name].s.includes(x.cat)).pop(), other = g.teams.filter(t => t !== thief).flatMap(t => t.plates.map((x, i) => [x, i, t])).find(([x, i, t]) => !t.done[i] && WHO[thief.name].s.includes(x.cat));
      if (bad && other) { const p = pg(thief.id); await p.waitForFunction(r => window.__lb.S.rev >= r, r); await p.click(`.setting.own[data-team="${thief.id}"] .tool.fox`); await shoot('skicka'); await p.locator(`.tile[data-tile="${bad[0].id}"]`).click(); await act(p, `.tile[data-tile="${other[0].id}"]`, r); swaps++; log.push(`${thief.name} skickar runt: ${bad[0].cat} mot ${other[0].cat}`); continue; } }
    const rd = nm(T.reader); readers[me] = rd; await act(D[rd], btn(0, 'Läs kortet'), r);
    if (!gone && !SHARED && g.round === 2) { gone = true; await D.Peder.reload(); await D.Peder.click('#back'); await D.Peder.waitForSelector('#prompt p'); const m = (await st(D.Peder)).mine; log.push('Peders mobil laddades om mitt i en fråga, han styr fortfarande ' + m); if (m.length !== 1) note('tappade sin plats', 'omladdning'); }
  } else if (g.phase === 'question') {
    const me = nm(T.team), cat = g.teams.find(t => t.id === T.team).plates[T.slot].cat; if (!qs.includes(T.q.q)) qs.push(T.q.q); else if (!T.eggs.length && T.seen !== T.q.q) {}
    const ch = g.teams.filter(t => t.id !== T.team && t.eggs && !T.eggs.some(f => f.team === t.id) && WHO[t.name].s.includes(cat) && !WHO[me].s.includes(cat) && Math.random() < WHO[t.name].egg * 1.6).slice(0, 1)[0];
    if (ch && T.eggs.length < 3) { await act(pg(ch.id), `.setting.own[data-team="${ch.id}"] .tool.egg`, r); stat[ch.name].mothugg++; if (T.eggs.length) await shoot('tvagafflar'); else await shoot('gaffel'); continue; }
    await shoot('fraga'); const t = g.teams.find(t => t.id === T.team); if (t.nap && !WHO[me].s.includes(cat) && T.slot === 3) { await act(pg(T.team), `.setting.own[data-team="${T.team}"] .tool.nap`, r); naps++; log.push(`${me} tänder ljuset i ${cat}`); continue; }
    await act(pg(T.team), btn(0, 'har svarat'), r);
  } else if (g.phase === 'counter') { await shoot('motsvar'); await act(pg(T.reader), btn(0, 'Vänd kortet'), r); }
  else if (g.phase === 'judge') {
    await shoot('dom'); const cat = g.teams.find(t => t.id === T.team).plates[T.slot].cat, f = T.verdict === null ? null : T.eggs.find(f => f.verdict === null), who = f ? nm(f.team) : nm(T.team), ok = knows(who, cat), judge = Object.keys(WHO).find(n => n !== who && D[n] !== D[who]);
    await act(D[judge], ok ? '#prompt .yes' : '#prompt .no', r);
    if (f) { if (ok) stat[who].vunna++; } else stat[who][ok ? 'rätt' : 'fel']++; log.push(`R${g.round} ${who} ${f ? 'mothugg' : `${T.slot + 1}:an`} ${cat}: ${ok ? 'rätt' : 'fel'}`);
    if (!undo && g.round === 1 && ok && !f) { undo = true; const r2 = await rev(); await act(D.Anna, '.undo', r2); log.push('Anna ångrar domen, bordet dömer om'); stat[who].rätt--; }
  } else if (g.phase === 'move') { const m = T.moves[0]; await shoot('flytt'); await act(pg(m.team), SHARED ? btn(0, 'Flytta ' + nm(m.team)) : btn(0, 'Flytta åt'), r); if ((await st(L)).game.teams.find(t => t.id === m.team).eggs > g.teams.find(t => t.id === m.team).eggs) { stat[nm(m.team)].skålar++; await shoot('skal'); } }
}
const e = await st(L); await L.waitForTimeout(2800); await shoot('slut');
console.log(`\n=== ${SHARED ? 'En skärm per plats' : 'Fyra mobiler'} ===`); console.log(log.slice(0, 14).join('\n') + `\n… ${log.length} händelser`);
console.log('slut:', e.game.phase, 'runda', e.game.round, e.game.teams.map(t => `${t.name} ${t.pos}`).join(', '), '| drag', guard, '| frågor', qs.length, 'varav unika', new Set(qs).size, '| byten', swaps, 'ljus', naps); console.table(stat); console.log('läser för:', readers);
console.log('störningar:', finds.size ? [...finds].map(([k, f]) => `${k} (${f.n} ggr, t.ex. ${f.ex})`).join('\n  ') : 'inga'); console.log('fel:', errs); await b.close(); process.exit(errs.length || e.game.phase !== 'over' ? 1 : 0);
