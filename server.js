import http from 'node:http';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { readFileSync, existsSync } from 'node:fs';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { people, cats, newRoom, seat, apply, view, fixAudio, RuleError } from './lib/engine.js';
import * as vision from './lib/vision.js';
import { startTurn, credentials } from './lib/turn.js';

const PORT = +process.env.PORT || 8080, TURN_PORT = +process.env.TURN_PORT || 3478;
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const DATA = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || './data-rum', FILE = path.join(DATA, 'rum.json');
const SECRET = process.env.TURN_SECRET || randomBytes(24).toString('hex');
const KEEP_DAYS = 60, LEAVE_MS = +process.env.LEAVE_MS || 45000;
const turn = startTurn({ port: TURN_PORT, secret: SECRET });
const turnHost = () => process.env.TURN_PUBLIC || (process.env.RAILWAY_TCP_PROXY_DOMAIN ? `${process.env.RAILWAY_TCP_PROXY_DOMAIN}:${process.env.RAILWAY_TCP_PROXY_PORT}` : `127.0.0.1:${TURN_PORT}`);

/* ---------- rooms ---------- */
const rooms = new Map();                                   // code -> { room, secrets, socks: Map(dev -> ws) }
if (existsSync(FILE)) try {
  for (const { room, secrets } of JSON.parse(readFileSync(FILE, 'utf8'))) {
    if (room.v !== 3) continue;                              // rooms from the archived games
    for (const d of Object.values(room.devices)) d.online = false;
    rooms.set(room.code, { room, secrets, socks: new Map() });
  }
} catch (e) { console.error('Kunde inte läsa sparade bord', e.message); }

let dirty = false, saving = false;
async function save() {
  if (!dirty || saving) return;
  saving = true; dirty = false;
  try {
    await mkdir(DATA, { recursive: true });
    await writeFile(FILE + '.tmp', JSON.stringify([...rooms.values()].map(({ room, secrets }) => ({ room, secrets }))));
    await rename(FILE + '.tmp', FILE);
  } catch (e) { dirty = true; console.error('Kunde inte spara', e.message); }
  saving = false;
}
setInterval(save, 1500).unref();
setInterval(() => {
  const old = Date.now() - KEEP_DAYS * 864e5;
  for (const [c, r] of rooms) if (!r.socks.size && (r.room.touched < old || (!Object.keys(r.room.devices).length && r.room.touched < Date.now() - 36e5))) { rooms.delete(c); dirty = true; }
}, 6e5).unref();

const pick = s => s[randomInt(s.length)];
function newCode() {
  let c;
  do { c = ''; for (let i = 0; i < 3; i++) c += pick('BDFGHKLMNPRSTV') + pick('AEIOUY'); c += pick('23456789') + pick('23456789'); } while (rooms.has(c));
  return c;
}
const hash = s => createHash('sha256').update(String(s)).digest('hex');

/* ---------- http ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const hits = new Map(); setInterval(() => hits.clear(), 60000).unref();
const limited = (req, max) => { const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0]; const n = (hits.get(ip) || 0) + 1; hits.set(ip, n); return n > max; };
const HEAD = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(self), microphone=(self), screen-wake-lock=(self), fullscreen=(self)',
  'Content-Security-Policy': "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
};
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const json = (o, s = 200) => { res.writeHead(s, { ...HEAD, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  if (url.pathname === '/halsa') return json({ ok: true, bord: rooms.size, turn: turn.active(), relayedMB: Math.round(turn.stats.relayedBytes / 1e6), avlasning: vision.enabled() });
  if (url.pathname.startsWith('/api/bord/')) {
    if (limited(req, 40)) return json({ error: 'Vänta en minut' }, 429);
    const r = rooms.get(url.pathname.slice(10).toUpperCase());
    return r ? json({ code: r.room.code, places: [...new Set(Object.values(r.room.devices).map(d => d.place))], people: people(r.room).map(p => ({ name: p.name, place: p.place })), playing: !!r.room.game }) : json({ error: 'Rummet finns inte' }, 404);
  }
  if (url.pathname.startsWith('/api/qr/')) {
    const c = url.pathname.slice(8).toUpperCase(), host = String(req.headers.host || ''); if (!rooms.has(c) || !/^[a-z0-9.:-]+$/i.test(host) || limited(req, 60)) return json({ error: 'Hittades inte' }, 404);
    const svg = await QRCode.toString(`${/^(localhost|127\.)/.test(host) ? 'http' : 'https'}://${host}/?bord=${c}`, { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0d1724', light: '#f4eee2' } });
    res.writeHead(200, { ...HEAD, 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' }); return res.end(svg);
  }
  if (url.pathname === '/api/bild' && req.method === 'POST') {   // a still picture of the table, never stored
    if (limited(req, 40)) return json({ error: 'Vänta en minut' }, 429);
    const r = rooms.get(String(req.headers['x-rum'] || '')), dev = String(req.headers['x-enhet'] || '');
    if (!r || !r.room.devices[dev] || r.secrets[dev] !== hash(req.headers['x-nyckel'] || '')) return json({ error: 'Ni är inte med i rummet' }, 403);
    const parts = []; let size = 0; try { for await (const c of req) { size += c.length; if (size > 6e6) return json({ error: 'Bilden är för stor' }, 413); parts.push(c); } } catch { return; }
    const jpeg = Buffer.concat(parts); if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return json({ error: 'Bilden måste vara jpeg' }, 415);
    const to = r.socks.get(String(req.headers['x-till'] || dev)) || r.socks.get(dev);
    try { const boards = await vision.readTiles(jpeg, cats(r.room), r.room.code); tx(to, { t: 'read', boards }); return json({ ok: true }); }
    catch (e) { tx(to, { t: 'read', error: e.message }); return json({ error: e.message }, 502); }
  }
  let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '') || 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) return json({ error: 'Nej' }, 403);
  try {
    const body = await readFile(file), ext = path.extname(file);
    res.writeHead(200, { ...HEAD, 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache' });
    res.end(body);
  } catch { json({ error: 'Hittades inte' }, 404); }
});

/* ---------- realtime ---------- */
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 96 * 1024 });
const tx = (ws, o) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };
const push = r => { dirty = true; for (const [id, ws] of r.socks) tx(ws, { t: 'state', s: { ...view(r.room, id), vision: vision.enabled() } }); };
const cast = (r, o, except) => { for (const [id, ws] of r.socks) if (id !== except) tx(ws, o); };

