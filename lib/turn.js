/**
 * Minimal TURN server (RFC 5766 subset) over TCP with an in-memory relay.
 * Both peers allocate on this server, so packets never leave the process: no UDP ports are needed,
 * which makes it work behind a plain TCP proxy such as Railway's.
 * Only allocations within the same room can reach each other.
 */
import net from 'node:net';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const COOKIE = 0x2112a442, REALM = 'langbordet', RELAY_IP = [198, 18, 0, 1];
const M = { ALLOCATE: 3, REFRESH: 4, SEND: 6, DATA: 7, PERM: 8, BIND: 9, BINDING: 1 };
const A = { USER: 6, MI: 8, ERR: 9, CHAN: 0xc, LIFE: 0xd, PEER: 0x12, DATA: 0x13, REALM: 0x14, NONCE: 0x15, RELAY: 0x16, TRANSPORT: 0x19, MAPPED: 0x20 };
const MAX_BUFFER = 1 << 20;

export function credentials(secret, room, dev, ttl = 12 * 3600) {
  const username = `${Math.floor(Date.now() / 1000) + ttl}:${room}:${dev}`;
  return { username, credential: createHmac('sha1', secret).update(username).digest('base64') };
}

const attr = (type, val) => {
  const pad = (4 - val.length % 4) % 4, b = Buffer.alloc(4 + val.length + pad);
  b.writeUInt16BE(type, 0); b.writeUInt16BE(val.length, 2); val.copy(b, 4); return b;
};
const xorAddr = (ip, port) => {
  const b = Buffer.alloc(8); b[1] = 1; b.writeUInt16BE(port ^ (COOKIE >>> 16), 2);
  b.writeUInt32BE((((ip[0] << 24) | (ip[1] << 16) | (ip[2] << 8) | ip[3]) ^ COOKIE) >>> 0, 4); return b;
};
const readAddr = v => {
  if (!v || v.length < 8 || v[1] !== 1) return null;
  const n = (v.readUInt32BE(4) ^ COOKIE) >>> 0;
  return { ip: [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255], port: v.readUInt16BE(2) ^ (COOKIE >>> 16) };
};
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };

export function message(method, cls, tid, attrs = [], key = null) {
  const type = (method & 0xf) | ((method & 0x70) << 1) | ((method & 0xf80) << 2) | ((cls & 1) << 4) | ((cls & 2) << 7);
  let body = Buffer.concat(attrs);
  const head = Buffer.alloc(20);
  head.writeUInt16BE(type, 0); head.writeUInt32BE(COOKIE, 4); tid.copy(head, 8);
  if (key) {
    head.writeUInt16BE(body.length + 24, 2);
    body = Buffer.concat([body, attr(A.MI, createHmac('sha1', key).update(head).update(body).digest())]);
  }
  head.writeUInt16BE(body.length, 2);
  return Buffer.concat([head, body]);
}

function parse(buf) {
  const type = buf.readUInt16BE(0), attrs = {}; let o = 20, mi = -1;
  while (o + 4 <= buf.length) {
    const t = buf.readUInt16BE(o), l = buf.readUInt16BE(o + 2);
    if (o + 4 + l > buf.length) break;
    if (t === A.MI) mi = o;
    attrs[t] ??= buf.subarray(o + 4, o + 4 + l);
    o += 4 + l + (4 - l % 4) % 4;
  }
  return { method: (type & 0xf) | ((type >> 1) & 0x70) | ((type >> 2) & 0xf80), cls: ((type >> 4) & 1) | ((type >> 7) & 2), tid: buf.subarray(8, 20), attrs, mi };
}

