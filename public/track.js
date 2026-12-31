/**
 * The app's own board: a thick square slab with raised squares along its edge. The start corner is also the goal.
 * With 20 steps there are six squares to a side. Drawn from the state alone; pieces walk square by square.
 */
import { icon } from './art.js';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

/** Middle of each square, clockwise from the lower left corner. */
function layout(w, h, n, big) {
  const beside = !big && w > h * 1.6, room = Math.min(w, h) - (big ? 44 : 6), B = Math.min(room / 1.035, 820), deep = B * .035, rim = B * .035, a = (B - rim * 2) / (1 + 4 / n), gap = a * 4 / n, left = beside ? 2 : (w - B) / 2, top = (h - B - deep) / 2, x0 = left + rim + gap / 2, y0 = top + rim + gap / 2;
  const pts = Array.from({ length: n }, (_, i) => { const t = i * 4 / n, side = Math.min(3, Math.floor(t)), f = (t - side) * a; return side === 0 ? { x: x0, y: y0 + a - f } : side === 1 ? { x: x0 + f, y: y0 } : side === 2 ? { x: x0 + a, y: y0 + f } : { x: x0 + a - f, y: y0 + a }; });
  return { pts, x0, y0, a, B, deep, left, top, beside, gap, cell: gap * (n % 4 ? .64 : .9), size: Math.round(Math.max(15, gap * .66)) };
}
/** The board itself: shadow, side, top with a bevel, an inlaid middle, and the squares. */
function board(L, d) {
  const { left: x, top: y, B, deep, cell: c } = L, r = B * .035, k = c * .1, lift = Math.max(1.2, c * .07), u = v => v.toFixed(1), box = (X, Y, W, H, R, rest) => `<rect x="${u(X)}" y="${u(Y)}" width="${u(W)}" height="${u(H)}" rx="${u(R)}" ${rest}/>`, m = L.gap * .62;
  return `<svg aria-hidden="true"><defs><linearGradient id="bt" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#3a5270"/><stop offset=".5" stop-color="#253950"/><stop offset="1" stop-color="#1a2a3e"/></linearGradient><linearGradient id="bm" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0f1b2a"/><stop offset="1" stop-color="#192a3f"/></linearGradient><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".34"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient><filter id="bs" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="${u(B * .022)}"/></filter></defs>
    ${box(x + B * .02, y + deep * 2, B * .96, B * .97, r, 'fill="#000" opacity=".6" filter="url(#bs)"')}${box(x, y + deep, B, B, r, 'fill="#0b141f"')}${box(x, y + deep * .55, B, B, r, 'fill="#15222f"')}${box(x, y, B, B, r, 'fill="url(#bt)"')}${box(x + .8, y + .8, B - 1.6, B - 1.6, r, 'fill="none" stroke="#c9d8ea" stroke-opacity=".32" stroke-width="1.2"')}
    ${box(L.x0 + m, L.y0 + m, L.a - m * 2, L.a - m * 2, r * .7, 'fill="url(#bm)" stroke="#060c14" stroke-width="1.6"')}${box(L.x0 + m + k, L.y0 + m + k, L.a - (m + k) * 2, L.a - (m + k) * 2, r * .5, 'fill="none" stroke="#f4b8a0" stroke-opacity=".38"')}
    ${L.beside && B > 100 ? `<text class="name" x="${u(L.x0 + L.a / 2)}" y="${u(L.y0 + L.a / 2 + B * .025)}" font-size="${u(B * .115)}">Spelkväll</text>` : ''}
    ${L.pts.map((p, i) => { const X = p.x - c / 2, Y = p.y - c / 2, last = d.stretch && i >= d.goal - d.stretch, kind = !i ? 'goal' : last ? 'last' : i % 2 ? 'dusk' : 'pale', t = c * .27;
      return `<g class="sq ${kind}">${box(X, Y + lift, c, c, k, 'class="under"')}${box(X, Y, c, c, k, 'class="face"')}${box(X, Y, c, c, k, 'fill="url(#bg)"')}${last ? box(X + k * .9, Y + k * .9, c - k * 1.8, c - k * 1.8, k * .6, 'class="dots"') : ''}${c > 24 ? i ? `<text x="${u(X + k * 1.5)}" y="${u(Y + k + t)}" font-size="${u(t)}">${i}</text>` : `<text class="sg" x="${u(p.x)}" y="${u(p.y - t * .15)}" font-size="${u(t)}">Start</text><text class="sg" x="${u(p.x)}" y="${u(p.y + t * .95)}" font-size="${u(t)}">Mål</text>` : ''}</g>`; }).join('')}</svg>`;
}