function removeDevice(r, id) {
  delete r.room.devices[id]; delete r.secrets[id]; fixAudio(r.room); r.room.rev++; push(r);
}

wss.on('connection', (ws, req) => {
  let r = null, id = null, budget = 120; ws.alive = true;
  const refill = setInterval(() => { budget = Math.min(160, budget + 40); }, 500);
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', raw => {
    if (--budget < 0) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    try {
      if (m.t === 'ping') return tx(ws, { t: 'pong' });
      if (m.t === 'hello') {
        if (r || limited(req, 60)) return tx(ws, { t: 'fatal', msg: 'Vänta en minut och försök igen' });
        const dev = String(m.id || ''), sec = String(m.secret || '');
        if (!/^[a-z0-9]{8,24}$/.test(dev) || sec.length < 16) return tx(ws, { t: 'fatal', msg: 'Ogiltig enhet' });
        let room;
        if (m.create) { const code = newCode(); room = { room: newRoom(code), secrets: {}, socks: new Map() }; rooms.set(code, room); }
        else room = rooms.get(String(m.code || '').toUpperCase());
        if (!room) return tx(ws, { t: 'fatal', msg: 'Det rummet finns inte. Kontrollera koden.' });
        if (room.secrets[dev] && room.secrets[dev] !== hash(sec)) return tx(ws, { t: 'fatal', msg: 'Platsen är upptagen' });
        seat(room.room, dev, m.names, m.place, m.role);
        r = room; id = dev; r.secrets[id] = hash(sec);
        const prev = r.socks.get(id); r.socks.set(id, ws); if (prev) { tx(prev, { t: 'fatal', msg: 'Rummet öppnades i ett annat fönster' }); prev.close(); }
        const cred = credentials(SECRET, r.room.code, id);
        tx(ws, { t: 'welcome', code: r.room.code, ice: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, { urls: `turn:${turnHost()}?transport=tcp`, ...cred }] });
        push(r); cast(r, { t: 'ev', by: id, ev: [{ k: 'sit' }] }, id); return;
      }
      if (!r) return;
      if (m.t === 'act') {
        const ev = apply(r.room, id, m.a || {}); push(r);
        if (ev.length) cast(r, { t: 'ev', by: id, ev });
      } else if (m.t === 'sig') tx(r.socks.get(String(m.to)), { t: 'sig', from: id, d: m.d });
      else if (m.t === 'snap') { const c = Object.values(r.room.devices).find(d => d.role && d.online && d.id === m.cam); if (c) tx(r.socks.get(c.id), { t: 'snap', to: id }); }
      else if (m.t === 'eph') { if (JSON.stringify(m.e || 0).length < 300) cast(r, { t: 'eph', from: id, e: m.e }, id); }
      else if (m.t === 'leave') { const R = r; r = null; R.socks.delete(id); if (R.room.game) { R.room.devices[id].online = false; fixAudio(R.room); push(R); } else removeDevice(R, id); ws.close(); }
    } catch (e) {
      if (e instanceof RuleError) tx(ws, { t: r ? 'err' : 'fatal', msg: e.message });
      else { console.error(e); tx(ws, { t: 'err', msg: 'Något gick snett. Försök igen.' }); }
    }
  });
  ws.on('close', () => {
    clearInterval(refill);
    if (!r || r.socks.get(id) !== ws) return;
    r.socks.delete(id); const R = r, dev = R.room.devices[id];
    if (dev) { dev.online = false; fixAudio(R.room); R.room.rev++; push(R); }
    setTimeout(() => { if (!R.room.game && R.room.devices[id] && !R.room.devices[id].online) removeDevice(R, id); }, LEAVE_MS).unref();
  });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000).unref();

server.listen(PORT, () => console.log(`Spelkväll på port ${PORT}, relä på ${TURN_PORT} (${turnHost()})`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, async () => { dirty = true; await save(); process.exit(0); });