export function startTurn({ port, secret, log = () => {} }) {
  const allocs = new Map(); let nextPort = 20000;
  const stats = { allocations: 0, relayedBytes: 0 };

  const server = net.createServer(sock => {
    sock.setNoDelay(true); sock.on('error', () => {});
    const nonce = randomBytes(12).toString('hex');
    let buf = Buffer.alloc(0), al = null;
    const idle = setTimeout(() => { if (!al) sock.destroy(); }, 20000);
    const send = b => { if (sock.writableLength < MAX_BUFFER) sock.write(b); };
    const drop = () => { if (al) { allocs.delete(al.port); clearTimeout(al.timer); al = null; } };
    sock.on('close', () => { clearTimeout(idle); drop(); });

    const deliver = (peer, data) => {
      const to = allocs.get(peer.port);
      if (!al || !to || to.room !== al.room || peer.ip.join() !== RELAY_IP.join()) return;
      if (!to.perms.has(RELAY_IP.join())) return;
      stats.relayedBytes += data.length;
      const ch = to.byPort.get(al.port);
      if (ch) {
        const b = Buffer.alloc(4 + data.length + (4 - data.length % 4) % 4);
        b.writeUInt16BE(ch, 0); b.writeUInt16BE(data.length, 2); data.copy(b, 4); to.send(b);
      } else to.send(message(M.DATA, 1, randomBytes(12), [attr(A.PEER, xorAddr(RELAY_IP, al.port)), attr(A.DATA, data)]));
    };

    const auth = (raw, m) => {
      const user = m.attrs[A.USER]?.toString(), fail = { fail: [attr(A.ERR, Buffer.concat([Buffer.from([0, 0, 4, 1]), Buffer.from('Unauthorized')])), attr(A.REALM, Buffer.from(REALM)), attr(A.NONCE, Buffer.from(nonce))] };
      if (!user || m.mi < 0 || m.attrs[A.NONCE]?.toString() !== nonce || m.attrs[A.MI].length !== 20) return fail;
      const [exp, room] = user.split(':');
      if (!(+exp > Date.now() / 1000)) return fail;
      const pass = createHmac('sha1', secret).update(user).digest('base64');
      const key = createHash('md5').update(`${user}:${REALM}:${pass}`).digest();
      const part = Buffer.from(raw.subarray(0, m.mi)); part.writeUInt16BE(m.mi - 20 + 24, 2);
      if (!timingSafeEqual(createHmac('sha1', key).update(part).digest(), m.attrs[A.MI])) return fail;
      return { room, key };
    };

    const onStun = raw => {
      const m = parse(raw);
      const mapped = () => { const v4 = (sock.remoteAddress || '').replace('::ffff:', '').split('.').map(Number); return attr(A.MAPPED, xorAddr(v4.length === 4 ? v4 : [0, 0, 0, 1], sock.remotePort || 1)); };
      if (m.cls === 1) { if (m.method === M.SEND && al) { const p = readAddr(m.attrs[A.PEER]); if (p && m.attrs[A.DATA]) deliver(p, m.attrs[A.DATA]); } return; }
      if (m.cls !== 0) return;
      if (m.method === M.BINDING) return send(message(M.BINDING, 2, m.tid, [mapped()]));
      const au = auth(raw, m);
      if (au.fail) return send(message(m.method, 3, m.tid, au.fail));
      const ok = (attrs = []) => send(message(m.method, 2, m.tid, attrs, au.key));
      const err = (code, txt) => send(message(m.method, 3, m.tid, [attr(A.ERR, Buffer.concat([Buffer.from([0, 0, Math.floor(code / 100), code % 100]), Buffer.from(txt)]))], au.key));
      const arm = life => { clearTimeout(al.timer); al.timer = setTimeout(() => { drop(); sock.destroy(); }, life * 1000 + 5000); };
      if (m.method === M.ALLOCATE) {
        if (al) return err(437, 'Allocation Mismatch');
        if (allocs.size > 400) return err(486, 'Allocation Quota Reached');
        do { nextPort = nextPort >= 60000 ? 20000 : nextPort + 1; } while (allocs.has(nextPort));
        al = { port: nextPort, room: au.room, perms: new Set(), chans: new Map(), byPort: new Map(), send };
        allocs.set(al.port, al); stats.allocations++; arm(600); log('turn allocate', au.room);
        return ok([attr(A.RELAY, xorAddr(RELAY_IP, al.port)), attr(A.LIFE, u32(600)), mapped()]);
      }
      if (!al) return err(437, 'Allocation Mismatch');
      if (m.method === M.REFRESH) {
        const life = m.attrs[A.LIFE] ? Math.min(600, m.attrs[A.LIFE].readUInt32BE(0)) : 600;
        ok([attr(A.LIFE, u32(life))]); if (life) arm(life); else drop(); return;
      }
      const p = readAddr(m.attrs[A.PEER]);
      if (!p) return err(400, 'Bad Request');
      if (m.method === M.PERM) { al.perms.add(p.ip.join()); return ok(); }
      if (m.method === M.BIND) {
        const ch = m.attrs[A.CHAN]?.readUInt16BE(0);
        if (!(ch >= 0x4000 && ch <= 0x7fff)) return err(400, 'Bad Request');
        al.perms.add(p.ip.join()); al.chans.set(ch, p);
        if (p.ip.join() === RELAY_IP.join()) al.byPort.set(p.port, ch);
        return ok();
      }
      err(400, 'Bad Request');
    };

    sock.on('data', d => {
      buf = buf.length ? Buffer.concat([buf, d]) : d;
      while (buf.length >= 4) {
        const chan = (buf[0] & 0xc0) === 0x40, len = buf.readUInt16BE(2);
        if (!chan && (buf[0] & 0xc0)) return sock.destroy();
        const total = chan ? 4 + len + (4 - len % 4) % 4 : 20 + len;
        if (buf.length < total) break;
        const raw = buf.subarray(0, total); buf = buf.subarray(total);
        try {
          if (chan) { const p = al?.chans.get(raw.readUInt16BE(0)); if (p) deliver(p, raw.subarray(4, 4 + len)); }
          else if (raw.readUInt32BE(4) !== COOKIE) return sock.destroy();
          else onStun(raw);
        } catch { sock.destroy(); return; }
      }
    });
  });
  server.listen(port, '0.0.0.0');
  return { server, stats, active: () => allocs.size };
}
