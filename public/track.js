/**
 * The app's own board: a string of lights. Twenty lamps, lit as the players pass, and the last ones ringed.
 * Drawn from the state alone; pieces walk lamp by lamp to their new place.
 */
import { icon } from './art.js';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

function layout(w, h, n, big) {
  const rows = big ? (w < h ? 5 : 3) : w < 700 ? 2 : 1, per = Math.ceil(n / rows), pad = big ? Math.max(44, Math.min(w * .1, 90)) : 24, right = big ? pad : 58, top = big ? h * .14 : 0, area = big ? h * .7 : h, rh = area / rows;
  const pts = Array.from({ length: n }, (_, i) => { const r = Math.floor(i / per), k = i % per, m = Math.min(per, n - r * per), t = per > 1 ? k / (per - 1) : 0, x = pad + (r % 2 ? 1 - t : t) * (w - pad - right); return { x, y: top + rh * r + rh * (big ? .3 : rows > 1 ? .3 : .34) + Math.sin(Math.PI * t) * rh * (big ? .26 : rows > 1 ? .12 : .2), r, m }; });
  const gap = (w - pad - right) / Math.max(1, per - 1); return { pts, size: Math.round(Math.max(20, Math.min(big ? 54 : 32, gap * (big ? .72 : .8)))), bulb: Math.max(3.5, Math.min(big ? 13 : 7, gap * .15)) };
}

export function drawTrack(el, d) {
  const w = el.clientWidth, h = el.clientHeight; if (w < 60 || h < 40) return;
  if (!el.api) { el.innerHTML = `<div class="art"></div><div class="men"></div><div class="legend"></div><button class="zoom"></button>`; el.api = { at: {}, run: {} }; }
  const A = el.api, n = d.goal + 1, L = layout(w, h, n, d.big); A.L = L; A.d = d;
  const lead = Math.max(...d.teams.map(t => A.at[t.id] ?? t.pos)), cord = L.pts.map((p, i) => { const q = L.pts[i - 1]; if (!i) return `M${p.x} ${p.y}`; if (q.r === p.r) return `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`; const out = p.x > w / 2 ? 1 : -1, b = d.big ? Math.min(60, w * .08) : 18; return `C${q.x + out * b} ${q.y} ${p.x + out * b} ${p.y} ${p.x} ${p.y}`; }).join('');
  const html = `<svg aria-hidden="true"><path class="cord" d="${cord}"/>${L.pts.map((p, i) => { const last = d.stretch && i >= d.goal - d.stretch && i < d.goal, y = p.y + L.bulb * 1.3; return `${i <= lead && i ? `<circle class="halo" cx="${p.x}" cy="${y}" r="${L.bulb * 2.6}"/>` : ''}<circle class="bulb ${i && i <= lead ? 'lit' : ''} ${last ? 'last' : ''} ${i === d.goal ? 'goal' : ''}" cx="${p.x}" cy="${y}" r="${i === d.goal ? L.bulb * 1.5 : L.bulb}"/>${i === 0 ? `<text x="${p.x}" y="${y + L.bulb + (d.big ? 24 : 15)}">Start</text>` : i === d.goal ? `<text x="${p.x}" y="${y + L.bulb * 1.5 + (d.big ? 24 : 15)}">Mål</text>` : d.big || i % 5 === 0 ? `<text x="${p.x}" y="${y + L.bulb + (d.big ? 24 : 15)}">${i}</text>` : ''}`; }).join('')}</svg>`;
  const art = el.querySelector('.art'); if (art.h !== html) { art.h = html; art.innerHTML = html; }
  const z = el.querySelector('.zoom'); if (z.big !== d.big) { z.big = d.big; z.innerHTML = d.big ? icon('x') : icon('expand'); z.setAttribute('aria-label', d.big ? 'Stäng helskärm' : 'Visa brädet i helskärm'); } z.onclick = e => { e.stopPropagation(); d.onToggle(); }; art.onclick = d.big ? null : d.onToggle; art.style.cssText = 'position:absolute;inset:0;cursor:' + (d.big ? 'default' : 'zoom-in');
  const leg = el.querySelector('.legend'), men = el.querySelector('.men'); leg.replaceChildren(...d.teams.map(t => { const s = document.createElement('span'), i = document.createElement('i'); s.style.setProperty('--team', t.color); s.append(i, `${t.name} ${t.pos}`); return s; }));
  for (const m of [...men.children]) if (!d.teams.some(t => t.id === m.dataset.id)) m.remove();
  for (const t of d.teams) {
    let m = [...men.children].find(m => m.dataset.id === t.id); if (!m) { m = document.createElement('button'); m.className = 'man'; m.dataset.id = t.id; men.append(m); A.at[t.id] = t.pos; }
    m.style.setProperty('--team', t.color); m.style.width = m.style.height = L.size + 'px'; m.textContent = t.name[0]; m.classList.toggle('go', !!t.move); m.classList.toggle('turn', d.turn === t.id); m.tabIndex = t.move ? 0 : -1; m.setAttribute('aria-label', t.move ? `Flytta ${t.name} ${Math.abs(t.move)} steg` : `${t.name}, steg ${t.pos}`); m.onclick = () => t.move && d.onMove(t.id);
    if (A.at[t.id] !== t.pos && !A.run[t.id]) walk(el, t.id);
  }
  place(el);
}
function place(el) {
  const { L, d, at } = el.api, men = [...el.querySelectorAll('.man')];
  for (const m of men) { const id = m.dataset.id, s = Math.min(at[id], L.pts.length - 1), same = d.teams.filter(t => Math.min(at[t.id], L.pts.length - 1) === s), k = same.findIndex(t => t.id === id), p = L.pts[s], off = (k - (same.length - 1) / 2) * L.size * .5; m.style.transform = `translate(${Math.max(0, Math.min(el.clientWidth - L.size, p.x - L.size / 2 + off))}px,${p.y - L.size * .72}px)`; m.style.zIndex = 5 + k; }
}
async function walk(el, id) {
  const A = el.api; A.run[id] = true;
  while (el.api === A) { const t = A.d.teams.find(t => t.id === id); if (!t || A.at[id] === t.pos) break; if (reduce.matches || Math.abs(A.at[id] - t.pos) > 9) A.at[id] = t.pos; else A.at[id] += Math.sign(t.pos - A.at[id]); drawTrack(el, A.d); A.d.onStep(); await new Promise(r => setTimeout(r, 290)); }
  A.run[id] = false;
}
