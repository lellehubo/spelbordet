import { TEAM, PAWN_NAME, pawn, egg, fox, nap, icon, cat, catIcon, friedEgg, perch, glasses, logo } from './art.js';
import { Mesh } from './rtc.js';
import { play, unlock, setSound } from './sound.js';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get: k => { try { return JSON.parse(localStorage.getItem('lb.' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('lb.' + k, JSON.stringify(v)); } catch {} } };
const rand = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join('');
const COURSE = ['Chansar', 'Tror det', 'Rätt säker', 'Kackelsäker'];
const params = new URLSearchParams(location.search);
// ?enhet=2 gives a second identity in the same browser, handy for trying the table alone.
const slot = params.get('enhet') || '';
const ident = store.get('id' + slot) || { id: rand(14), secret: rand(32) }; store.set('id' + slot, ident);

let S = null, prev = null, ws = null, mesh = null, code = null, seatInfo = null, stream = null, skew = 0;
let quit = false, retry = 0, reduce = matchMedia('(prefers-reduced-motion: reduce)');
const ui = { view: store.get('view') || 'folj', mic: true, cam: true, sel: null, swap: null, drag: null, spots: new Map(), gong: 0, turned: 0, sound: store.get('sound') !== false };
setSound(ui.sound);

/* ================= Hall: create, join, camera check ================= */
function hall(msg = '') {
  $('#room').hidden = true; $('#hall').hidden = false;
  const invited = (params.get('bord') || '').toUpperCase(), last = store.get('seat' + slot);
  const back = last && (!invited || invited === last.code);
  $('#hall').innerHTML = `<div class="hallbox">
    ${logo()}<h1>Höns&shy;hjärnor</h1>
    <p class="lead">Frågespelet för vuxna som borde veta bättre. Alla i bild, alla med tuppkam.</p>
    ${msg ? `<p class="fault" role="alert">${esc(msg)}</p>` : ''}
    ${back ? `<button class="btn big" id="back">Flaxa tillbaka till ${esc(last.code)}<small>${last.role ? 'Bordskamera' : esc(last.names.join(' & '))}, ${esc(last.place)}</small></button><div class="or">eller</div>` : ''}
    <div class="two">${invited && !back ? '' : `<button class="btn ${back ? 'ghost' : 'big'}" id="new">Öppna en hönsgård</button>`}
    <form id="codeform"><label for="code">Har ni fått en gårdskod?</label><div class="row"><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" placeholder="t.ex. BALUKO42" value="${esc(back ? '' : invited)}"><button class="btn">Flaxa in</button></div></form></div>
    <button class="link" id="rules">Så spelar ni</button></div>`;
  $('#new')?.addEventListener('click', () => sitForm(null, []));
  $('#back')?.addEventListener('click', () => { unlock(); sit(last.code, last.names, last.place, last.role); });
  $('#rules').onclick = rules;
  $('#codeform').onsubmit = async e => {
    e.preventDefault(); const c = $('#code').value.trim().toUpperCase(); if (!c) return $('#code').focus();
    try {
      const r = await fetch('/api/bord/' + encodeURIComponent(c)), j = await r.json();
      if (!r.ok) return hall(j.error === 'Hönsgården finns inte' ? `Hönsgården ${c} finns inte. Kontrollera koden med den som bjöd in.` : j.error);
      sitForm(c, j.places);
    } catch { hall('Det gick inte att nå servern. Kontrollera nätet och försök igen.'); }
  };
  if (invited && !back && !msg) $('#codeform').requestSubmit();
}

async function getMedia(cam, mic) {
  if (seatInfo?.role) { try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 15 } } }); s.getVideoTracks()[0].contentHint = 'detail'; return s; } catch { return null; } }
  if (!navigator.mediaDevices?.getUserMedia) return null;
  const video = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: 'user', ...(cam ? { deviceId: { exact: cam } } : {}) };
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(mic ? { deviceId: { exact: mic } } : {}) };
  for (const c of [{ video, audio }, { video: true, audio: true }, { audio }, { video }]) try { return await navigator.mediaDevices.getUserMedia(c); } catch (e) { if (e.name === 'NotAllowedError' && c.video && c.audio && c.video === true) break; }
  return null;
}

