/** Spelkväll – video, a live view of the real board, and a panel that keeps the order. */
import { drawTrack } from './track.js';
import { TEAM, COLOR_NAME, icon, catIcon, logo, blast } from './art.js';
import { Mesh } from './rtc.js';
import { play, unlock, setSound } from './sound.js';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get: k => { try { return JSON.parse(localStorage.getItem('sk.' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('sk.' + k, JSON.stringify(v)); } catch {} } };
const rand = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join('');
const params = new URLSearchParams(location.search), slot = params.get('enhet') || '';   // ?enhet=2 = a second identity in the same browser
const ident = store.get('id' + slot) || { id: rand(14), secret: rand(32) }; store.set('id' + slot, ident);
let S = null, ws = null, mesh = null, code = null, seatInfo = null, stream = null, skew = 0, quit = false, retry = 0;
const ui = { view: 'bada', mic: true, cam: true, sel: null, swap: null, gong: 0, cams: 0, sound: store.get('sound') !== false }; setSound(ui.sound);
const put = (el, html) => { if (el.h !== html) { el.h = html; el.innerHTML = html; } };

/* ================= Entrance ================= */
const and = n => n.length < 2 ? n[0] || '' : `${n.slice(0, -1).join(', ')} & ${n.at(-1)}`;
function hall(msg = '') {
  $('#room').hidden = true; $('#hall').hidden = false;
  const invited = (params.get('bord') || '').toUpperCase(), last = store.get('seat' + slot), back = last && (!invited || invited === last.code);
  $('#hall').innerHTML = `<div class="hallbox">${logo()}<h1>Spelkväll</h1><p class="lead">Spela ert eget brädspel tillsammans, fast ni sitter på olika håll.</p>
    ${msg ? `<p class="fault" role="alert">${esc(msg)}</p>` : ''}
    ${back ? `<button class="btn big" id="back">Tillbaka till ${esc(last.code)}<small>${last.role === 'kamera' ? 'Brädeskamera' : esc(and(last.names))}, ${esc(last.place)}</small></button>` : ''}
    ${invited && !back ? '' : `<button class="btn ${back ? 'ghost' : 'big'}" id="new">Öppna ett nytt rum</button>`}
    <form id="codeform"><label for="code">Har ni fått en rumskod?</label><div class="row"><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" placeholder="t.ex. BALUKO42" value="${esc(back ? '' : invited)}"><button class="btn">Gå in</button></div></form>
    <button class="link" id="how">Så fungerar det</button></div>`;
  $('#new')?.addEventListener('click', () => sitForm(null, [])); $('#back')?.addEventListener('click', () => { unlock(); sit(last.code, last.names, last.place, last.role); }); $('#how').onclick = help;
  $('#codeform').onsubmit = async e => {
    e.preventDefault(); const c = $('#code').value.trim().toUpperCase(); if (!c) return $('#code').focus();
    try { const r = await fetch('/api/bord/' + encodeURIComponent(c)), j = await r.json(); if (!r.ok) return hall(r.status === 404 ? `Rummet ${c} finns inte. Kontrollera koden med den som bjöd in.` : j.error); j.people?.length ? whoAreYou(c, j) : sitForm(c, j.places); }
    catch { hall('Det gick inte att nå servern. Kontrollera nätet och försök igen.'); }
  };
  if (invited && !back && !msg) $('#codeform').requestSubmit();
  if (invited && back && !msg && last.role === 'hand') $('#back').click();       // a phone that is reloaded goes straight back to its buttons
}
/** A phone next to the shared screen: pick your name and it becomes your own controls. No camera, no sound. */
function whoAreYou(c, j) {
  $('#hall').innerHTML = `<div class="hallbox who"><h1>Rum ${esc(c)}</h1><h2>Vem är du?</h2><p class="lead">Välj ditt namn, så blir telefonen din handkontroll. Bild och ljud går genom den stora skärmen.</p>
    ${j.places.map(pl => { const p = j.people.filter(x => x.place === pl); return p.length ? `<section><h3>${esc(pl)}</h3><div class="names">${p.map(x => `<button class="btn" data-n="${esc(x.name)}" data-p="${esc(pl)}">${esc(x.name)}</button>`).join('')}</div></section>` : ''; }).join('')}
    <button class="btn ghost" id="newseat">Den här enheten ska ha kamera och ljud</button><p class="hint">Välj det för en laptop på en ny plats, eller om ni spelar med bara telefoner.</p></div>`;
  $$('[data-n]').forEach(b => b.onclick = () => { unlock(); b.disabled = true; sit(c, [b.dataset.n], b.dataset.p, 'hand'); }); $('#newseat').onclick = () => sitForm(c, j.places);
}
async function getMedia(cam, mic, role) {
  const md = navigator.mediaDevices; if (!md?.getUserMedia) return null;
  if (role === 'hand') return null;
  if (role) { try { const s = await md.getUserMedia({ video: { ...(cam ? { deviceId: { exact: cam } } : { facingMode: { ideal: 'environment' } }), width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 15 } } }); s.getVideoTracks()[0].contentHint = 'detail'; return s; } catch { return null; } }
  const video = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, ...(cam ? { deviceId: { exact: cam } } : { facingMode: 'user' }) }, audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(mic ? { deviceId: { exact: mic } } : {}) };
  for (const c of [{ video, audio }, { video: true, audio: true }, { audio }, { video }]) try { return await md.getUserMedia(c); } catch {}
  return null;
}
/** How many play at this place, with one name field each. */
const crew = names => `<fieldset class="crew"><legend>Hur många spelar hos er?</legend><div class="step"><button type="button" data-step="-1" aria-label="Färre">–</button><output id="count">${Math.max(1, names.length || 2)}</output><button type="button" data-step="1" aria-label="Fler">+</button></div><div id="people">${Array.from({ length: Math.max(1, names.length || 2) }, (_, i) => seatName(i, names[i])).join('')}</div></fieldset>`;
const seatName = (i, v = '') => `<input ${i ? '' : 'id="names" required'} maxlength="80" placeholder="Spelare ${i + 1}" aria-label="Spelare ${i + 1}" value="${esc(v)}" autocomplete="off">`;
function bindCrew() { $$('[data-step]').forEach(b => b.onclick = () => { const box = $('#people'), n = box.children.length + +b.dataset.step; if (n < 1 || n > 8) return; if (n > box.children.length) { box.insertAdjacentHTML('beforeend', seatName(n - 1)); box.lastElementChild.focus(); } else box.lastElementChild.remove(); $('#count').textContent = n; }); }
function crewNames() { const n = $$('#people input').flatMap(i => i.value.split(/,|&| och /)).map(s => s.trim()).filter(Boolean); if (new Set(n.map(x => x.toLowerCase())).size < n.length) { toast('Två spelare på samma plats kan inte heta likadant.'); return []; } return n; }
function editCrew() {
  open(`<h2>Spelare i ${esc(me().place)}</h2><form id="crew">${crew(me().names)}<button class="btn big">Spara</button></form>`); bindCrew();
  $('#crew').onsubmit = e => { e.preventDefault(); const n = crewNames(); if (!n.length) return; if (S.teams.reduce((k, t) => k + t.size, 0) - me().names.length + n.length > 8) return toast('Ni kan vara högst åtta spelare.'); seatInfo = { ...seatInfo, names: n }; const old = ws; connect(); old.close(); $('#dlg').close(); };
}
function sitForm(c, places) {
  const last = store.get('seat' + slot) || {};
  $('#hall').innerHTML = `<form class="hallbox sit" id="sit"><h1>${c ? `Rum ${esc(c)}` : 'Nytt rum'}</h1><div class="preview"><video id="pv" autoplay playsinline muted></video><p id="pvtxt">Slår på kameran…</p></div>
    <label for="place">Var är ni?</label><input id="place" required maxlength="24" placeholder="Stockholm" list="places" value="${esc(last.place || '')}" autocomplete="off"><datalist id="places">${places.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
    ${places.length ? `<div class="chips">${places.map(p => `<button type="button" class="chip" data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div>` : ''}
    ${crew(last.names || [])}
    <p class="hint">Flera skärmar i samma rum? Ange samma plats, så sköter appen ljudet utan rundgång.</p>
    <button class="btn big">Gå in</button>${c ? '<button type="button" class="btn ghost" id="ascam">Använd som brädeskamera</button>' : ''}<button type="button" class="link" id="cancel">Avbryt</button></form>`;
  bindCrew(); $$('.chip').forEach(b => b.onclick = () => { $('#place').value = b.dataset.p; });
  const stop = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };
  $('#cancel').onclick = () => { params.delete('bord'); history.replaceState(null, '', location.pathname); stop(); hall(); };
  const ready = getMedia().then(s => { stream = s; const v = $('#pv'); if (!v) return; if (s?.getVideoTracks().length) { v.srcObject = s; v.play().catch(() => {}); $('#pvtxt').hidden = s.getAudioTracks().length > 0; $('#pvtxt').textContent = 'Mikrofonen kom inte igång. Tillåt den i webbläsaren och ladda om.'; } else $('#pvtxt').textContent = 'Ingen kamera. Tillåt kamera och mikrofon i webbläsaren.'; });
  if (c) $('#ascam').onclick = async () => { const place = $('#place').value.trim(); if (!place) { $('#place').focus(); return toast('Skriv först var ni är.'); } unlock(); await ready; stop(); sit(c, [], place, 'kamera'); };
  $('#sit').onsubmit = async e => { e.preventDefault(); unlock(); const names = crewNames(), place = $('#place').value.trim(); if (!names.length || !place) return; if (e.submitter) e.submitter.disabled = true; await ready; sit(c, names, place); };
}

/* ================= Connection ================= */
async function sit(c, names, place, role) {
  code = c; seatInfo = { names, place, role }; quit = false; stream ||= await getMedia(null, null, role);
  mesh = new Mesh({ me: ident.id, send: (to, d) => tx({ t: 'sig', to, d }), onChange: () => S && render() });
  guard(); mesh.stream = stream; mesh.board = role === 'kamera'; mesh.deaf = id => S?.devices[id]?.role === 'kamera'; connect(); awake();
}
const tx = o => { if (ws?.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; };
const act = a => { if (!tx({ t: 'act', a })) toast('Ingen kontakt just nu. Vi försöker igen.'); };
function connect() {
  const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  w.onopen = () => tx({ t: 'hello', create: !code, code, ...ident, ...seatInfo });
  w.onmessage = e => {
    if (w !== ws) return; const m = JSON.parse(e.data);
    if (m.t === 'welcome') { code = m.code; mesh.ice = m.ice; retry = 0; document.body.classList.remove('offline'); store.set('seat' + slot, { code, ...seatInfo }); const u = new URL(location.href); u.searchParams.set('bord', code); history.replaceState(null, '', u); $('#hall').hidden = true; $('#hall').innerHTML = ''; $('#room').hidden = false; bar(); }
    else if (m.t === 'state') { S = m.s; skew = S.now - Date.now(); render(); } else if (m.t === 'ev') events(m.ev, m.by); else if (m.t === 'sig') mesh.signal(m.from, m.d);
    else if (m.t === 'snap') snap(m.to); else if (m.t === 'read') reading(m);
    else if (m.t === 'eph') {  } else if (m.t === 'err') toast(m.msg); else if (m.t === 'fatal') leave(m.msg);
  };
  w.onclose = () => { if (quit || w !== ws) return; document.body.classList.add('offline'); setTimeout(connect, Math.min(8000, 500 * 2 ** retry++)); };
}
setInterval(() => tx({ t: 'ping' }), 20000);
function leave(msg) { quit = true; for (const id of [...(mesh?.peers.keys() || [])]) mesh.drop(id); ws?.close(); stream?.getTracks().forEach(t => t.stop()); stream = S = seatInfo = null; for (const s of ['#faces', '#live', '#camself']) $(s).innerHTML = ''; $('#camself').hidden = $('#live').hidden = true; document.body.className = ''; ui.cams = 0; hall(msg); }
const goOut = () => { quit = true; tx({ t: 'leave' }); store.set('seat' + slot, null); params.delete('bord'); history.replaceState(null, '', location.pathname); setTimeout(leave, 80); };
async function awake() { try { await navigator.wakeLock?.request('screen'); } catch {} }

/* A phone that was locked, got a call or showed another app may come back with a dead socket, camera or microphone. */
let hidAt = 0, renewing = false, tries = 0;
const lost = t => t.readyState === 'ended' || t.muted;
const inRoom = () => code && !quit && seatInfo;
function guard() { for (const t of stream?.getTracks() || []) if (!t.guarded) { t.guarded = true; t.addEventListener('ended', () => stream?.getTracks().includes(t) && renew()); t.addEventListener('mute', () => setTimeout(() => stream?.getTracks().includes(t) && t.muted && renew(), 2500)); } }
async function renew(force) {
  if (renewing || !inRoom() || seatInfo.role === 'hand' || document.hidden || (!force && (tries >= 3 || (stream && !stream.getTracks().some(lost))))) return;
  renewing = true; tries++; const id = k => stream?.getTracks().find(t => t.kind === k)?.getSettings().deviceId; const cam = id('video'), mic = id('audio');
  stream?.getTracks().forEach(t => t.stop()); const n = await getMedia(cam, mic, seatInfo.role) || await getMedia(null, null, seatInfo.role); renewing = false;
  if (!inRoom()) return n?.getTracks().forEach(t => t.stop());
  if (n) { stream = n; guard(); await mesh.swap(n); if (S) render(); } else toast('Kameran och mikrofonen är avstängda. Tryck på mikrofonen för att försöka igen.');
}
function back() {
  if (document.hidden) { hidAt = Date.now(); return; } if (!inRoom()) return;
  awake(); wake(); tries = 0; if (ws.readyState !== 1 || (hidAt && Date.now() - hidAt > 4000)) { const old = ws; connect(); old.close(); } hidAt = 0;
  setTimeout(renew, 1200);   // iOS often hands the tracks back by itself within a second
}
document.addEventListener('visibilitychange', back); addEventListener('pageshow', e => e.persisted && back()); addEventListener('online', back);
/** Sound needs a touch on iOS, at the start and after every interruption. */
let muzzled = false;
const start = v => v.play().catch(e => { if (e.name === 'NotAllowedError' && !muzzled) { muzzled = true; toast('Tryck på skärmen för att få ljud.'); } });
function wake() { unlock(); muzzled = false; $$('#faces video, #live video, #camself video').forEach(v => { if (v.srcObject && v.paused) start(v); }); }
document.addEventListener('click', () => inRoom() && wake(), true);

/* ================= State helpers ================= */
const G = () => S?.game, me = () => S.devices[ident.id], team = id => S.teams.find(t => t.id === id), is = id => S.mine.includes(id), col = t => TEAM[t.color];
const alone = () => Object.values(S.devices).filter(d => d.online && d.role !== 'kamera').length < 2, steps = n => `${Math.abs(n)} steg`, who = id => and(S?.devices[id]?.names || []) || 'Någon';
const nm = t => `<b class="nm" style="--team:${col(t)}">${esc(t.name)}</b>`, cams = () => Object.values(S.devices).filter(d => d.role === 'kamera' && d.online && d.place !== me().place);
const B = (a, t, c = '') => `<button class="btn ${c}" data-do="${esc(JSON.stringify(a))}">${t}</button>`;

/* ================= Bar, faces, live board ================= */
function bar() {
  $('#bar').innerHTML = `<button id="share"><b>Spelkväll</b><span>${esc(code)}</span>${icon('share-2')}</button><div class="seg" id="views" role="radiogroup" aria-label="Bild" hidden>${[['bord', 'Brädet'], ['bada', 'Båda'], ['ansikten', 'Ansikten']].map(([k, t]) => `<button role="radio" data-view="${k}">${t}</button>`).join('')}</div>
    <div class="tools">${seatInfo?.role === 'hand' ? `<button id="board" aria-label="Visa brädet">${icon('layout-grid')}</button>` : ''}<button id="whisper" title="Stäng av ljudet från er medan ni överlägger">${icon('ear')}<span>Överlägg</span></button><button id="mic" aria-label="Mikrofon">${icon('mic')}</button><button id="cam" aria-label="Kamera">${icon('video')}</button><button id="menu" aria-label="Meny">${icon('menu')}</button></div>`;
  $$('[data-view]').forEach(b => b.onclick = () => { ui.view = b.dataset.view; render(); });
  if ($('#board')) $('#board').onclick = () => { if (!G()) return toast('Brädet kommer när spelet börjar.'); document.body.classList.toggle('bigtrack'); track(); };
  $('#share').onclick = share; $('#menu').onclick = menu;
  $('#whisper').onclick = () => act({ t: 'whisper', on: !S.whisper[me().place] }); $('#mic').onclick = () => { if (!stream?.getAudioTracks().length) { ui.mic = true; tries = 0; return renew(true); } ui.mic = !ui.mic; render(); }; $('#cam').onclick = () => { ui.cam = !ui.cam; render(); };
}
/** The invitation always shows the link itself: copying and sharing can be refused by the browser. */
function share() {
  const url = `${location.origin}/?bord=${code}`, text = `Kom in i Spelkväll, rum ${code}: ${url}`, touch = matchMedia('(pointer:coarse)').matches;
  open(`<h2>Bjud in till rum ${esc(code)}</h2><p class="lead">Skicka länken, eller läs upp koden.</p><input id="link" readonly value="${esc(url)}" aria-label="Länk till rummet">
    <div class="row wrap invite"><button class="btn big" id="copy">Kopiera länken</button>${navigator.share ? '<button class="btn ghost" id="send">Dela</button>' : ''}${touch ? `<a class="btn ghost" href="sms:?&body=${encodeURIComponent(text)}">Sms</a>` : ''}<a class="btn ghost" href="mailto:?subject=${encodeURIComponent('Spelkväll')}&body=${encodeURIComponent(text)}">Mejl</a></div><p class="hint" id="copied" role="status"></p>`);
  const link = $('#link'), mark = () => { link.focus(); link.setSelectionRange(0, url.length); }; link.onclick = mark;
  $('#copy').onclick = async () => {
    let ok = false; mark(); try { ok = document.execCommand('copy'); } catch {} if (!ok) try { await navigator.clipboard.writeText(url); ok = true; } catch {}
    mark(); $('#copied').textContent = ok ? 'Länken är kopierad. Klistra in den i ett sms eller mejl.' : `Webbläsaren stoppade kopieringen. Länken är markerad: ${touch ? 'håll fingret på den och välj Kopiera' : 'tryck Ctrl+C'}.`;
  };
  if ($('#send')) $('#send').onclick = () => navigator.share({ title: 'Spelkväll', text: `Kom in i rum ${code}`, url }).catch(e => { if (e.name !== 'AbortError') { mark(); $('#copied').textContent = 'Det gick inte att dela härifrån. Kopiera länken i stället.'; } });
}
const setVid = (v, src) => { if (v.srcObject !== (src || null)) { v.srcObject = src || null; if (src) start(v); } };

function stage() {
  const m = me(), here = S.audio[m.place] === ident.id, hush = !!S.whisper[m.place];
  stream?.getAudioTracks().forEach(t => { t.enabled = here && ui.mic && !hush; }); stream?.getVideoTracks().forEach(t => { t.enabled = ui.cam; });
  const flag = (id, on, a, b) => { const e = $(id), k = on ? a : b; if (e.k !== k) { e.k = k; $('.ic', e).outerHTML = icon(k); } e.classList.toggle('off', !on); }; flag('#mic', ui.mic && here && !!stream?.getAudioTracks().length, 'mic', 'mic-off'); flag('#cam', ui.cam && !!stream?.getVideoTracks().length, 'video', 'video-off'); $('#whisper').classList.toggle('on', hush); $('#whisper').setAttribute('aria-pressed', hush);
  const hand = m.role === 'hand', away = hand ? [] : Object.values(S.devices).filter(d => d.id !== ident.id && d.role !== 'hand' && (d.place !== m.place || !d.role)), far = away.filter(d => !d.role).sort((a, b) => a.place.localeCompare(b.place) || a.id.localeCompare(b.id)), box = $('#faces'), T = G()?.turn;
  const paint = (id, d, src, state) => {
    let f = $(`[data-dev="${id}"]`, box); if (!f) { f = document.createElement('figure'); f.className = 'face'; f.dataset.dev = id; f.innerHTML = '<video autoplay playsinline></video><i class="nocam"></i><span class="tag"></span><figcaption></figcaption>'; $('video', f).muted = true; box.append(f); }
    setVid($('video', f), src); const ts = S.teams.filter(t => t.members.some(k => d.names.some(n => k === d.place + '|' + n.toLowerCase()))), lead = ts.find(t => t.id === T?.team) || ts[0];
    f.style.setProperty('--team', lead ? col(lead) : '#8fa6b5'); f.classList.toggle('turn', !!T && ts.some(t => t.id === T.team)); f.classList.toggle('dark', !src?.getVideoTracks().length || (id === 'me' && !ui.cam)); put($('.nocam', f), esc(d.names.map(n => n[0]).join(''))); put($('figcaption', f), `<b>${esc(and(d.names))}</b><span>${esc(d.place)}</span>`);
    const dares = T ? T.challenges.filter(c => ts.some(t => t.id === c.team)).map(c => esc(team(c.team).name)) : [];
    const tag = !d.online ? 'Borta' : S.whisper[d.place] ? 'Överlägger' : dares.length ? `${dares.join(' & ')} lägger BW` : T?.reader && ['card', 'question'].includes(G()?.phase) && ts.some(t => t.id === T.reader) ? `${esc(team(T.reader).name)} läser` : state && state !== 'connected' ? 'Kopplar upp…' : ''; put($('.tag', f), tag); $('.tag', f).hidden = !tag; return f;
  };
  $$('.face', box).forEach(f => { if (f.dataset.dev !== 'me' && !far.some(d => d.id === f.dataset.dev)) f.remove(); });
  for (const d of far) { const p = mesh.peers.get(d.id); const v = $('video', paint(d.id, d, p?.stream, p?.state || 'new')), quiet = !(here && d.place !== m.place && S.audio[d.place] === d.id); if (v.muted !== quiet) { v.muted = quiet; if (v.srcObject && v.paused) start(v); } }
  paint('me', m, stream).classList.add('self'); box.dataset.n = far.length;
  let e = $('.empty', box); if (!far.length && !e) { e = document.createElement('div'); e.className = 'empty'; e.innerHTML = '<p>Ingen på andra sidan ännu.</p><button class="btn">Bjud in</button>'; $('button', e).onclick = share; box.prepend(e); } else if (far.length) e?.remove();
  const c = cams(); if (c.length > ui.cams) { ui.view = 'bada'; toast(`Nu ser ni brädet i ${c[0].place}.`); } ui.cams = c.length; $('#views').hidden = !c.length;
  const el = $('#live'), d = c[0]; el.hidden = !d || ui.view === 'ansikten'; document.body.dataset.view = d ? ui.view : 'ansikten'; $$('[data-view]', $('#views')).forEach(b => b.setAttribute('aria-checked', b.dataset.view === ui.view));
  if (d) { if (!el.children.length) el.innerHTML = '<video autoplay playsinline muted></video><span></span>'; const v = $('video', el); v.muted = true; setVid(v, mesh.peers.get(d.id)?.stream); el.dataset.rot = d.rot || 0; put($('span', el), `Brädet i ${esc(d.place)}`); }
  mesh.sync(away.filter(d => d.online || mesh.peers.has(d.id)).map(d => d.id));
}
setInterval(() => { if (S && mesh) for (const id of mesh.peers.keys()) $(`[data-dev="${id}"]`)?.classList.toggle('talking', mesh.level(id) > .03); }, 200);
function camself() {
  const m = me(), el = $('#camself'); el.hidden = false; $('#room').hidden = true;
  mesh.sync(Object.values(S.devices).filter(d => d.place !== m.place && !d.role && (d.online || mesh.peers.has(d.id))).map(d => d.id));
  if (!el.children.length) { el.innerHTML = `<video autoplay playsinline muted></video><div><h2>Brädeskamera i ${esc(m.place)}</h2><p>Ställ mobilen högt och rikta den rakt ner mot brädet.</p><p class="seen"></p><button class="btn" id="crot">Vrid bilden</button><button class="btn ghost" id="cout">Sluta filma</button></div>`; $('#crot').onclick = () => act({ t: 'rot' }); $('#cout').onclick = goOut; }
  setVid($('video', el), stream); el.dataset.rot = m.rot || 0; const n = [...mesh.peers.values()].filter(p => p.state === 'connected').length; $('.seen', el).textContent = !stream ? 'Kameran är avstängd. Tillåt kamera i webbläsaren och försök igen.' : n ? `${n} ${n === 1 ? 'skärm' : 'skärmar'} ser brädet nu.` : 'Väntar på att någon på den andra platsen ska titta.';
}

/* ================= The board drawn by the app ================= */
function track() {
  const g = G(), el = $('#track'); el.hidden = !g; if (!g) { el.innerHTML = ''; el.api = null; document.body.classList.remove('bigtrack'); return; }
  const mayMove = g.phase === 'move' ? g.turn.moves.filter(m => canMove(m.team)).map(m => m.team) : [];
  drawTrack(el, { goal: g.goal, stretch: S.settings.stretch, winner: g.winner, turn: g.turn?.team, teams: S.teams.map(t => ({ id: t.id, name: t.name, pos: t.pos, color: col(t), move: mayMove.includes(t.id) ? g.turn.moves.find(m => m.team === t.id).steps : 0 })), big: document.body.classList.contains('bigtrack'), onMove: id => act({ t: 'move', team: id }), onStep: () => me().role !== 'hand' && S.audio[me().place] === ident.id && sound('pawn'), onToggle: () => { document.body.classList.toggle('bigtrack'); track(); } });
}
new ResizeObserver(() => { if (S && G()) track(); }).observe($('#track'));
/** Everyone moves their own piece. If a player has dropped out, anyone may do it. */
const canMove = id => is(id) || alone() || !Object.values(S.devices).some(d => d.online && team(id).members.some(k => d.names.some(n => k === d.place + '|' + n.toLowerCase())));

/* ================= Panel ================= */
function render() {
  if (!S || !$('#bar').children.length || !me()) return; if (me().role === 'kamera') return camself();
  const g = G(); if (g?.phase !== 'swap') ui.swap = null; if (g?.phase !== 'place') ui.sel = null;
  // When everyone at a shared screen has their own phone, that screen only shows faces, board and what happens.
  const held = Object.values(S.devices).filter(d => d.role === 'hand' && d.online && d.place === me().place).flatMap(d => d.names.map(n => n.toLowerCase()));
  document.body.classList.toggle('hand', me().role === 'hand'); document.body.classList.toggle('show', !me().role && !!g && me().names.every(n => held.includes(n.toLowerCase())));
  document.body.dataset.phase = g?.phase || 'lobby'; stage(); prompt(); document.body.dataset.teams = S.teams.length; g ? teams() : lobby(); track();
}
function prompt() {
  const g = G(), s = S.settings, many = S.mine.length > 1, one = S.mine.length === 1 && team(S.mine[0]).size === 1; let txt = '', btn = '', plate = '';
  if (!g) txt = S.teams.length < 2 ? 'Vänta in de andra, eller dela länken.' : 'Välj färg och börja när alla är här.';
  else {
    const T = g.turn, t = T && team(T.team), R = T?.reader && team(T.reader), reads = !R || is(R.id) || !present(R), tile = T && t.slots[T.slot];
    if (tile && ['card', 'question', 'counter', 'judge'].includes(g.phase)) plate = `<div class="plate" style="--team:${col(t)}"><em>${T.slot + 1}</em><h2>${esc(tile.cat)}</h2>${catIcon(tile.cat)}${T.challenges.map(c => `<span class="laid ${c.verdict === false ? 'lost' : ''}" title="${esc(team(c.team).name)} har lagt BW">${blast(col(team(c.team)))}</span>`).join('')}</div>`;
    if (g.phase === 'place') {
      const mine = S.mine.map(team), left = mine.filter(t => !t.ready), short = S.teams.filter(t => !t.ready && t.hand.length + t.slots.filter(Boolean).length < g.per);
      txt = s.tiles === 'pase' && short.length ? `Runda ${g.round}. ${S.vision ? `Dra ${word(g.per).toLowerCase()} kategorier var, lägg dem på plats 1–${g.per} och fota.` : `Dra ${word(g.per).toLowerCase()} ${g.per > 1 ? 'kategorier' : 'kategori'} var och välj dem i appen.`}` : left.length ? `Runda ${g.round}. Lägg brickorna: starkaste ämnet på högsta platsen.` : `Väntar på ${S.teams.filter(t => !t.ready).map(nm).join(' och ')}.`;
      btn = (S.vision && anyCam() && s.tiles === 'pase' && S.teams.some(t => !t.ready) ? `<button class="btn ghost" data-read>${icon('sparkles')}Läs av hela bordet</button>` : '') + mine.map(t => t.ready ? B({ t: 'ready', team: t.id, on: false }, many ? `Ändra ${esc(t.name)}` : 'Ändra', 'ghost') : t.slots.every(Boolean) ? B({ t: 'ready', team: t.id, on: true }, many ? `${esc(t.name)} klar` : 'Klart') : '').join('');
    } else if (g.phase === 'swap') {
      const left = S.mine.map(team).filter(t => !t.swapped);
      if (ui.swap) { txt = ui.swap.tiles.length ? 'Välj kategorin att ta från någon annan.' : 'Välj en egen kategori att lämna ifrån er.'.replace('er.', one ? 'dig.' : 'er.'); btn = '<button class="btn ghost" data-ui="noswap">Avbryt bytet</button>'; }
      else if (left.length) { txt = `Alla har lagt upp. Vill ${one ? 'du' : 'ni'} byta en kategori med någon annan?`; btn = left.map(t => `<button class="btn" data-swap="${t.id}">${many ? `${esc(t.name)} byter` : 'Byt en kategori'}</button>` + B({ t: 'keep', team: t.id }, many ? `${esc(t.name)} behåller` : 'Behåll', 'ghost')).join(''); }
      else txt = `${S.teams.filter(t => !t.swapped).map(nm).join(' och ')} funderar på att byta.`;
    } else if (g.phase === 'card') {
      if (ui.swap) { txt = ui.swap.tiles.length ? 'Välj brickan hos det andra laget.' : 'Välj den första brickan som ska byta plats.'; btn = '<button class="btn ghost" data-ui="noswap">Avbryt bytet</button>'; }
      else {
        txt = `${is(t.id) && one ? 'Du svarar' : `${nm(t)} svarar`}, ${R && is(R.id) && one ? 'du läser frågan' : `${R ? nm(R) : 'någon annan'} läser`}. BW nu ger ${s.early} poäng, efter frågan ${s.late}.`; btn = reads ? B({ t: 'read' }, 'Läs frågan') : '';
        for (const id of S.mine) { const x = team(id), n = many ? `${esc(x.name)}: ` : ''; if (id !== T.team && (x.challenges || T.challenges.some(c => c.team === id))) btn += B({ t: 'challenge', team: id }, T.challenges.some(c => c.team === id) ? `${n}Ångra BW` : `${blast()}${n}BW +${s.early}`, T.challenges.some(c => c.team === id) ? 'ghost' : 'dare'); if (id === T.team && (x.write || T.write)) btn += B({ t: 'write' }, T.write ? `${n}Ångra skriv` : `${n}Alla skriver (±${s.bonus})`, 'ghost'); }
      }
    } else if (g.phase === 'question') {
      txt = `${!R || (is(R.id) && one) ? 'Läs frågan högt ur lådan.' : `${nm(R)} läser frågan högt.`} ${is(t.id) && one ? 'Du svarar.' : `${nm(t)} ${T.write ? 'skriver var sitt svar.' : 'svarar.'}`}`; if (is(T.team)) btn = B({ t: 'answered' }, T.write ? 'Alla har skrivit' : one ? 'Jag har svarat' : 'Vi har svarat');
      for (const id of S.mine) if (id !== T.team) { const x = team(id), on = T.challenges.find(c => c.team === id), n = many ? `${esc(x.name)}: ` : ''; if (x.challenges || on) btn += B({ t: 'challenge', team: id }, on ? `${n}Ångra BW` : `${blast()}${n}BW +${s.late}`, on ? 'ghost' : 'dare'); }
    } else if (g.phase === 'counter') { txt = `${T.challenges.map(c => nm(team(c.team))).join(', sedan ')} säger sitt svar innan ${R ? nm(R) : 'någon'} vänder kortet.`; btn = reads ? B({ t: 'flip' }, 'Vänd kortet') : ''; }
    else if (g.phase === 'judge') {
      const c = T.verdict === null ? null : T.challenges.find(c => c.verdict === null), id = c ? c.team : T.team, own = R && R.id === id, may = alone() || (own ? S.mine.some(m => m !== id) : reads);
      txt = c ? `Hade BW-spelaren ${nm(team(id))} rätt?` : T.write ? `Hur många i ${nm(t)} skrev rätt? Håll upp lapparna.` : `${!R || (is(R.id) && one) ? 'Läs svaret högt.' : `${nm(R)} läser svaret.`} Hade ${nm(t)} rätt?`;
      if (!may) txt += own ? ' De andra dömer.' : ` ${nm(R)} dömer.`; else btn = !c && T.write ? B({ t: 'judge', w: 'alla' }, 'Alla') + B({ t: 'judge', w: 'nagon' }, 'Någon', 'ghost') + B({ t: 'judge', w: 'ingen' }, 'Ingen', 'ghost') : B({ t: 'judge', ok: true }, `${icon('check')}Rätt`) + B({ t: 'judge', ok: false }, `${icon('x')}Fel`, 'ghost');
    } else if (g.phase === 'move') { const mv = T.moves.filter(m => canMove(m.team)); txt = `Flytta: ${T.moves.map(m => `${nm(team(m.team))} ${steps(m.steps)} ${m.steps < 0 ? 'bakåt' : 'framåt'}${m.stretch ? ' (upploppet)' : ''}`).join(', ')}.`; btn = mv.map(m => B({ t: 'move', team: m.team }, `Flytta ${mv.length > 1 || !is(m.team) ? esc(team(m.team).name) + ' ' : ''}${steps(m.steps)}`)).join(''); }
    else if (g.phase === 'over') { txt = `${nm(team(g.winner))} vann!`; btn = B({ t: 'start' }, 'Spela igen') + B({ t: 'end' }, 'Ändra lag eller regler', 'ghost'); }
  }
  put($('#prompt'), `${plate}<p>${txt}</p><div class="acts">${btn}${g && S.canUndo ? `<button class="undo" data-do='{"t":"undo"}'>${icon('undo-2')}Ångra</button>` : ''}</div>${s.timer && g?.phase === 'question' ? '<div class="timer"><i></i></div>' : ''}`);
}
/** Someone who is gone must not stop the evening: then the others get the reader's buttons. */
const present = t => Object.values(S.devices).some(d => d.online && d.role !== 'kamera' && t.place.split(' + ').includes(d.place) && d.names.some(n => t.name.split(/, | & /).includes(n)));
const word = n => ['', 'En', 'Två', 'Tre', 'Fyra'][n] || n;
/** Where the question box is: with one box, the reader has to sit beside it. */
const boxes = () => { const pl = [...new Set(S.teams.flatMap(t => t.place.split(' + ')))]; return pl.length < 2 ? '' : `<div><h3>Frågelådan finns</h3><div class="seg">${['', ...pl].map(p => `<button data-set="box" data-v="${esc(p)}" aria-checked="${(S.settings.box || '') === p}">${p ? `Bara i ${esc(p)}` : 'På båda platserna'}</button>`).join('')}</div></div>`; };
function lobby() {
  const s = S.settings, seg = (k, o) => `<div class="seg">${o.map(([v, t]) => `<button data-set="${k}" data-v="${v}" aria-checked="${String(s[k]) === String(v)}">${t}</button>`).join('')}</div>`, num = (k, t) => `<label class="num">${t}<input type="number" inputmode="numeric" data-num="${k}" value="${s[k]}" min="0" max="99"></label>`;
  put($('#content'), `${me().role ? '' : `<div class="qr"><img src="/api/qr/${esc(code)}" alt="QR-kod till rummet" width="132" height="132"><p><b>Ta fram telefonerna</b>Skanna koden och välj ditt namn. Då får du dina egna kategorier och knappar i handen.</p></div>`}<div class="headcount"><h2>${S.teams.reduce((n, t) => n + t.size, 0)} spelare</h2>${me().role ? '' : `<button class="btn ghost small" id="editcrew">Ändra antal hos oss</button>`}</div><div class="headcount"><p>Turordning. Den som är näst på tur läser frågan.</p>${B({ t: 'order', lots: true }, 'Lotta', 'ghost small')}</div><div class="teams">${S.teams.map((t, i) => `<div class="seat"><em>${i + 1}</em><button class="pickteam" data-color="${t.id}" style="--team:${col(t)}"><i></i><b>${esc(t.name)}</b><span>${COLOR_NAME[t.color]}. Tryck för ny färg.</span>${S.wins[t.name] ? `<span>Vunna: ${S.wins[t.name]}</span>` : ''}</button>${i ? `<button class="up" data-do='${JSON.stringify({ t: 'order', team: t.id })}' aria-label="Flytta upp ${esc(t.name)}">${icon('arrow-up')}</button>` : ''}</div>`).join('')}</div>
    <div class="opts"><div><h3>Spelare</h3>${seg('form', [['person', 'Var och en för sig'], ['plats', 'Lag per plats'], ['blandat', 'Blandade lag']])}</div><div><h3>Kategoribrickor</h3>${seg('tiles', [['pase', 'Vi drar ur påsen'], ['app', 'Appen drar']])}</div>${S.teams.length * 4 > S.cats.length ? `<div><h3>Brickor var</h3>${seg('per', [[0, `${word(Math.max(1, Math.floor(S.cats.length / S.teams.length)))}, så att de räcker`], [4, 'Fyra ändå']])}</div>` : ''}${boxes()}</div>
    ${B({ t: 'start' }, 'Börja spela', 'big')}
    <details ${ui.more ? 'open' : ''}><summary>Regler, poäng och kategorier</summary><div class="nums">${num('goal', 'Steg till mål')}${num('challenges', 'BW per spelare')}${num('early', 'BW före frågan, rätt')}${num('late', 'BW efter frågan, rätt')}${num('loss', 'BW, fel (minus)')}${num('bonus', 'Skriv: alla rätt (plus), annars minus')}${num('stretch', 'Rutor på upploppet')}</div><h3>BW och byten</h3>${seg('refill', [[1, 'Nya varje runda'], [0, 'Räcker hela partiet']])}<h3>Kategorier (${S.cats.length})</h3><textarea id="cats" rows="4">${esc(s.cats)}</textarea></details>`);
  if ($('#editcrew')) $('#editcrew').onclick = editCrew;
  $('#content details').ontoggle = e => { ui.more = e.target.open; }; const b = $('#content .big'); b.disabled = S.teams.length < 2;
}
function teams() {
  const g = G(), T = g.turn, s = S.settings, list = [...S.teams].sort((a, b) => is(b.id) - is(a.id)), now = ['card', 'question', 'counter', 'judge'].includes(g.phase);
  const tile = (t, b, i) => { const sel = ui.sel === b.id, pick = ui.swap && i >= 0 && (ui.swap.tiles.length ? t.id !== ui.swap.team : t.id === ui.swap.team); return `<button class="tile ${sel ? 'sel' : ''} ${pick ? 'pick' : ''} ${ui.swap?.tiles.some(x => x.id === b.id) ? 'sel' : ''}" data-tile="${b.id}" ${pick || (g.phase === 'place' && is(t.id) && !t.ready) || ui.swap?.tiles.some(x => x.id === b.id) ? '' : 'disabled'}>${catIcon(b.cat)}<span>${esc(b.cat)}</span></button>`; };
  put($('#content'), `<div class="teams">${list.map(t => {
    const have = [...t.hand, ...t.slots.filter(Boolean)], own = is(t.id), drawing = g.phase === 'place' && s.tiles === 'pase' && !t.ready && have.length < g.per;
    return `<article class="team ${own ? 'own' : ''} ${now && T.team === t.id ? 'turn' : ''}" data-team="${t.id}" style="--team:${col(t)}"><header><i></i><b>${esc(t.name)}</b><span class="pos">${t.pos} av ${g.goal}</span></header><div class="track" style="--last:${s.stretch / g.goal * 100}%"><i style="width:${t.pos / g.goal * 100}%"></i></div>
      <ol>${t.slots.map((_, i) => i).reverse().map(i => { const b = t.slots[i]; return `<li class="${now && T.team === t.id && T.slot === i ? 'now' : ''} ${t.done[i] || ''}" data-slot="${i}"><em>${i + 1}</em>${b ? tile(t, b, i) : own && ui.sel && !t.ready ? '<button class="here">Lägg här</button>' : '<span class="none">Tom</span>'}${t.done[i] ? icon(t.done[i] === 'ratt' ? 'check' : 'x') : ''}</li>`; }).join('')}</ol>
      ${t.hand.length ? `<div class="hand">${t.hand.map(b => tile(t, b, -1)).join('')}</div>` : ''}${drawing && own && S.vision ? `<button class="btn small" data-photo="${t.id}">${icon('camera')}Fota ${t.size === 1 ? 'min' : 'vår'} bricka</button>` : ''}${drawing && canMove(t.id) || drawing && !S.teams.some(x => is(x.id) && x.hand.length + x.slots.filter(Boolean).length < g.per) ? `<button class="btn ghost small" data-bag="${t.id}">Välj för hand (${have.length} av ${g.per})</button>` : ''}
      <footer>${g.phase === 'place' ? (t.ready ? 'Klar' : 'Lägger brickor') : g.phase === 'swap' ? (t.swapped ? 'Klar' : 'Får byta en bricka') : `BW ${t.challenges}${t.size > 1 ? `, skriv ${t.write}` : ''}`}</footer></article>`; }).join('')}</div>`);
}
function bag(id) {
  const t = team(id); if (!t || G()?.phase !== 'place') return $('#dlg').close(); const have = [...t.hand, ...t.slots.filter(Boolean)].map(b => b.cat), other = S.teams.filter(x => x !== t).flatMap(x => [...x.hand, ...x.slots.filter(Boolean)].map(b => b.cat));
  if (have.length >= G().per) { $('#dlg').close(); return; }
  open(`<h2>Brickor till ${esc(t.name)}</h2><p>Tryck på dem som drogs ur påsen. ${have.length} av ${G().per} valda.</p><div class="bag">${S.cats.map(c => `<button data-cat="${esc(c)}" aria-pressed="${have.includes(c)}" class="${other.includes(c) ? 'gone' : ''}">${catIcon(c)}${esc(c)}</button>`).join('')}</div>`, id);
  $$('[data-cat]').forEach(b => b.onclick = () => act({ t: 'draw', team: id, cat: b.dataset.cat }));
}

/* ================= Reading the tiles with a camera ================= */
const anyCam = () => Object.values(S.devices).find(d => d.role === 'kamera' && d.online);
const jpegFrom = (src, w, h) => new Promise(res => { const k = Math.min(1, 2400 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); c.toBlob(res, 'image/jpeg', .92); });
const upload = (blob, to) => fetch('/api/bild', { method: 'POST', headers: { 'content-type': 'image/jpeg', 'x-rum': code, 'x-enhet': ident.id, 'x-nyckel': ident.secret, ...(to ? { 'x-till': to } : {}) }, body: blob });
/** Runs on the board camera: a full photo where the browser allows it, otherwise the current video frame. */
async function snap(to) {
  try {
    const track = stream.getVideoTracks()[0]; let blob = null;
    if (window.ImageCapture) try { const p = await Promise.race([new ImageCapture(track).takePhoto(), new Promise((_, no) => setTimeout(no, 5000))]), b = await createImageBitmap(p); blob = await jpegFrom(b, b.width, b.height); } catch {}
    if (!blob) { const v = $('#camself video'); blob = await jpegFrom(v, v.videoWidth, v.videoHeight); }
    await upload(blob, to);
  } catch (e) { console.warn('snap', e?.message); }
}
function working() { open('<h2>Läser kategorierna…</h2><p>Det tar några sekunder.</p><div class="busy"></div>'); clearTimeout(ui.slow); ui.slow = setTimeout(() => reading({ error: 'Inget svar. Försök igen eller välj för hand.' }), 95000); }
async function sendFile(f) { working(); try { const b = await createImageBitmap(f, { imageOrientation: 'from-image' }); await upload(await jpegFrom(b, b.width, b.height)); } catch { reading({ error: 'Bilden gick inte att öppna.' }); } }
$('#photo').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f && ui.photo) sendFile(f); };
function readTiles() {
  const cam = anyCam(); let shot = false;
  open(`<h2>Läs av brickorna</h2><p>${cam ? `Brädeskameran i ${esc(cam.place)} tar en bild. Se till att alla lagens brickor syns.` : 'Ta en bild rakt ovanifrån där alla lagens brickor syns.'} Undvik blänk från lampan.</p><div class="row wrap">${cam ? `<button class="btn" id="rcam">${icon('video')}Ta bild med brädeskameran</button>` : ''}<label class="btn ${cam ? 'ghost' : ''}" id="rfile">Ta bild med den här enheten<input type="file" accept="image/*" capture="environment" hidden></label></div><p class="hint">Bilden skickas till Claude för att läsas och sparas inte. Ni godkänner svaret innan det gäller.</p>`);
  const busy = () => { shot = true; ui.photo = null; working(); };
  if (cam) $('#rcam').onclick = () => { busy(); tx({ t: 'snap', cam: cam.id }); };
  $('#rfile input').onchange = async e => { const f = e.target.files[0]; if (!f || shot) return; shot = true; ui.photo = null; sendFile(f); };
}
function reading(m) {
  clearTimeout(ui.slow); if (G()?.phase !== 'place') return; const mine = ui.photo; ui.photo = null; m.boards?.forEach(b => { b.cats = b.cats.slice(0, G().per); });
  if (mine && !m.error && m.boards?.length) {                    // one player's own photo: the fullest board in the picture is theirs
    const b = [...m.boards].sort((x, y) => y.cats.filter(Boolean).length - x.cats.filter(Boolean).length)[0], n = b.cats.filter(Boolean).length;
    if (n === G().per) { $('#dlg').close(); act({ t: 'lay', team: mine, cats: b.cats }); return toast('Utlagt. Stämmer det? Tryck på Klart.'); }
    if (n) { ui.read = [{ ...b, team: mine }]; return review(); } m = { error: 'Jag kunde inte läsa några kategorier. Fota rakt ovanifrån, närmare och utan blänk.' };
  }
  if (m.error || !m.boards?.length) { open(`<h2>Det gick inte</h2><p>${esc(m.error || 'Jag hittade inga spelarbrickor i bilden. Fota rakt ovanifrån, närmare och utan blänk.')}</p><button class="btn" ${mine ? `data-photo="${mine}"` : 'data-read'}>Försök igen</button>`); return; }
  const free = S.teams.filter(t => !t.ready), used = new Set();
  ui.read = m.boards.map(b => { const t = free.find(t => t.color === b.color && !used.has(t.id)); if (t) used.add(t.id); return { ...b, team: t?.id || null }; });
  for (const r of ui.read) if (!r.team) { const t = free.find(t => !used.has(t.id)); if (t) { used.add(t.id); r.team = t.id; r.guess = true; } } ui.read = ui.read.filter(r => r.team); review();
}
function review() {
  open(`<h2>Stämmer det här?</h2><p>Kontrollera mot brickorna på bordet. Ändra det som är fel.</p>${ui.read.map((r, k) => `<section class="read"><header><select data-rt="${k}" aria-label="Lag">${S.teams.filter(t => !t.ready).map(t => `<option value="${t.id}" ${t.id === r.team ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>${r.guess ? '<span>Lagfärgen syntes inte, kontrollera laget.</span>' : ''}</header>
    ${r.cats.map((_, i) => i).reverse().map(i => `<label class="${r.cats[i] ? '' : 'miss'}"><em>${i + 1}</em>${r.cats[i] ? catIcon(r.cats[i]) : icon('x')}<select data-rc="${k}.${i}"><option value="">${r.unclear?.[i] ? 'Gick inte att läsa' : 'Tom'}</option>${S.cats.map(c => `<option ${c === r.cats[i] ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`).join('')}
    <button class="btn" data-lay="${k}" ${new Set(r.cats.filter(Boolean)).size < r.cats.filter(Boolean).length ? 'disabled' : ''}>Det stämmer</button></section>`).join('')}`);
}

/** Everyone sees and feels a challenge. */
function boom(t, early) {
  const el = $('#boom'), room = $('#room'), s = S.settings; navigator.vibrate?.([90, 40, 160]); clearTimeout(boom.t);
  el.innerHTML = `<div class="flash"></div><div class="rays" style="--team:${col(t)}"></div><div class="wave"></div><div class="wave two"></div>${Array.from({ length: 22 }, (_, i) => `<i style="--a:${i * 16.4 + Math.random() * 9}deg;--d:${32 + Math.random() * 38}vmax;--c:${i % 3 ? '#ff6a45' : i % 2 ? '#fff1d6' : col(t)}"></i>`).join('')}<div class="hit">${blast(col(t))}<b>${esc(t.name)} lägger BW!</b><span>${steps(early ? s.early : s.late)} om det är rätt</span></div>`;
  el.classList.remove('on'); room.classList.remove('quake'); void el.offsetWidth; el.classList.add('on'); room.classList.add('quake');
  boom.t = setTimeout(() => { el.classList.remove('on'); room.classList.remove('quake'); el.innerHTML = ''; }, 2100);
}

/* ================= Events and input ================= */
const sound = k => { if (S && S.audio[me()?.place] === ident.id) play(k); };
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 4200); }
function events(list, by) {
  if ($('#dlg').open && $('#dlg').bag) bag($('#dlg').bag);
  // Only the device that owns the sound at each place plays cues: a phone beside the laptop would be heard twice at the other end.
  const loud = S?.audio[me()?.place] === ident.id;
  if (list.some(e => e.k === 'order')) toast(`Turordning: ${S.teams.map(t => t.name).join(', ')}.`);
  for (const e of list) { if (loud) sound(e.k); else if (e.k === 'challenge') navigator.vibrate?.([60, 40, 160]); const t = e.team && team(e.team); if (e.k === 'challenge') boom(t, e.early); if (e.k === 'swap') toast(`${t.name} byter ${e.cats[0]} mot ${e.cats[1]}. `); if (e.k === 'write' && by !== ident.id) toast(`${t.name} skriver sina svar.`); if (e.k === 'undo' && by !== ident.id) toast(`${who(by)} ångrade senaste draget.`); if (e.k === 'sit' && S?.devices[by] && !S.devices[by].role) toast(`${who(by)} är här.`); }
}
document.addEventListener('click', e => {
  const q = s => e.target.closest(s); let x;
  if ((x = q('[data-do]'))) { unlock(); return act(JSON.parse(x.dataset.do)); }
  if ((x = q('[data-set]'))) return act({ t: 'settings', set: { [x.dataset.set]: ['timer', 'refill'].includes(x.dataset.set) ? +x.dataset.v : x.dataset.v } });
  if ((x = q('[data-color]'))) { const t = team(x.dataset.color), k = Object.keys(TEAM); return act({ t: 'color', team: t.id, color: k[(k.indexOf(t.color) + 1) % k.length] }); }
  if ((x = q('[data-photo]'))) { ui.photo = x.dataset.photo; return $('#photo').click(); }
  if (q('[data-read]')) return readTiles(); if ((x = q('[data-lay]'))) { const k = +x.dataset.lay, c = ui.read[k]; act({ t: 'lay', team: c.team, cats: c.cats }); ui.read.splice(k, 1); return ui.read.length ? review() : $('#dlg').close(); }
  if ((x = q('[data-bag]'))) return bag(x.dataset.bag); if (q('[data-ui]')) { ui.swap = null; return render(); } if ((x = q('[data-swap]'))) { ui.swap = { team: x.dataset.swap, tiles: [] }; return render(); }
  const g = G(), card = q('.team'); if (!g || !card) return; const tile = q('.tile'), li = q('li'), id = card.dataset.team;
  if (ui.swap) { if (!tile) return; if (ui.swap.tiles.some(t => t.id === tile.dataset.tile)) ui.swap.tiles = []; else ui.swap.tiles.push({ id: tile.dataset.tile, team: id }); if (ui.swap.tiles.length === 2) { act({ t: 'swap', team: ui.swap.team, tiles: ui.swap.tiles.map(t => t.id) }); ui.swap = null; } return render(); }
  if (g.phase !== 'place' || !is(id) || team(id).ready) return;
  if (ui.sel && li && ui.selTeam === id && tile?.dataset.tile !== ui.sel) { act({ t: 'place', team: id, tile: ui.sel, slot: +li.dataset.slot }); ui.sel = null; return render(); }
  if (tile) { ui.sel = ui.sel === tile.dataset.tile ? null : tile.dataset.tile; ui.selTeam = id; render(); }
});
document.addEventListener('change', e => { if (e.target.dataset.rt) { ui.read[+e.target.dataset.rt].team = e.target.value; return review(); } if (e.target.dataset.rc) { const [k, i] = e.target.dataset.rc.split('.'); ui.read[k].cats[i] = e.target.value || null; return review(); } if (e.target.dataset.num) act({ t: 'settings', set: { [e.target.dataset.num]: +e.target.value } }); if (e.target.id === 'cats') act({ t: 'settings', set: { cats: e.target.value } }); });
setInterval(() => { const g = G(), el = $('.timer i'); if (!el || g?.phase !== 'question') return; const left = 1 - (Date.now() + skew - g.turn.started) / (S.settings.timer * 1000); el.style.transform = `scaleX(${Math.max(0, left)})`; if (left <= 0 && ui.gong !== g.turn.started) { ui.gong = g.turn.started; sound('gong'); toast('Tiden är ute.'); } }, 200);

/* ================= Dialogs ================= */
function open(html, bagId = null) { const d = $('#dlg'); d.bag = bagId; d.innerHTML = `<button class="shut" aria-label="Stäng">${icon('x')}</button>${html}`; $('.shut', d).onclick = () => d.close(); if (!d.open) d.showModal(); return d; }
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') e.target.close(); });
function help() {
  open(`<h2>Så fungerar det</h2><p>Ni spelar med ert eget brädspel. Appen ger er bild och ljud, ett bräde som alla ser och ordning på turer och poäng.</p><ol><li><b>Öppna rummet</b> och bjud in den andra platsen med länken.</li><li><b>Dra fyra kategorier var</b> och lägg dem på plats 1–4. Fota brickan, eller välj kategorierna för hand. När alla lagt upp får var och en byta en kategori med någon annan.</li><li><b>Läs frågorna</b> ur lådan. Har bara en plats lådan läser den alla frågor, även sina egna, och vänder inte kortet förrän alla har svarat.</li><li><b>Flytta din pjäs</b> genom att trycka på den. Tryck på brädet för att se det i helskärm.</li></ol><p>Vill ni visa det riktiga brädet? Öppna länken på en extra mobil, skriv samma plats och välj Använd som brädeskamera.</p><p>Ni kan också strunta i partiet och bara använda bilden. Poängen går att ändra innan ni börjar, och Ångra finns alltid.</p>`);
}
async function menu() {
  const g = G(), m = me(), au = S.audio[m.place], here = Object.values(S.devices).filter(d => d.place === m.place && !d.role); let devs = []; try { devs = await navigator.mediaDevices.enumerateDevices(); } catch {}
  const pick = (k, t) => { const d = devs.filter(d => d.kind === k && d.deviceId), cur = stream?.getTracks().find(x => x.kind === k.slice(0, 5))?.getSettings().deviceId; return d.length > 1 ? `<label>${t}<select data-dev="${k}">${d.map(x => `<option value="${esc(x.deviceId)}" ${x.deviceId === cur ? 'selected' : ''}>${esc(x.label || t)}</option>`).join('')}</select></label>` : ''; };
  const d = open(`<h2>Rum ${esc(code)}</h2><div class="row wrap"><button class="btn ghost" id="mh">Så fungerar det</button><button class="btn ghost" id="ms">Bjud in</button></div>
    ${here.length > 1 && au !== ident.id ? `<h3>Ljud</h3><p>Ljudet går genom skärmen hos ${esc(who(au))}.</p>${B({ t: 'audio' }, 'Ta ljudet hit')}` : ''}${G() ? boxes() : ''}<h3>Betänketid</h3><div class="seg">${[[0, 'Ingen'], [30, '30 s'], [60, '60 s'], [90, '90 s']].map(([v, t]) => `<button data-set="timer" data-v="${v}" aria-checked="${S.settings.timer === v}">${t}</button>`).join('')}</div><h3>Ljudeffekter</h3><div class="seg"><button id="s1" aria-checked="${ui.sound}">På</button><button id="s0" aria-checked="${!ui.sound}">Av</button></div>
    ${pick('videoinput', 'Kamera')}${pick('audioinput', 'Mikrofon')}
    ${g && g.phase !== 'over' ? `<h3>Rätta poängen</h3>${S.teams.map(t => `<div class="fix"><span>${nm(t)}</span><button data-do='{"t":"nudge","team":"${t.id}","d":-1}' aria-label="Ett steg bakåt">−</button><b>${t.pos}</b><button data-do='{"t":"nudge","team":"${t.id}","d":1}' aria-label="Ett steg framåt">+</button>${is(t.id) ? '' : `<button class="link" data-do='{"t":"takeover","team":"${t.id}"}'>Styr åt dem</button>`}</div>`).join('')}` : ''}
    <div class="row wrap end">${g ? '<button class="btn ghost" id="endg">Avsluta partiet</button>' : ''}<button class="btn no" id="lv">Lämna rummet</button></div>`);
  $('#mh').onclick = help; $('#ms').onclick = () => { d.close(); share(); }; $('#s1').onclick = $('#s0').onclick = e => { ui.sound = e.target.id === 's1'; setSound(ui.sound); store.set('sound', ui.sound); menu(); };
  $$('[data-set],.fix button,[data-do]', d).forEach(b => b.addEventListener('click', () => setTimeout(() => d.open && menu(), 180)));
  $$('select', d).forEach(x => x.onchange = async () => { const v = $('[data-dev=videoinput]', d)?.value, a = $('[data-dev=audioinput]', d)?.value; stream?.getTracks().forEach(t => t.stop()); const n = await getMedia(v, a); if (n) { stream = n; guard(); await mesh.swap(n); render(); } });
  if ($('#endg')) $('#endg').onclick = e => { if (e.target.sure) { act({ t: 'end' }); d.close(); } else { e.target.sure = 1; e.target.textContent = 'Tryck igen för att avsluta'; } }; $('#lv').onclick = () => { d.close(); goOut(); };
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
window.__lb = { get S() { return S; }, get mesh() { return mesh; } };
hall();
