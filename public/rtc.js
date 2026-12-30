/**
 * Peer-to-peer video between places. Devices at the same place never connect to each other,
 * which is what prevents echo and halves the number of streams.
 */
export class Mesh {
  constructor({ me, send, onChange }) {
    Object.assign(this, { me, send, onChange, peers: new Map(), stream: null, ice: [], sid: Math.random().toString(36).slice(2) });
    this.relayOnly = new URLSearchParams(location.search).has('rela');
  }
  sync(ids) {
    for (const [id, p] of this.peers) if (!ids.includes(id)) this.drop(id, p);
    for (const id of ids) if (!this.peers.has(id)) this.open(id);
    const cap = this.board ? 2_500_000 : ids.length < 2 ? 2_000_000 : ids.length < 3 ? 1_100_000 : 600_000;
    if (cap !== this.cap) { this.cap = cap; for (const p of this.peers.values()) this.limit(p); }
  }
  drop(id, p = this.peers.get(id)) { if (!p) return; clearTimeout(p.timer); p.pc.onconnectionstatechange = null; p.pc.close(); this.peers.delete(id); this.onChange(id); }
  limit(p) {
    for (const s of p.pc.getSenders()) if (s.track?.kind === 'video') {
      const q = s.getParameters(); if (!q.encodings?.length) continue;
      q.encodings[0].maxBitrate = this.cap; s.setParameters(q).catch(() => {});
    }
  }
  /**
   * One side always calls and the other always answers, so offers never collide.
   * The caller is the device with the higher id. The answering side can only ask for a new call.
   */
  open(id) {
    const pc = new RTCPeerConnection({ iceServers: this.ice, iceTransportPolicy: this.relayOnly ? 'relay' : 'all' });
    const p = { pc, stream: new MediaStream(), caller: this.me > id, sid: null, state: 'new', timer: 0, chain: Promise.resolve() };
    this.peers.set(id, p);
    for (const kind of ['audio', 'video']) {
      const t = this.stream?.getTracks().find(t => t.kind === kind);
      if (t && !this.deaf?.(id)) pc.addTrack(t, this.stream); else if (p.caller) pc.addTransceiver(kind, { direction: 'recvonly' });
    }
    pc.ontrack = e => { if (!p.stream.getTracks().includes(e.track)) p.stream = new MediaStream([...p.stream.getTracks(), e.track]); this.onChange(id);   // a new object: iOS ignores sound added to a stream that is already playing
    };
    pc.onicecandidate = e => { if (e.candidate) this.send(id, { sid: this.sid, c: e.candidate }); };
    pc.onconnectionstatechange = () => { p.state = pc.connectionState; if (p.state === 'connected') this.limit(p); this.watch(id, p); this.onChange(id); };
    if (p.caller) this.call(id, p); else this.send(id, { sid: this.sid, hi: 1 });
    this.watch(id, p);
    return p;
  }
  call(id, p, restart = false) {
    p.chain = p.chain.then(async () => {
      if (p.pc.signalingState === 'closed') return;
      await p.pc.setLocalDescription(await p.pc.createOffer({ iceRestart: restart }));
      this.send(id, { sid: this.sid, d: p.pc.localDescription });
    }).catch(e => console.warn('rtc', e.message));
  }
  again(id, p) { if (p.caller) this.call(id, p, true); else this.send(id, { sid: this.sid, again: 1 }); }
  /** Retries until the picture is back, whatever the reason was. */
  watch(id, p) {
    clearTimeout(p.timer);
    if (p.state === 'connected') return;
    p.timer = setTimeout(() => { if (this.peers.get(id) !== p) return; this.again(id, p); this.watch(id, p); }, p.state === 'failed' ? 500 : p.state === 'disconnected' ? 3500 : 9000);
  }
  signal(id, m) {
    let p = this.peers.get(id);
    if (p?.sid && p.sid !== m.sid) { if (!m.hi && m.d?.type !== 'offer') return; this.drop(id, p); p = null; }   // the other side reloaded
    p ||= this.open(id); p.sid = m.sid;
    if (m.again && p.caller) return this.call(id, p, true);
    const { pc } = p;
    p.chain = p.chain.then(async () => {
      if (m.d) {
        await pc.setRemoteDescription(m.d);
        if (m.d.type === 'offer') { await pc.setLocalDescription(); this.send(id, { sid: this.sid, d: pc.localDescription }); }
      } else if (m.c) await pc.addIceCandidate(m.c);
    }).catch(e => console.warn('rtc', e.message));
  }
  /** Replaces camera or microphone without renegotiating. */
  async swap(stream) {
    this.stream = stream;
    for (const [id, p] of this.peers) {
      if (this.deaf?.(id)) continue;
      let ask = false;
      for (const t of stream.getTracks()) {
        const tr = p.pc.getTransceivers().find(x => x.receiver.track.kind === t.kind); if (!tr) continue;
        await tr.sender.replaceTrack(t); if (!tr.direction.includes('send')) { tr.direction = 'sendrecv'; ask = true; }
      }
      if (ask) this.again(id, p);
    }
  }
  level(id) {
    const r = this.peers.get(id)?.pc.getReceivers().find(r => r.track.kind === 'audio');
    try { return r?.getSynchronizationSources()[0]?.audioLevel || 0; } catch { return 0; }
  }
}