function sitForm(c, places) {
  const last = store.get('seat' + slot) || {};
  $('#hall').innerHTML = `<form class="hallbox sit" id="sit">
    <h1>${c ? `Hönsgård ${esc(c)}` : 'Ny hönsgård'}</h1>
    <div class="preview"><video id="pv" autoplay playsinline muted></video><p id="pvtxt">Slår på kameran…</p></div>
    <label for="names">Vilka sitter vid den här skärmen?</label>
    <input id="names" required maxlength="80" placeholder="Lelle, Kerstin" value="${esc((last.names || []).join(', '))}" autocomplete="off"><p class="hint">Skriv alla som delar skärmen, med komma emellan.</p>
    <label for="place">Var är ni?</label>
    <input id="place" required maxlength="24" placeholder="Stockholm" list="places" value="${esc(last.place || '')}" autocomplete="off"><datalist id="places">${places.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
    ${places.length ? `<div class="chips">${places.map(p => `<button type="button" class="chip" data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div>` : ''}
    <p class="hint">Sitter flera skärmar i samma rum ska ni ange samma plats. Då sköter appen ljudet så att det inte blir rundgång.</p>
    <button class="btn big">Flaxa in</button>${c ? '<button type="button" class="link" id="ascam">Använd den här mobilen som bordskamera</button>' : ''}<button type="button" class="link" id="cancel">Tillbaka</button></form>`;
  $$('.chip').forEach(b => b.onclick = () => { $('#place').value = b.dataset.p; });
  if (c) $('#ascam').onclick = async () => { const place = $('#place').value.trim(); if (!place) { $('#place').focus(); return toast('Skriv först var ni är.'); } unlock(); await ready; stream?.getTracks().forEach(t => t.stop()); stream = null; sit(c, [], place, 'kamera'); };
  $('#cancel').onclick = () => { history.replaceState(null, '', location.pathname + (slot ? '?enhet=' + slot : '')); params.delete('bord'); stream?.getTracks().forEach(t => t.stop()); stream = null; hall(); };
  const ready = getMedia().then(s => { stream = s; const v = $('#pv'); if (!v) return; if (s?.getVideoTracks().length) { v.srcObject = s; $('#pvtxt').hidden = true; } else $('#pvtxt').textContent = 'Ingen kamera. Tillåt kamera och mikrofon i webbläsaren, eller spela med bara ljud eller pjäs.'; });
  $('#sit').onsubmit = async e => {
    e.preventDefault(); unlock();
    const names = $('#names').value.split(/,|&| och /).map(s => s.trim()).filter(Boolean), place = $('#place').value.trim();
    if (!names.length || !place) return;
    e.submitter && (e.submitter.disabled = true); await ready; sit(c, names, place);
  };
}

/* ================= Connection ================= */
async function sit(c, names, place, role) {
  code = c; seatInfo = { names, place, role }; quit = false;
  stream ||= await getMedia();
  mesh = new Mesh({ me: ident.id, send: (to, d) => tx({ t: 'sig', to, d }), onChange: () => faces() });
  mesh.stream = stream; mesh.board = !!role; mesh.deaf = id => !!S?.devices[id]?.role; connect();
  keepAwake();
}
const tx = o => { if (ws?.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; };
const act = a => { if (!tx({ t: 'act', a })) toast('Ingen kontakt med hönsgården just nu. Vi försöker igen.'); };
const eph = e => tx({ t: 'eph', e });

function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  const mineWs = ws;
  ws.onopen = () => tx({ t: 'hello', create: !code, code, ...ident, ...seatInfo });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'welcome') {
      code = m.code; mesh.ice = m.ice; retry = 0; document.body.classList.remove('offline');
      store.set('seat' + slot, { code, ...seatInfo });
      const u = new URL(location.href); u.searchParams.set('bord', code); history.replaceState(null, '', u);
      $('#hall').hidden = true; $('#room').hidden = false; bar();
    } else if (m.t === 'state') { skew = m.s.now - Date.now(); prev = S; S = m.s; if (!ui.drag) render(); else ui.dirty = true; }
    else if (m.t === 'ev') events(m.ev, m.by);
    else if (m.t === 'eph') ephemeral(m.from, m.e || {});
    else if (m.t === 'sig') mesh.signal(m.from, m.d);
    else if (m.t === 'err') toast(m.msg);
    else if (m.t === 'fatal') { quit = true; leave(m.msg); }
  };
  ws.onclose = () => {
    if (quit || ws !== mineWs) return;
    document.body.classList.add('offline');
    setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
}
setInterval(() => tx({ t: 'ping' }), 20000);
addEventListener('online', () => { if (ws?.readyState > 1 && !quit && code) { retry = 0; } });

function leave(msg) {
  quit = true; for (const id of [...(mesh?.peers.keys() || [])]) mesh.drop(id);
  ws?.close(); stream?.getTracks().forEach(t => t.stop()); stream = null; S = prev = null; $('#faces').innerHTML = ''; $('#camself').innerHTML = ''; $('#camself').hidden = true; $('#live').innerHTML = ''; ui.live = ui.camsSeen = 0; seatInfo = null; document.body.className = ''; hall(msg);
}
let lock; async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && code && !quit) keepAwake(); });

/* ================= Helpers on state ================= */
const G = () => S?.game, team = id => S.teams.find(t => t.id === id), color = t => TEAM[t.pawn];
const mineIs = id => S.mine.includes(id), solo = () => Object.values(S.devices).filter(d => d.online).length < 2;
const canJudge = id => solo() || S.mine.some(m => m !== id);
const steps = n => Math.abs(n) === 1 ? '1 steg' : Math.abs(n) + ' steg';
const curTile = () => { const T = G()?.turn; return T && team(T.team).plates[T.slot]; };
const cams = () => Object.values(S.devices).filter(d => d.role && d.online && d.place !== S.devices[ident.id]?.place);
function effView() {
  if (ui.live && cams().length) return 'bord';
  if (ui.view !== 'folj') return ui.view;
  return ['question', 'counter', 'judge'].includes(G()?.phase) ? 'ansikten' : 'bord';
}

/* ================= Bar ================= */
function bar() {
  $('#bar').innerHTML = `<button id="share" class="codebtn" title="Bjud hit"><b>Hönshjärnor</b><span>${esc(code)}</span>${icon('share-2')}</button>
    <div class="seg" role="radiogroup" aria-label="Vy">${[['bord', 'Gården'], ['folj', 'Följ spelet'], ['ansikten', 'Näbbarna']].map(([k, t]) => `<button role="radio" data-view="${k}" aria-checked="${ui.view === k}">${t}</button>`).join('')}</div>
    <div class="tools"><button id="livebtn" hidden aria-pressed="false">${icon('video')}<span>Brädet live</span></button><button id="knock" title="Kackla" aria-label="Kackla">${icon('hand')}</button><button id="cheers" title="Skåla" aria-label="Skåla">${icon('wine')}</button>
    <button id="whisper" title="Viska: stäng av ljudet från er medan ni överlägger" aria-label="Viska" aria-pressed="false">${icon('ear')}<span>Viska</span></button>
    <button id="mic" aria-label="Mikrofon">${icon('mic')}</button><button id="cam" aria-label="Kamera">${icon('video')}</button><button id="menu" aria-label="Meny">${icon('menu')}</button></div>`;
  $$('#bar [data-view]').forEach(b => b.onclick = () => { ui.view = b.dataset.view; store.set('view', ui.view); render(); });
  $('#share').onclick = share; $('#menu').onclick = menu;
  $('#livebtn').onclick = () => { const n = cams().length; ui.live = ui.live >= n ? 0 : (ui.live || 0) + 1; render(); };
  $('#knock').onclick = () => { eph({ k: 'knock' }); knock(ident.id); };
  $('#cheers').onclick = () => { eph({ k: 'cheers' }); cheers(ident.id); };
  $('#whisper').onclick = () => act({ t: 'whisper', on: !S.whisper[S.devices[ident.id].place] });
  $('#mic').onclick = () => { ui.mic = !ui.mic; render(); }; $('#cam').onclick = () => { ui.cam = !ui.cam; render(); };
}
async function share() {
  const url = `${location.origin}/?bord=${code}`;
  if (navigator.share && matchMedia('(pointer:coarse)').matches) try { return await navigator.share({ title: 'Hönshjärnor', text: `Flaxa in ${code}`, url }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Länken är kopierad. Skicka den till dem ni vill bjuda.'); } catch { toast(url); }
}

/* ================= Faces ================= */
function faces() {
  if (!S) return;
  const me = S.devices[ident.id]; if (!me) return;
  if (me.role) { mesh.sync(Object.values(S.devices).filter(d => d.place !== me.place && !d.role && (d.online || mesh.peers.has(d.id))).map(d => d.id)); return camself(me); }
  const audioHere = S.audio[me.place] === ident.id, whisper = !!S.whisper[me.place];
  stream?.getAudioTracks().forEach(t => { t.enabled = audioHere && ui.mic && !whisper; });
  stream?.getVideoTracks().forEach(t => { t.enabled = ui.cam; });
  const set = (id, on, on1, off1) => { const b = $(id); if (!b) return; const k = on ? on1 : off1; if (b.dataset.k !== k) { b.dataset.k = k; $('.ic', b).outerHTML = icon(k); } b.classList.toggle('off', !on); };
  set('#mic', ui.mic && audioHere, 'mic', 'mic-off'); set('#cam', ui.cam && !!stream?.getVideoTracks().length, 'video', 'video-off');
  const w = $('#whisper'); w?.classList.toggle('on', whisper); w?.setAttribute('aria-pressed', whisper);

  const away = Object.values(S.devices).filter(d => d.place !== me.place && !(me.role && d.role)), far = away.filter(d => !d.role).sort((a, b) => a.place.localeCompare(b.place) || a.id.localeCompare(b.id));
  const box = $('#faces'), g = G(), T = g?.turn, want = new Set(['me', ...far.map(d => d.id)]);
  $$('.face', box).forEach(f => { if (!want.has(f.dataset.dev)) f.remove(); });
  const teamsFor = d => S.teams.filter(t => t.members.some(m => d.names.some(n => m === d.place + '|' + n.toLowerCase())));
  const paint = (id, d, srcObject, state) => {
    let f = $(`.face[data-dev="${id}"]`, box);
    if (!f) {
      f = document.createElement('figure'); f.className = 'face'; f.dataset.dev = id;
      f.innerHTML = '<svg class="comb" viewBox="0 0 120 50" aria-hidden="true"><path d="M8 50C-4 22 18 8 30 28 30-4 62-8 64 22 76-2 104 6 94 30c14-8 24 6 14 20Z" fill="#f01f3c" stroke="#1c0b2b" stroke-width="3"/></svg><div class="pic"><video autoplay playsinline></video><div class="noface"></div><span class="tag"></span></div><figcaption></figcaption>'; box.append(f);
      $('video', f).muted = true;
    }
    const v = $('video', f); if (v.srcObject !== srcObject) { v.srcObject = srcObject || null; if (srcObject) v.play().catch(() => {}); }
    const ts = teamsFor(d), lead = ts.find(t => T && t.id === T.team) || ts[0];
    f.style.setProperty('--team', lead ? color(lead) : '#8790b8');
    f.classList.toggle('active', !!(T && g.phase !== 'over' && ts.some(t => t.id === T.team)));
    f.classList.toggle('egged', !!T?.eggs.some(x => ts.some(t => t.id === x.team)));
    const nf = pawn(lead?.pawn || 'prof'); if (f.nf !== nf) { f.nf = nf; $('.noface', f).innerHTML = nf; }
    const cap = `<b>${esc(d.names.join(' & '))}</b><i>${esc(d.place)}</i>`; if (f.cap !== cap) { f.cap = cap; $('figcaption', f).innerHTML = cap; }
    const live = srcObject?.getVideoTracks().some(t => t.readyState === 'live' && !(id === 'me' && !ui.cam));
    f.classList.toggle('dark', !live);
    const tag = !d.online ? 'Utflugen' : S.whisper[d.place] ? 'Viskar' : state && state !== 'connected' ? 'Kopplar upp…' : '';
    $('.tag', f).textContent = tag; $('.tag', f).hidden = !tag;
    return f;
  };
  for (const d of far) {
    const p = mesh.peers.get(d.id), f = paint(d.id, d, p?.stream, p?.state || 'new'), v = $('video', f);
    v.muted = !(audioHere && S.audio[d.place] === d.id);
  }
  const mf = paint('me', me, stream, ''); mf.classList.add('self');
  let empty = $('.empty', box);
  if (!far.length && !empty) { empty = document.createElement('div'); empty.className = 'empty'; empty.innerHTML = `<p>Hönsgården ekar tom.</p><button class="btn">Bjud hit någon</button><small>Koden är ${esc(code)}</small>`; $('button', empty).onclick = share; box.prepend(empty); }
  if (far.length) empty?.remove();
  box.dataset.n = far.length;
  live(); mesh.sync(away.filter(d => d.online || mesh.peers.has(d.id)).map(d => d.id));
}
setInterval(() => { if (!S || !mesh) return; for (const id of mesh.peers.keys()) $(`.face[data-dev="${id}"]`)?.classList.toggle('talking', mesh.level(id) > .03); }, 200);

/* ================= Render ================= */
const put = (el, html) => { if (el.h !== html) { el.h = html; el.innerHTML = html; return true; } };

/** The real board, filmed by an extra phone at another place. */
function live() {
  const c = cams(), el = $('#live'), b = $('#livebtn');
  if (c.length > (ui.camsSeen || 0)) { ui.live = 1; toast(`${c[0].place} visar sitt riktiga bräde.`); setTimeout(render); } ui.camsSeen = c.length;
  b.hidden = !c.length; const on = !!(ui.live && c.length), d = on && c[Math.min(ui.live, c.length) - 1];
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); el.hidden = !on; document.body.classList.toggle('liveon', on);
  if (!on) return;
  if (!el.children.length) { el.innerHTML = '<video autoplay playsinline muted></video><span></span><button class="btn ghost"></button>'; const b = $('button', el), t = () => { b.textContent = document.body.classList.contains('livebig') ? 'Mindre' : 'Större'; }; b.onclick = () => { document.body.classList.toggle('livebig'); t(); }; t(); }
  const v = $('video', el), src = mesh.peers.get(d.id)?.stream || null; v.muted = true; if (v.srcObject !== src) { v.srcObject = src; v.play().catch(() => {}); }
  el.dataset.rot = d.rot || 0; $('span', el).textContent = `Brädet i ${d.place}`;
}
function camself(me) {
  const el = $('#camself'); el.hidden = false; $('#room').hidden = true;
  if (!el.children.length) {
    el.innerHTML = `<video autoplay playsinline muted></video><div><h2>Bordskamera i ${esc(me.place)}</h2><p>Ställ mobilen högt och rikta den rakt ner mot brädet. De andra ser det här.</p><p class="seen"></p><button class="btn" id="crot">Vrid bilden</button><button class="btn ghost" id="cout">Sluta filma</button></div>`;
    $('#crot').onclick = () => act({ t: 'rot' }); $('#cout').onclick = () => { quit = true; tx({ t: 'leave' }); store.set('seat' + slot, null); setTimeout(leave, 80); };
  }
  const v = $('video', el); if (v.srcObject !== stream) { v.srcObject = stream; v.play().catch(() => {}); } el.dataset.rot = me.rot || 0;
  const n = [...mesh.peers.values()].filter(p => p.state === 'connected').length; $('.seen', el).textContent = !stream ? 'Kameran är avstängd. Tillåt kamera i webbläsaren och försök igen.' : n ? `${n} ${n === 1 ? 'skärm' : 'skärmar'} ser brädet nu.` : 'Väntar på att någon på en annan plats ska titta.';
}

function render() {
  if (!S || !$('#bar').children.length) return;
  const g = G(), v = effView();
  document.body.dataset.view = v; document.body.dataset.phase = g ? g.phase : 'lobby';
  $$('#bar [data-view]').forEach(b => b.setAttribute('aria-checked', b.dataset.view === ui.view));
  if (g?.phase !== 'card') ui.swap = null;
  if (g?.phase !== 'place') ui.sel = null;
  faces(); if (S.devices[ident.id]?.role) return; prompt();
  if (!g) { lobby(); $('#pawns').innerHTML = ''; ui.spots.clear(); $('#others').h = $('#mine').h = null; return; }
  put($('#lobby'), '');
  const rects = new Map($$('.tile').map(e => [e.dataset.tile, e.getBoundingClientRect()]));
  settings(); board(); card(); flip(rects);
}

/** Moves tiles smoothly from their old place to the new one. */
function flip(before) {
  if (reduce.matches) return;
  for (const e of $$('.tile')) {
    const a = before.get(e.dataset.tile), b = e.getBoundingClientRect(); if (!a || !b.width || !a.width) continue;
    const dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) < 4) continue;
    e.animate([{ transform: `translate(${dx}px,${dy}px) scale(${a.width / b.width})`, zIndex: 9 }, { transform: `translate(${dx * .4}px,${dy * .4 - 26}px) scale(1.08) rotate(4deg)`, offset: .6 }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.3,.8,.3,1)' });
  }
}

/* ---------- prompt: always says what happens now and who acts ---------- */
function prompt() {
  const g = G(), el = $('#prompt'); let txt = '', btn = '';
  const B = (a, t, c = '') => `<button class="btn ${c}" data-do='${JSON.stringify(a)}'>${t}</button>`;
  if (!g) { txt = ui.live && cams().length ? 'Ni ser det riktiga brädet. Spela som ni brukar.' : S.teams.length < 2 ? 'Vänta in de andra, eller dela länken.' : 'Välj pjäser och släpp ut hönsen när alla är inne.'; }
  else {
    const me = S.mine.length === 1 && team(S.mine[0]).members.length === 1, many = S.mine.length > 1; // me: one person alone at this screen
    const T = g.turn, t = T && team(T.team), nm = x => `<b style="--team:${color(x)}">${esc(x.name)}</b>`, tile = curTile();
    if (g.phase === 'place') {
      const left = S.mine.map(team).filter(t => !t.ready), wait = g.teams.filter(t => !t.ready);
      if (left.length) { txt = many ? `Lägg kycklingarna för ${left.map(nm).join(' och ')}. Starkaste ämnet i rede fyra.` : `Lägg ${me ? 'dina' : 'era'} kycklingar i redena. Starkaste ämnet i rede fyra.`; btn = left.filter(t => !t.hand.length).map(t => B({ t: 'ready', team: t.id }, S.mine.length > 1 ? `${esc(t.name)} är klar` : me ? 'Jag är klar' : 'Vi är klara')).join(''); }
      else { txt = `Väntar på ${wait.map(nm).join(' och ')}.`; btn = S.mine.map(id => B({ t: 'ready', team: id }, many ? `Ändra ${esc(team(id).name)}` : me ? 'Ändra mina reden' : 'Ändra våra reden', 'ghost')).join(''); }
    } else if (g.phase === 'card') {
      txt = ui.swap ? (ui.swap.tiles.length ? 'Välj en kyckling hos någon annan.' : 'Vilken kyckling ska räven ta först?') : `${nm(t)} står på tur: <b>${esc(tile.cat)}</b> för ${steps(T.slot + 1)}.`;
      if (ui.swap) btn = '<button class="btn ghost" data-ui="noswap">Avbryt</button>';
      else if (solo() || S.settings.deck === 'lada' || S.mine.some(id => id !== T.team)) btn = B({ t: 'read' }, 'Läs kortet');
    } else if (g.phase === 'question') {
      if (mineIs(T.team)) { txt = many ? `${nm(t)} svarar. Säg svaret högt.` : me ? 'Din fråga. Säg svaret högt.' : 'Er fråga. Överlägg och säg svaret högt.'; btn = B({ t: 'answered' }, many ? `${esc(t.name)} har svarat` : me ? 'Jag har svarat' : 'Vi har svarat'); }
      else txt = `${nm(t)} svarar. Vet ${me ? 'du' : 'ni'} bättre? Lägg ett ägg under frågan!`;
    } else if (g.phase === 'counter') { txt = `${T.eggs.map(f => nm(team(f.team))).join(', sedan ')} säger sitt svar nu, innan kortet vänds.`; btn = B({ t: 'flip' }, 'Vänd kortet'); }
    else if (g.phase === 'judge') {
      const f = T.verdict === null ? null : T.eggs.find(f => f.verdict === null), who = f ? f.team : T.team;
      txt = f ? `Hade ${nm(team(who))} rätt med sitt ägg?` : `Hade ${nm(t)} rätt?`;
      if (canJudge(who)) btn = B({ t: 'judge', ok: true }, 'Rätt', 'yes') + B({ t: 'judge', ok: false }, 'Fel', 'no'); else txt += ' De andra dömer.';
    } else if (g.phase === 'move') {
      const m = T.moves.filter(m => mineIs(m.team));
      txt = m.length ? `Flytta ${m.map(m => `${nm(team(m.team))} ${steps(m.steps)} ${m.steps < 0 ? 'bakåt' : 'framåt'}`).join(', ')}.` : `${T.moves.map(m => nm(team(m.team))).join(' och ')} flyttar.`;
      btn = m.map(m => B({ t: 'move', team: m.team }, S.mine.length > 1 ? 'Flytta ' + esc(team(m.team).name) : me ? 'Flytta åt mig' : 'Flytta åt oss', 'ghost')).join('');
    } else if (g.phase === 'over') { txt = `${nm(team(g.winner))} sitter på Högsta pinnen!`; btn = B({ t: 'start' }, 'Spela en gång till') + B({ t: 'end' }, 'Nya lag', 'ghost'); }
  }
  const undo = g && S.canUndo ? `<button class="undo" data-do='{"t":"undo"}' title="Ångra senaste draget">${icon('undo-2')}<span>Ångra</span></button>` : '';
  if (put(el, `<p>${txt}</p><div class="acts">${btn}${undo}</div>`)) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}

/* ---------- lobby ---------- */
function lobby() {
  for (const s of ['#board', '#cardwrap', '#others', '#mine']) put($(s), '');
  const s = S.settings, seg = (k, opts) => `<div class="seg" role="radiogroup">${opts.map(([v, t]) => `<button role="radio" data-set="${k}" data-v="${v}" aria-checked="${s[k] === v}">${t}</button>`).join('')}</div>`;
  put($('#lobby'), `<div class="cards">${S.teams.map(t => `<div class="seatcard" style="--team:${color(t)}"><button class="pick" data-pawn="${t.id}" aria-label="Byt pjäs för ${esc(t.name)}">${pawn(t.pawn)}</button><div><b>${esc(t.name)}</b><span>${esc(t.place)}</span><small>${PAWN_NAME[t.pawn]}. Tryck för att byta.</small>${S.wins[t.name] ? `<small>${S.wins[t.name]} vunna kvällar</small>` : ''}</div></div>`).join('')}</div>
    <div class="opts"><div><h3>Lag</h3>${seg('form', [['plats', 'En plats, ett lag'], ['person', 'Var och en för sig'], ['blandat', 'Blanda platserna']])}</div>
    <div><h3>Kväll</h3>${seg('length', [['kort', 'Kort'], ['lagom', 'Lagom'], ['lang', 'Lång']])}</div>
    <div><h3>Frågor</h3>${seg('deck', [['inbyggd', 'Hönsens egna'], ['lada', 'Vår egen låda'], ['egna', 'Egenskrivna']])}</div>
    ${s.deck === 'lada' ? `<div class="wide"><h3>Kategorier i er låda</h3><textarea id="cats" rows="3" placeholder="Ämnena på era kort, med komma emellan.">${esc(s.ownCats)}</textarea><div class="house"><h3>Husregler för ägget</h3>${[['early', 'Rätt, lagt innan kortet lästs'], ['late', 'Rätt, lagt efter att kortet lästs'], ['loss', 'Fel, steg bakåt']].map(([k, t]) => `<label>${t}<select data-rule="${k}">${[0, 1, 2, 3, 4, 5].map(n => `<option ${s[k] === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}</div><p class="hint">Ändra så att ämnena stämmer med era kort. Den som har lådan läser frågan högt. Vill de andra se ert riktiga bräde? Öppna länken på en extra mobil, ange samma plats och välj bordskamera.</p></div>` : ''}
    ${s.deck === 'egna' ? `<div class="wide"><h3>Egna frågor</h3><textarea id="own" rows="5" placeholder="Kategori; Fråga; Svar">${esc(s.own)}</textarea><p class="hint">En fråga per rad: kategori; fråga; svar. Minst fyra kategorier. Just nu: ${S.categories}.</p></div>` : ''}</div>
    <button class="btn big start" data-do='{"t":"start"}' ${S.teams.length < 2 ? 'disabled' : ''}>Släpp ut hönsen</button>`);
}

/* ---------- plates, tiles, cutlery ---------- */
function tileHtml(b, cls = '', tag = 'button') { if (b.cat.length > 11) cls += ' long'; const c = cat(b.cat); return `<${tag} class="tile ${cls}" data-tile="${b.id}" style="--c:${c.c}" aria-label="${esc(b.cat)}">${catIcon(b.cat)}<span>${esc(b.cat)}</span></${tag}>`; }

function setting(t, own) {
  const g = G(), T = g.turn, col = color(t), cur = T && T.team === t.id && ['card', 'question', 'counter', 'judge'].includes(g.phase);
  const canEgg = own && ['card', 'question'].includes(g.phase) && T.team !== t.id && !ui.swap, egged = T?.eggs.some(f => f.team === t.id);
  const canFox = own && g.phase === 'card' && t.fox > 0, canNap = own && g.phase === 'question' && T.team === t.id && t.nap > 0 && T.q;
  const tool = (k, n, art, on, label, tip) => `<button class="tool ${k} ${on ? 'can' : ''}" data-tool="${k}" data-team="${t.id}" ${on ? '' : 'disabled'} aria-label="${label}: ${n} kvar" title="${tip}">${n ? Array.from({ length: Math.min(n, 4) }, () => art).join('') : `<i class="gone">${art}</i>`}${own ? `<span>${label}</span>` : ''}</button>`;
  return `<div class="setting ${own ? 'own' : ''} ${cur ? 'cur' : ''} ${t.ready ? 'ready' : ''}" data-team="${t.id}" style="--team:${col}">
    <div class="who">${pawn(t.pawn)}<b>${esc(t.name)}</b><span>${g.phase === 'place' ? (t.ready ? 'Klar' : 'Fixar redena') : `${t.pos} av ${g.goal}`}</span></div>
    <div class="plates">${t.plates.map((b, i) => {
      const pickable = ui.swap && b && !t.done[i] && ui.swap.tiles[0]?.team !== t.id, picked = ui.swap?.tiles.some(x => x.id === b?.id);
      return `<div class="plate ${cur && T.slot === i ? 'now' : ''} ${t.done[i] || ''} ${ui.sel && own && !t.ready ? 'open' : ''}" data-slot="${i}" data-team="${t.id}" ${own && g.phase === 'place' && !b ? `role="button" tabindex="0" aria-label="${COURSE[i]}, ${steps(i + 1)}"` : ''}>
      <em>${i + 1}</em>${b ? tileHtml(b, (pickable ? 'pick ' : '') + (picked ? 'picked ' : '') + (ui.sel === b.id ? 'sel' : ''), own || ui.swap ? 'button' : 'div') : `<small>${COURSE[i]}</small>`}${t.done[i] ? `<i class="mark">${icon(t.done[i] === 'ratt' ? 'check' : 'x')}</i>` : ''}</div>`;
    }).join('')}</div>
    ${t.hand.length ? `<div class="hand" data-hand="${t.id}">${t.hand.map(b => tileHtml(b, ui.sel === b.id ? 'sel' : '', own ? 'button' : 'div')).join('')}</div>` : ''}
    <div class="cutlery">${tool('egg', t.eggs, egg(col), canEgg, egged ? 'Ta tillbaka' : 'Lägg ägg', 'Lägg ett ägg under frågan om ni vet bättre')}${tool('fox', t.fox, fox(), canFox, 'Räven', 'Räven: byter plats på två kycklingar')}${tool('nap', t.nap, nap(), canNap, 'Tupplur', 'Tuppluren: ny fråga i samma ämne, en gång per kväll')}</div></div>`;
}
function settings() {
  const g = G(), own = g.teams.filter(t => mineIs(t.id)), oth = g.teams.filter(t => !mineIs(t.id));
  put($('#mine'), own.map(t => setting(t, true)).join('')); put($('#others'), oth.map(t => setting(t, false)).join(''));
  $('#mine').dataset.n = own.length; $('#others').dataset.n = oth.length;
}

/* ---------- the runner and the pieces ---------- */
const geo = { pts: [], cell: 0 };
function board() {
  const g = G(), wrap = $('#boardwrap'), w = wrap.clientWidth, h = wrap.clientHeight; if (w < 40 || h < 40) return;
  const n = g.goal + 1; let best = { cell: 0 };
  for (let rows = 1; rows <= 7; rows++) { const cols = Math.ceil(n / rows), cell = Math.min(w / (cols + .15), h / (rows + .3), 84); if (cell > best.cell + .5) best = { rows, cols, cell }; }
  const { rows, cols, cell } = best, ox = (w - cols * cell) / 2, oy = (h - rows * cell) / 2 + cell * .08;
  geo.cell = cell; geo.pts = Array.from({ length: n }, (_, i) => { const r = Math.floor(i / cols), c = i % cols; return { x: ox + (r % 2 ? cols - 1 - c : c) * cell + cell / 2, y: oy + r * cell + cell / 2 }; });
  const path = geo.pts.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(''), r = cell * .36;
  const goalOf = g.phase === 'move' ? g.turn.moves.filter(m => mineIs(m.team)).map(m => [Math.max(0, Math.min(g.goal, team(m.team).pos + m.steps)), color(team(m.team))]) : [];
  put($('#board'), `<svg width="${w}" height="${h}" role="img" aria-label="Banan, ${g.goal} stekta ägg till Högsta pinnen"><g fill="none" stroke-linejoin="round" stroke-linecap="round">
    <path d="${path}" stroke="#0b5a4c" stroke-opacity=".35" stroke-width="${cell * .3}" transform="translate(0 ${cell * .06})"/><path d="${path}" stroke="#ffe48a" stroke-width="${cell * .26}"/><path d="${path}" stroke="#d99a2b" stroke-width="${cell * .26}" stroke-dasharray="2 ${(cell * .16).toFixed(1)}" stroke-linecap="butt"/></g>
    ${geo.pts.map((p, i) => { const t = g.toast.includes(i), end = i === g.goal, x = p.x, y = p.y; return end ? perch(x, y, r) : friedEgg(x, y, r * 1.22, i) + (t ? `<circle cx="${x}" cy="${y}" r="${r * .82}" fill="#ff7cc3"/>` + glasses(x, y, r * .8) : `<text x="${x}" y="${y}" dy=".36em" font-size="${(i ? cell * .29 : cell * .2).toFixed(1)}">${i || 'Start'}</text>`); }).join('')}
    ${goalOf.map(([i, c]) => `<circle class="target" cx="${geo.pts[i].x}" cy="${geo.pts[i].y}" r="${r * 1.12}" fill="none" stroke="${c}" stroke-width="5"/>`).join('')}</svg>`);
  const box = $('#pawns');
  $$('.pawn', box).forEach(e => { if (!g.teams.some(t => t.id === e.dataset.team)) e.remove(); });
  for (const t of g.teams) {
    let e = $(`.pawn[data-team="${t.id}"]`, box);
    if (!e) { e = document.createElement('button'); e.className = 'pawn'; e.dataset.team = t.id; box.append(e); ui.spots.set(t.id, t.pos); }
    if (e.k !== t.pawn) { e.k = t.pawn; e.innerHTML = pawn(t.pawn); } e.setAttribute('aria-label', `${t.name}, steg ${t.pos}`);
    e.style.width = cell * .74 + 'px';
    e.classList.toggle('grab', g.phase === 'move' && mineIs(t.id) && g.turn.moves.some(m => m.team === t.id));
    if (e.walking) continue;
    if (ui.spots.get(t.id) !== t.pos) walk(e, t); else spot(e, t.pos, t.id);
  }
}
function along(s) { s = Math.max(0, Math.min(geo.pts.length - 1, s)); const a = geo.pts[Math.floor(s)], b = geo.pts[Math.min(geo.pts.length - 1, Math.floor(s) + 1)], f = s % 1; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
function spot(e, s, id, lift = 0) {
  const p = along(s), g = G(), i = g.teams.findIndex(t => t.id === id), c = geo.cell, same = g.teams.filter(t => t.pos === Math.round(s)).length > 1;
  const dx = same ? [-.2, .2, -.2, .2][i] * c : 0, dy = same ? [-.12, -.12, .12, .12][i] * c : 0;
  e.style.transform = `translate(${p.x + dx - c * .37}px,${p.y + dy - c * .72 - lift}px)`; e.style.zIndex = Math.round(p.y + dy);
}
async function walk(e, t) {
  e.walking = true; if (!geo.pts.length) { e.walking = false; return; } let at = Math.round(ui.spots.get(t.id)); const d = Math.sign(t.pos - at);
  if (reduce.matches) at = t.pos;
  while (at !== t.pos) {
    const from = at; at += d;
    await new Promise(res => { const t0 = performance.now(); const f = now => { const k = Math.max(0, Math.min(1, (now - t0) / 210)); spot(e, from + d * k, t.id, Math.sin(k * Math.PI) * geo.cell * .35); k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); setTimeout(res, 400); });
    sound('pawn');
  }
  ui.spots.set(t.id, t.pos); e.walking = false; if (G()) board();
}

/* ---------- the question card ---------- */
function card() {
  const g = G(), T = g.turn, el = $('#cardwrap');
  if (!T || g.phase === 'place' || g.phase === 'move' || g.phase === 'over') { if (put(el, '')) ui.turned = 0; el.face = null; return; }
  const b = curTile(), c = cat(b.cat), t = team(T.team), hidden = T.q && T.q.q === null;
  if (!$('.card', el)) { el.h = null; put(el, `<div class="card"><div class="under"></div><div class="inner"><div class="side a"></div><div class="side b"></div></div></div>`); el.face = null; ui.turned = 0; }
  const head = `<header style="--c:${c.c}">${catIcon(b.cat)}<span>${esc(b.cat)}</span><b>${T.slot + 1}</b></header>`;
  const reader = esc(team(T.reader).name);
  const faceKey = g.phase === 'card' ? 'shut' : g.phase === 'judge' ? 'answer' : 'q' + T.started;
  const html = g.phase === 'card' ? `<div class="shut" style="--c:${c.c}">${catIcon(b.cat)}<h2>${esc(b.cat)}</h2><p>${COURSE[T.slot]}, ${steps(T.slot + 1)}</p></div>`
    : g.phase === 'judge' ? `${head}<div class="body ans"><p>${T.q ? esc(T.q.q) : 'Läs svaret från kortet i er låda.'}</p>${T.q ? `<h2>${esc(T.q.a)}</h2>` : '<h2>Vad står det?</h2>'}</div>`
    : `${head}<div class="body">${!T.q ? `<h2>Ta ett kort i ämnet ${esc(b.cat)} ur er låda</h2><p>Läs frågan högt, men inte svaret.</p>` : hidden ? `<h2>${reader} har kortet</h2><p>Be dem läsa frågan högt.</p>` : `<h2>${esc(T.q.q)}</h2><p>Läses högt av ${reader}</p>`}</div>${S.settings.timer && g.phase === 'question' ? '<div class="timer"><i></i></div>' : ''}`;
  const inner = $('.inner', el);
  if (el.face !== faceKey) {
    if (el.face !== null) ui.turned++;
    el.face = faceKey; inner.style.transform = `rotateY(${ui.turned * 180}deg)`;
  }
  const front = $(ui.turned % 2 ? '.side.b' : '.side.a', el), rear = $(ui.turned % 2 ? '.side.a' : '.side.b', el);
  put(front, html); front.inert = false; rear.inert = true; front.setAttribute('aria-hidden', 'false'); rear.setAttribute('aria-hidden', 'true');
  put($('.under', el), T.eggs.map(f => `<div class="stuck ${f.verdict === null ? '' : 'judged'}" data-team="${f.team}" title="Ägg från ${esc(team(f.team).name)}">${egg(color(team(f.team)))}</div>`).join(''));
  $('.card', el).classList.toggle('aim', g.phase === 'question' && S.mine.some(id => id !== T.team && team(id).eggs > 0));
}
setInterval(() => {
  const g = G(), el = $('.side[aria-hidden=false] .timer'); if (!el || g?.phase !== 'question') return;
  const left = 1 - (Date.now() + skew - g.turn.started) / (S.settings.timer * 1000);
  $('i', el).style.transform = `scaleX(${Math.max(0, left)})`;
  if (left <= 0 && ui.gong !== g.turn.started) { ui.gong = g.turn.started; sound('gong'); toast('Tiden är ute. Hönsgården avgör om svaret gäller.'); }
}, 200);

/* ================= Events, sound, effects ================= */
const sound = k => { if (S && S.audio[S.devices[ident.id]?.place] === ident.id) play(k); };
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 4200); }
function events(list, by) {
  for (const e of list) {
    if (e.k !== 'pawn') sound(e.k);
    const t = e.team && S?.teams.find(t => t.id === e.team), who = by !== ident.id && t;
    if (e.k === 'egg' && who) toast(`${t.name} lägger ett ägg under frågan!`);
    if (e.k === 'swap' && who) toast(`${t.name} släpper räven lös. Kolla kycklingarna!`);
    if (e.k === 'nap') toast(`${t.name} tar en tupplur och får en ny fråga.`);
    if (e.k === 'undo' && by !== ident.id) toast(`${S.devices[by]?.names[0] || 'Någon'} ångrade senaste draget.`);
    if (e.k === 'sit' && S?.devices[by]) toast(`${S.devices[by].names.join(' & ')} flaxar in.`.replace(/^ flaxar/, 'Bordskameran flaxar'));
    if (e.k === 'right') navigator.vibrate?.([40, 60, 40]); if (e.k === 'egg') navigator.vibrate?.(60);
    if (e.k === 'toast') setTimeout(() => skal(`${t.name} bjuder på äggtoddy och får ett extra ägg`), 900);
    if (e.k === 'win') setTimeout(() => { confetti(); }, 900);
  }
}
function ephemeral(from, e) {
  if (e.k === 'knock') knock(from); if (e.k === 'cheers') cheers(from);
  if (e.k === 'pawn' && G() && typeof e.s === 'number') {
    const el = $(`.pawn[data-team="${CSS.escape(String(e.team))}"]`), t = G().teams.find(t => t.id === e.team);
    if (el && t && !el.walking && geo.pts.length) { const s = Math.max(0, Math.min(G().goal, e.s)); el.classList.toggle('held', !e.end); spot(el, e.end ? t.pos : s, t.id, e.end ? 0 : geo.cell * .25); ui.spots.set(t.id, e.end ? t.pos : s); }
  }
  if (e.k === 'egg') {
    let h = $('.hover'); const w = $('#cardwrap .card'), t = S.teams.find(t => t.id === e.team);
    if (!e.p || !w || !t) return h?.remove();
    if (!h) { h = document.createElement('div'); h.className = 'hover'; h.innerHTML = egg(color(t)); $('#cardwrap').append(h); }
    h.style.transform = `translateY(${(1 - Math.min(1, +e.p || 0)) * 120}px) rotate(-14deg)`; clearTimeout(h.x); h.x = setTimeout(() => h.remove(), 1500);
  }
}
function knock(id) { sound('knock'); const t = $('#table'); t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake'); if (id !== ident.id) toast(`${S.devices[id]?.names[0] || 'Någon'} kacklar!`); }
function cheers(id) { sound('toast'); skal(`${S.devices[id]?.names.join(' & ') || 'Någon'} höjer glaset`); }
function skal(sub) {
  const f = $('#fx'); f.innerHTML = `<div class="skal"><svg viewBox="-30 -26 60 52">${glasses(0, 0, 24)}</svg><b>Skål!</b><span>${esc(sub)}</span></div>`;
  document.body.classList.add('toasting'); clearTimeout(skal.t); skal.t = setTimeout(() => { f.innerHTML = ''; document.body.classList.remove('toasting'); }, 3600);
}
function confetti() {
  if (reduce.matches) return; const f = $('#fx');
  f.innerHTML = Array.from({ length: 70 }, (_, i) => `<i class="bit" style="left:${Math.random() * 100}%;background:${['#ffd21f', '#ff4fae', '#9b55ee', '#fff', '#ff7a2f'][i % 5]};animation-delay:${Math.random() * 1.4}s;--r:${Math.random() * 900 - 450}deg"></i>`).join('');
  setTimeout(() => { f.innerHTML = ''; }, 5500);
}

/* ================= Input: tap and drag ================= */
document.addEventListener('click', e => {
  if (ui.justDragged) return;
  const d = e.target.closest('[data-do]'); if (d) { unlock(); return act(JSON.parse(d.dataset.do)); }
  const u = e.target.closest('[data-ui]'); if (u) { ui.swap = null; return render(); }
  const set = e.target.closest('[data-set]'); if (set) { const v = set.dataset.v; if (v === 'lada') return act({ t: 'settings', set: { deck: v, ...store.get('house'), ...(store.get('cats') ? { ownCats: store.get('cats') } : {}) } }); return act({ t: 'settings', set: { [set.dataset.set]: set.dataset.set === 'timer' ? +v : v } }); }
  const pk = e.target.closest('[data-pawn]'); if (pk) { const t = team(pk.dataset.pawn), k = Object.keys(TEAM); return act({ t: 'pawn', team: t.id, pawn: k[(k.indexOf(t.pawn) + 1) % 4] }); }
  if (!G()) return;
  const tool = e.target.closest('[data-tool]'); if (tool) return useTool(tool.dataset.tool, tool.dataset.team);
  const p = e.target.closest('.pawn.grab'); if (p) return act({ t: 'move', team: p.dataset.team });
  const tile = e.target.closest('.tile'), plate = e.target.closest('.plate');
  if (ui.swap && tile) {
    const tm = plate?.dataset.team; if (!tile.classList.contains('pick') && !tile.classList.contains('picked')) return;
    if (tile.classList.contains('picked')) ui.swap.tiles = []; else ui.swap.tiles.push({ id: tile.dataset.tile, team: tm });
    if (ui.swap.tiles.length === 2) { act({ t: 'swap', team: ui.swap.team, tiles: ui.swap.tiles.map(x => x.id) }); ui.swap = null; }
    return render();
  }
  if (G().phase !== 'place') return;
  const own = (tile || plate)?.closest('.setting.own'); if (!own || team(own.dataset.team).ready) return;
  if (ui.sel && plate && ui.selTeam === own.dataset.team && tile?.dataset.tile !== ui.sel) { act({ t: 'place', team: own.dataset.team, tile: ui.sel, slot: +plate.dataset.slot }); ui.sel = null; return render(); }
  if (tile) { ui.sel = ui.sel === tile.dataset.tile ? null : tile.dataset.tile; ui.selTeam = own.dataset.team; render(); }
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.plate[role=button]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('change', e => { if (e.target.dataset.rule) { const h = { ...store.get('house'), [e.target.dataset.rule]: +e.target.value }; store.set('house', h); return act({ t: 'settings', set: h }); } if (e.target.id === 'cats') store.set('cats', e.target.value); if (e.target.id === 'cats') act({ t: 'settings', set: { ownCats: e.target.value } }); if (e.target.id === 'own') act({ t: 'settings', set: { own: e.target.value } }); });
function useTool(k, id) {
  if (k === 'egg') act({ t: 'egg', team: id });
  if (k === 'nap') act({ t: 'nap' });
  if (k === 'fox') { ui.swap = ui.swap ? null : { team: id, tiles: [] }; render(); }
}

let lastEph = 0; const liveEph = o => { const n = performance.now(); if (n - lastEph > 55) { lastEph = n; eph(o); } };
document.addEventListener('pointerdown', e => {
  if (e.button || !G() || ui.drag) return;
  const pw = e.target.closest('.pawn.grab'), tl = e.target.closest('.setting.own .tile'), fk = e.target.closest('.tool.egg.can');
  const kind = pw ? 'pawn' : tl && G().phase === 'place' && !team(tl.closest('.setting').dataset.team).ready ? 'tile' : fk && !G().turn.eggs.some(f => f.team === fk.dataset.team) ? 'egg' : null;
  if (!kind) return;
  const el = pw || tl || fk; ui.drag = { kind, el, id: e.pointerId, x: e.clientX, y: e.clientY, team: el.dataset.team || el.closest('.setting').dataset.team, on: false };
});
document.addEventListener('pointermove', e => {
  const d = ui.drag; if (!d || d.id !== e.pointerId) return;
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return; d.on = true;
    if (d.kind !== 'pawn') { const src = d.kind === 'egg' ? d.el.querySelector('svg') : d.el, r = src.getBoundingClientRect(); d.ghost = src.cloneNode(true); d.ghost.classList.add('dragging'); Object.assign(d.ghost.style, { width: r.width + 'px', height: r.height + 'px' }); document.body.append(d.ghost); d.w = r.width; d.h = r.height; src.classList.add('lifted'); d.src = src; } else d.el.classList.add('held');
  }
  e.preventDefault();
  if (d.kind === 'pawn') {
    const r = $('#boardwrap').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top + geo.cell * .25; let best = 0, bd = 1e9;
    for (let i = 0; i < geo.pts.length - 1; i++) { const a = geo.pts[i], b = geo.pts[i + 1], vx = b.x - a.x, vy = b.y - a.y, f = Math.max(0, Math.min(.999, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy))), q = Math.hypot(a.x + vx * f - x, a.y + vy * f - y); if (q < bd) { bd = q; best = i + f; } }
    d.s = best; d.el.style.transform = `translate(${x - geo.cell * .37}px,${y - geo.cell * .95}px)`; d.el.style.zIndex = 9999; liveEph({ k: 'pawn', team: d.team, s: +best.toFixed(2) });
  } else {
    d.ghost.style.transform = `translate(${e.clientX - d.w / 2}px,${e.clientY - d.h * .6}px) scale(1.12) rotate(${d.kind === 'egg' ? -14 : 3}deg)`;
    $$('.over').forEach(x => x.classList.remove('over')); d.to = target(d, e)?.el; d.to?.classList.add('over');
    if (d.kind === 'egg') { const c = $('#cardwrap .card')?.getBoundingClientRect(); if (c) liveEph({ k: 'egg', team: d.team, p: Math.max(.05, 1 - Math.max(0, e.clientY - c.bottom) / 260) }); }
  }
}, { passive: false });
function target(d, e) {
  const at = document.elementFromPoint(e.clientX, e.clientY); if (!at) return null;
  if (d.kind === 'egg') { const el = at.closest('#cardwrap'); return el && { el: $('.card', el) }; }
  const pl = at.closest('.setting.own .plate'); if (pl && pl.dataset.team === d.team) return { el: pl, slot: +pl.dataset.slot };
  const st = at.closest('.setting.own'); return st && st.dataset.team === d.team && at.closest('.hand') ? { el: at.closest('.hand'), slot: null } : null;
}
function drop(e, cancel) {
  const d = ui.drag; if (!d || d.id !== e.pointerId) return; ui.drag = null;
  if (!d.on) { if (ui.dirty) { ui.dirty = false; render(); } return; }
  ui.justDragged = true; setTimeout(() => { ui.justDragged = false; }, 60);
  const tg = cancel || d.kind === 'pawn' ? null : target(d, e);
  d.ghost?.remove(); d.src?.classList.remove('lifted'); $$('.over').forEach(x => x.classList.remove('over')); d.el.classList.remove('held');
  if (d.kind === 'pawn') {
    const t = team(d.team), m = G().turn?.moves.find(m => m.team === d.team), goal = m && Math.max(0, Math.min(G().goal, t.pos + m.steps));
    if (!cancel && m && Math.abs((d.s ?? -9) - goal) <= .75) { ui.spots.set(d.team, goal); d.el.classList.add('land'); setTimeout(() => d.el.classList.remove('land'), 300); sound('pawn'); spot(d.el, goal, d.team); act({ t: 'move', team: d.team }); }
    else { eph({ k: 'pawn', team: d.team, end: 1, s: 0 }); spot(d.el, t.pos, d.team); if (!cancel && m) toast(`Ni ska gå ${steps(m.steps)} ${m.steps < 0 ? 'bakåt' : 'framåt'}, till ${goal === G().goal ? 'Högsta pinnen' : 'ägg ' + goal}.`); }
  } else if (d.kind === 'egg') { eph({ k: 'egg', team: d.team, p: 0 }); if (tg) act({ t: 'egg', team: d.team }); }
  else if (tg) { ui.sel = null; act({ t: 'place', team: d.team, tile: d.el.dataset.tile, slot: tg.slot }); }
  if (ui.dirty) { ui.dirty = false; render(); }
}
document.addEventListener('pointerup', e => drop(e)); document.addEventListener('pointercancel', e => drop(e, true));

/* ================= Dialogs ================= */
function open(html) { const d = $('#dlg'); d.innerHTML = `<button class="shutx" aria-label="Stäng">${icon('x')}</button>${html}`; $('.shutx', d).onclick = () => d.close(); if (!d.open) d.showModal(); d.scrollTop = 0; return d; }
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') e.target.close(); });
function rules() {
  open(`<h2>Så spelar ni</h2><p>Alla höns vill sitta på Högsta pinnen. Vägen dit är stekta ägg. Först upp vinner kvällen och får vara odräglig till i morgon.</p>
  <ol class="rules"><li><b>Fyll redena.</b> Alla får fyra kycklingar med var sitt ämne. Lägg dem i redena, från Chansar (1 steg) till Kackelsäker (4 steg).</li>
  <li><b>Läs och svara.</b> Ni svarar i tur och ordning, först på ettorna och sist på fyrorna. Någon annan läser frågan högt. Rätt svar ger lika många steg som redet är värt.</li>
  <li><b>Vänd och döm.</b> Säg svaret högt, tryck på knappen och låt de andra döma. Blev det fel finns Ångra.</li><li><b>Flytta.</b> Dra hönan till ägget som lyser.</li></ol>
  <h3>Fula knep</h3><dl class="kit"><dt>${egg('#e0218a')}</dt><dd><b>Lägg ett ägg, två per runda.</b> Vet ni bättre? Lägg ett ägg under någon annans fråga. Svarar de fel och ni rätt går ni framåt, annars bakåt. ${S ? `I kväll: ${steps(S.settings.early)} om ägget låg där innan kortet lästes, ${steps(S.settings.late)} om det kom efter, ${steps(S.settings.loss)} bakåt vid fel.` : 'Rätt ger 2 steg, fel kostar 1.'}</dd>
  <dt>${fox()}</dt><dd><b>Räven, en gång per runda.</b> Byter plats på två ospelade kycklingar från olika lag, innan kortet läses.</dd>
  <dt>${nap()}</dt><dd><b>Tuppluren, en gång per kväll.</b> Blunda, och få en ny fråga i samma ämne.</dd></dl>
  <p><b>Rosa ägg</b> är äggtoddy. Den som landar där får ett extra ägg, och alla skålar.</p><p><b>Viska</b> stänger av ljudet från er plats medan ni överlägger. De andra ser att ni viskar.</p>
  <p><b>Eget spel hemma?</b> Välj Vår egen låda i lobbyn. Där ställer ni in ämnen och poäng. Andra poäng, till exempel för skrivna svar, justerar ni under Rätta en pjäs i menyn.</p>`);
}
async function menu() {
  const g = G(), s = S.settings, me = S.devices[ident.id], here = Object.values(S.devices).filter(d => d.place === me.place), au = S.audio[me.place];
  let devs = []; try { devs = await navigator.mediaDevices.enumerateDevices(); } catch {}
  const list = (k, t) => { const d = devs.filter(d => d.kind === k && d.deviceId); const cur = stream?.getTracks().find(x => x.kind === k.slice(0, 5))?.getSettings().deviceId; return d.length > 1 ? `<label>${t}<select data-dev="${k}">${d.map(x => `<option value="${esc(x.deviceId)}" ${x.deviceId === cur ? 'selected' : ''}>${esc(x.label || t)}</option>`).join('')}</select></label>` : ''; };
  const seg = (k, o) => `<div class="seg">${o.map(([v, t]) => `<button data-set="${k}" data-v="${v}" aria-checked="${s[k] === v}">${t}</button>`).join('')}</div>`;
  const d = open(`<h2>Hönsgård ${esc(code)}</h2><div class="mrow"><button class="btn ghost" id="mr">Så spelar ni</button><button class="btn ghost" id="ms">Bjud hit</button></div>
  ${here.length > 1 ? `<h3>Ljudet i ${esc(me.place)}</h3><p>${au === ident.id ? 'Mikrofon och högtalare går genom den här skärmen.' : `Ljudet går genom skärmen hos ${esc(S.devices[au]?.names.join(' & '))}.`}</p>${au === ident.id ? '' : '<button class="btn" data-do=\'{"t":"audio"}\' data-close>Ta ljudet hit</button>'}` : ''}
  <h3>Ljudeffekter</h3><div class="seg"><button id="s1" aria-checked="${ui.sound}">På</button><button id="s0" aria-checked="${!ui.sound}">Av</button></div>
  <h3>Betänketid</h3>${seg('timer', [[0, 'Ingen'], [30, '30 s'], [60, '60 s'], [90, '90 s']])}
  <h3>Vem ser frågan?</h3>${seg('show', [['alla', 'Alla'], ['lasare', 'Bara den som läser']])}
  <h3>Visa ert riktiga bräde</h3><p>Öppna gårdens länk på en extra mobil, ange samma plats som ni och välj <b>Använd den här mobilen som bordskamera</b>.</p>${list('videoinput', 'Kamera')}${list('audioinput', 'Mikrofon')}
  ${g && g.phase !== 'over' ? `<h3>Rätta en pjäs</h3>${g.teams.map(t => `<div class="fix">${pawn(t.pawn)}<span>${esc(t.name)}</span><button data-do='{"t":"nudge","team":"${t.id}","d":-1}' aria-label="Ett steg bakåt">−</button><b>${t.pos}</b><button data-do='{"t":"nudge","team":"${t.id}","d":1}' aria-label="Ett steg framåt">+</button>${mineIs(t.id) ? '' : `<button class="link" data-do='{"t":"takeover","team":"${t.id}"}' data-close>Styr åt dem</button>`}</div>`).join('')}` : ''}
  <div class="mrow end">${g ? '<button class="btn ghost" id="endg">Avsluta partiet</button>' : ''}<button class="btn no" id="lv">Lämna hönsgården</button></div>`);
  $('#mr').onclick = rules; $('#ms').onclick = () => { d.close(); share(); };
  $('#s1').onclick = $('#s0').onclick = e => { ui.sound = e.target.id === 's1'; setSound(ui.sound); store.set('sound', ui.sound); menu(); };
  $$('[data-close]', d).forEach(b => b.addEventListener('click', () => d.close()));
  $$('[data-set],.fix [data-do]', d).forEach(b => b.addEventListener('click', () => setTimeout(() => d.open && $('.fix,.seg', d) && menu(), 160)));
  $$('select', d).forEach(x => x.onchange = async () => { const v = $('[data-dev=videoinput]', d)?.value, a = $('[data-dev=audioinput]', d)?.value; stream?.getTracks().forEach(t => t.stop()); const n = await getMedia(v, a); if (n) { stream = n; await mesh.swap(n); faces(); } });
  if ($('#endg')) $('#endg').onclick = e => { if (e.target.dataset.sure) { act({ t: 'end' }); d.close(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Tryck igen för att avsluta'; } };
  $('#lv').onclick = () => { d.close(); quit = true; tx({ t: 'leave' }); store.set('seat' + slot, null); params.delete('bord'); history.replaceState(null, '', location.pathname); setTimeout(leave, 80); };
}

new ResizeObserver(() => { if (G() && !ui.drag) board(); }).observe($('#boardwrap'));
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
window.__lb = { get S() { return S; }, get mesh() { return mesh; }, geo };
hall();