export function drawTrack(el, d) {
  const w = el.clientWidth, h = el.clientHeight; if (w < 60 || h < 40) return;
  if (!el.api) { el.innerHTML = `<div class="art"></div><div class="men"></div><div class="legend"></div><button class="zoom"></button>`; el.api = { at: {}, run: {} }; }
  const A = el.api, n = d.goal, L = layout(w, h, n, d.big); A.L = L; A.d = d;
  const c = L.x0 + L.a / 2, cy = L.y0 + L.a / 2, inner = L.a - L.gap * 1.5, html = board(L, d);
  const art = el.querySelector('.art'); if (art.h !== html) { art.h = html; art.innerHTML = html; }
  const z = el.querySelector('.zoom'); if (z.big !== d.big) { z.big = d.big; z.innerHTML = d.big ? icon('x') : icon('expand'); z.setAttribute('aria-label', d.big ? 'Stäng helskärm' : 'Visa brädet i helskärm'); } z.onclick = e => { e.stopPropagation(); d.onToggle(); }; art.onclick = d.big ? null : d.onToggle; art.style.cssText = 'position:absolute;inset:0;cursor:' + (d.big ? 'default' : 'zoom-in');
  const leg = el.querySelector('.legend'), men = el.querySelector('.men'); leg.replaceChildren(...d.teams.map(t => { const s = document.createElement('span'), i = document.createElement('i'); s.style.setProperty('--team', t.color); const e = document.createElement('em'), b = document.createElement('b'); e.textContent = t.name; b.textContent = t.pos; s.append(i, e, b); return s; }));
  leg.style.cssText = L.beside ? `left:${L.left + L.B + 18}px;right:${h > 180 ? 12 : 44}px;top:0;bottom:0` : `left:${c - inner * .46}px;width:${inner * .92}px;top:${cy - inner / 2}px;height:${inner}px`;
  leg.classList.toggle('beside', L.beside); const rows = d.teams.length, two = L.beside && rows > 4 && h / rows < 25; leg.classList.toggle('two', two); if (!two && (rows > 4 || !L.beside)) { leg.style.fontSize = Math.max(11, Math.min(d.big ? 34 : L.beside ? 18 : 30, (L.beside ? h : inner * .92) / rows / 1.35, L.beside ? 99 : inner / 8.5)) + 'px'; if (rows > 4) leg.style.gap = '1px'; }
  for (const m of [...men.children]) if (!d.teams.some(t => t.id === m.dataset.id)) m.remove();
  for (const t of d.teams) {
    let m = [...men.children].find(m => m.dataset.id === t.id); if (!m) { m = document.createElement('button'); m.className = 'man'; m.dataset.id = t.id; men.append(m); A.at[t.id] = t.pos; }
    m.style.setProperty('--team', t.color); m.style.setProperty('--edge', dim(t.color)); m.style.setProperty('--thick', Math.max(2, L.size * .13) + 'px'); m.style.fontSize = L.size * .56 + 'px'; m.style.width = m.style.height = L.size + 'px'; m.textContent = mark(t, d.teams); m.classList.toggle('long', m.textContent.length > 1); m.classList.toggle('go', !!t.move); m.classList.toggle('turn', d.turn === t.id); m.tabIndex = t.move ? 0 : -1; m.setAttribute('aria-label', t.move ? `Flytta ${t.name} ${Math.abs(t.move)} steg` : `${t.name}, steg ${t.pos}`); m.onclick = () => t.move && d.onMove(t.id);
    if (A.at[t.id] !== t.pos && !A.run[t.id]) walk(el, t.id);
  }
  place(el);
}
/** The side of a piece: its own colour, darker. */
const dim = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .55).toString(16).padStart(2, '0')).join('');
/** One letter on each piece, two when several names begin alike. */
const mark = (t, all) => all.some(x => x !== t && x.name[0] === t.name[0]) ? t.name.slice(0, 2) : t.name[0];
/** Pieces on the same square share it: two on the diagonal, four in the corners, more in a ring. They never reach the next square. */
function place(el) {
  const { L, d, at } = el.api, n = L.pts.length, g = L.gap;
  for (const m of el.querySelectorAll('.man')) {
    const id = m.dataset.id, s = at[id] % n, same = d.teams.filter(t => at[t.id] % n === s), N = same.length, k = same.findIndex(t => t.id === id), p = L.pts[s], w = k / N * Math.PI * 2;
    const [dx, dy, z] = N === 1 ? [0, 0, 1] : N === 2 ? [k ? g * .19 : -g * .19, k ? g * .17 : -g * .17, .78] : N < 5 ? [k % 2 ? g * .22 : -g * .22, k > 1 ? g * .22 : -g * .22, .66] : [Math.sin(w) * g * .32, -Math.cos(w) * g * .32, N > 6 ? .44 : .52];
    m.style.transform = `translate(${p.x - L.size / 2 + dx}px,${p.y - L.size / 2 + dy - L.size * .05}px) scale(${z})`; m.style.zIndex = 5 + k;
  }
}
async function walk(el, id) {
  const A = el.api; A.run[id] = true;
  while (el.api === A) { const t = A.d.teams.find(t => t.id === id); if (!t || A.at[id] === t.pos) break; if (reduce.matches || Math.abs(A.at[id] - t.pos) > 9) A.at[id] = t.pos; else A.at[id] += Math.sign(t.pos - A.at[id]); drawTrack(el, A.d); A.d.onStep(); await new Promise(r => setTimeout(r, 290)); }
  A.run[id] = false;
}
