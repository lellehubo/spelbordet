/**
 * The app's own board: a string of lights hung in a square. The start corner is also the goal.
 * With 20 steps there are six lamps to a side. Drawn from the state alone; pieces walk lamp by lamp.
 */
import { icon } from './art.js';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

/** Lamp positions clockwise round a square, from the lower left corner. Side: 0 left, 1 top, 2 right, 3 bottom. */
function layout(w, h, n, big) {
  const beside = !big && w > h * 1.6, box = Math.min(w, h), pad = big ? Math.max(46, box * .09) : beside ? (box > 175 ? 30 : 17) : Math.max(32, box * .1), a = box - pad * 2, x0 = beside ? pad : (w - a) / 2, y0 = (h - a) / 2;
  const pts = Array.from({ length: n }, (_, i) => { const t = i * 4 / n, side = Math.min(3, Math.floor(t)), f = (t - side) * a; return side === 0 ? { x: x0, y: y0 + a - f, side } : side === 1 ? { x: x0 + f, y: y0, side } : side === 2 ? { x: x0 + a, y: y0 + f, side } : { x: x0 + a - f, y: y0 + a, side }; });
  const gap = a * 4 / n; return { pts, x0, y0, a, beside, box, gap, size: Math.round(Math.max(17, Math.min(46, gap * .62))), bulb: Math.max(3.5, Math.min(17, gap * .2)) };
}

