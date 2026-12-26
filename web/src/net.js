// Two phones, one wire. They talk directly to each other (WebRTC); PeerJS's
// free public broker only introduces them, by a name made from the code.
// Phones get locked, switched away from and walked out of range, so both ends
// keep trying until told to stop.
const name = (code) => `two-microseconds-${code}`;
const RETRY = 1500, PATIENCE = 60000, HANDSHAKE = 15000;

/** `on`: up, open, data(m), close, fail(why), taken, unsure. Returns {send, close}. */
export function connect({ code, host, on, options = {} }) {
  let peer = null, conn = null, dead = false, was = false, timer = 0, watch = 0, misses = 0, why = 'network', t0 = Date.now();
  const stop = () => { clearTimeout(timer); clearTimeout(watch); timer = watch = 0; const p = peer; peer = null; p?.destroy(); };
  const fail = (w) => { if (dead) return; close(); on.fail?.(w); };
  const again = () => { if (dead || conn || timer) return; stop(); if (Date.now() - t0 > PATIENCE && !(host && was)) return fail(why); timer = setTimeout(() => { timer = 0; up(); }, RETRY); };
  const take = (c) => { clearTimeout(watch); conn = c; c.on('data', (m) => { if (!dead && m && typeof m === 'object') on.data?.(m); }); c.on('close', () => { if (!dead) { close(); on.close?.(); } }); c.on('error', () => {}); on.open?.(); };
  async function up() {
    let Peer; try { ({ Peer } = await import('peerjs')); } catch { return fail('network'); } if (dead) return;
    const p = peer = host ? new Peer(name(code), { debug: 0, ...options }) : new Peer({ debug: 0, ...options }), mine = () => peer === p && !dead && !conn;
    p.on('open', () => { if (!mine()) return; if (host) { was = true; on.up?.(); return; } const c = p.connect(name(code), { reliable: true, serialization: 'json' }); c.on('open', () => (mine() ? take(c) : c.close())); watch = setTimeout(() => { if (mine()) { why = 'blocked'; again(); } }, HANDSHAKE); });
    p.on('connection', (c) => c.on('open', () => (mine() ? take(c) : c.close()))); // the first guest in is the guest
    p.on('error', (e) => { if (!mine()) return; if (e.type === 'browser-incompatible') return fail('browser'); if (e.type === 'unavailable-id' && !was) return close(), on.taken?.(); if (e.type === 'peer-unavailable' && ++misses === 2) on.unsure?.(); why = e.type === 'peer-unavailable' ? 'nobody' : e.type === 'webrtc' ? 'blocked' : 'network'; again(); });
    p.on('disconnected', () => { if (mine()) again(); });
  }
  const seen = () => { if (!document.hidden && host && !conn) { t0 = Date.now(); again(); } };
  document.addEventListener('visibilitychange', seen);
  function close() { dead = true; document.removeEventListener('visibilitychange', seen); const c = conn; conn = null; try { c?.close(); } catch { /* gone */ } stop(); }
  up(); return { send: (m) => { try { conn?.open && conn.send(m); } catch { /* it will say so itself */ } }, close };
}