export function drawTrack(el, d) {
  const w = el.clientWidth, h = el.clientHeight; if (w < 60 || h < 40) return;
  if (!el.api) { el.innerHTML = `<div class="art"></div><div class="men"></div><div class="legend"></div><button class="zoom"></button>`; el.api = { at: {}, run: {} }; }
  const A = el.api, n = d.goal, L = layout(w, h, n, d.big); A.L = L; A.d = d;
  const lead = Math.max(...d.teams.map(t => A.at[t.id] ?? t.pos)), c = L.x0 + L.a / 2, cy = L.y0 + L.a / 2, wide = L.gap > 28;
  const html = `<svg aria-hidden="true"><rect class="cord" x="${L.x0}" y="${L.y0}" width="${L.a}" height="${L.a}" rx="${L.bulb}"/>${L.pts.map((p, i) => {
    const last = d.stretch && i >= d.goal - d.stretch, on = i ? i <= lead : lead >= d.goal, r = i ? L.bulb : L.bulb * 1.45, k = L.bulb + (d.big ? 20 : 13), tx = p.x + (p.side === 0 ? k : p.side === 2 ? -k : 0), ty = p.y + (p.side === 1 ? k : p.side === 3 ? -k : 0), corner = i % (n / 4) === 0;
    return `${on ? `<circle class="halo" cx="${p.x}" cy="${p.y}" r="${r * 2.1}"/>` : ''}<circle class="bulb ${on ? 'lit' : ''} ${last ? 'last' : ''} ${i ? '' : 'goal'}" cx="${p.x}" cy="${p.y}" r="${r}"/>${wide && i && !corner ? `<text x="${tx}" y="${ty}" dy=".34em">${i}</text>` : ''}`; }).join('')}${wide ? `<text class="sg" x="${L.x0 - L.bulb * 1.45}" y="${L.y0 + L.a + L.bulb * 1.45 + (d.big ? 24 : 17)}">Start och mål</text>` : ''}</svg>`;
  const art = el.querySelector('.art'); if (art.h !== html) { art.h = html; art.innerHTML = html; }
  const z = el.querySelector('.zoom'); if (z.big !== d.big) { z.big = d.big; z.innerHTML = d.big ? icon('x') : icon('expand'); z.setAttribute('aria-label', d.big ? 'Stäng helskärm' : 'Visa brädet i helskärm'); } z.onclick = e => { e.stopPropagation(); d.onToggle(); }; art.onclick = d.big ? null : d.onToggle; art.style.cssText = 'position:absolute;inset:0;cursor:' + (d.big ? 'default' : 'zoom-in');
  const leg = el.querySelector('.legend'), men = el.querySelector('.men'); leg.replaceChildren(...d.teams.map(t => { const s = document.createElement('span'), i = document.createElement('i'); s.style.setProperty('--team', t.color); const e = document.createElement('em'), b = document.createElement('b'); e.textContent = t.name; b.textContent = t.pos; s.append(i, e, b); return s; }));
  const tall = d.teams.length > 4 ? .72 : .56; leg.style.cssText = L.beside ? `left:${L.x0 + L.a + Math.max(18, L.size * .8)}px;right:${L.box > 175 ? 12 : 44}px;top:0;bottom:0` : `left:${c - L.a * .34}px;width:${L.a * .68}px;top:${cy - L.a * (tall / 2 + .02)}px;height:${L.a * tall}px`; leg.classList.toggle('beside', L.beside); const rows = d.teams.length, two = L.beside && rows > 4 && h / rows < 25; leg.classList.toggle('two', two); if (rows > 4 && !two) { leg.style.fontSize = Math.max(11, Math.min(d.big ? 30 : 17, (L.beside ? h : L.a * tall) / rows / 1.3)) + 'px'; leg.style.gap = '1px'; }
  for (const m of [...men.children]) if (!d.teams.some(t => t.id === m.dataset.id)) m.remove();
  for (const t of d.teams) {
    let m = [...men.children].find(m => m.dataset.id === t.id); if (!m) { m = document.createElement('button'); m.className = 'man'; m.dataset.id = t.id; men.append(m); A.at[t.id] = t.pos; }
    m.style.setProperty('--team', t.color); m.style.width = m.style.height = L.size + 'px'; m.textContent = mark(t, d.teams); m.classList.toggle('long', m.textContent.length > 1); m.classList.toggle('go', !!t.move); m.classList.toggle('turn', d.turn === t.id); m.tabIndex = t.move ? 0 : -1; m.setAttribute('aria-label', t.move ? `Flytta ${t.name} ${Math.abs(t.move)} steg` : `${t.name}, steg ${t.pos}`); m.onclick = () => t.move && d.onMove(t.id);
    if (A.at[t.id] !== t.pos && !A.run[t.id]) walk(el, t.id);
  }
  place(el);
}
/** One letter on each piece, two when several names begin alike. */
const mark = (t, all) => all.some(x => x !== t && x.name[0] === t.name[0]) ? t.name.slice(0, 2) : t.name[0];
function place(el) {
  const { L, d, at } = el.api, n = L.pts.length;
  for (const m of el.querySelectorAll('.man')) {
    const id = m.dataset.id, s = at[id] % n, same = d.teams.filter(t => at[t.id] % n === s), k = same.findIndex(t => t.id === id), p = L.pts[s], q = L.size * (same.length === 2 ? .5 : .4), many = same.length > 1;
    const up = L.pts[(s + 1) % n].x === p.x && L.pts[(s + n - 1) % n].x === p.x, pair = many ? (k % 2 ? q : -q) : 0;       // two stand side by side across the track, so that they never cover the next square
    const flat = L.pts[(s + 1) % n].y === p.y && L.pts[(s + n - 1) % n].y === p.y, mid = i => (Math.min(...L.pts.map(p => p[i])) + Math.max(...L.pts.map(p => p[i]))) / 2;
    let dx = same.length === 2 && flat ? 0 : pair, dy = same.length > 2 ? (k > 1 ? q : -q) : up ? 0 : pair;
    if (same.length === 2 && !up && !flat) { dx = Math.sign(p.x - mid('x')) * pair * .75; dy = Math.sign(p.y - mid('y')) * pair * .75; }       // corners: outwards and inwards, clear of both neighbours
    const ring = same.length > 4, w = k / same.length * Math.PI * 2, r = L.size * (same.length > 6 ? .8 : .66);
    m.style.transform = ring ? `translate(${p.x - L.size / 2 + Math.sin(w) * r}px,${p.y - L.size / 2 - Math.cos(w) * r}px) scale(.8)` : `translate(${p.x - L.size / 2 + dx}px,${p.y - L.size / 2 + dy}px)`; m.style.zIndex = 5 + k;
  }
}
async function walk(el, id) {
  const A = el.api; A.run[id] = true;
  while (el.api === A) { const t = A.d.teams.find(t => t.id === id); if (!t || A.at[id] === t.pos) break; if (reduce.matches || Math.abs(A.at[id] - t.pos) > 9) A.at[id] = t.pos; else A.at[id] += Math.sign(t.pos - A.at[id]); drawTrack(el, A.d); A.d.onStep(); await new Promise(r => setTimeout(r, 290)); }
  A.run[id] = false;
}
