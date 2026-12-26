// Two phones, one conversation. Each message goes through public relays (MQTT
// over secure WebSockets), several at once, so it works on any network that can
// load the page, and neither phone learns the other's address. Phones get
// locked, switched away from and walked out of range: every line redials until
// told to stop, and anything that matters is repeated until it is answered.
export const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const PATIENCE = 150000, NOBODY = 6000, DEAD = 20000, FREE = 4000, LOOSE = { at: 1, ping: 1, pong: 1 };
const enc = new TextEncoder(), dec = new TextDecoder(), id = () => Math.random().toString(36).slice(2, 12);
const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
export const packet = (head, body) => { const n = []; let l = body.length; do { let b = l % 128; l = Math.floor(l / 128); if (l) b |= 128; n.push(b); } while (l); return new Uint8Array([head, ...n, ...body]); };
/** Take whole packets off the front of a buffer. Returns [packets, rest]. */
export function unpack(b) {
  const out = []; let i = 0; for (;;) { let l = 0, m = 1, j = i + 1, c = 128; while (c & 128 && j < b.length && j < i + 5) { c = b[j++]; l += (c & 127) * m; m *= 128; } if (c & 128 || j + l > b.length || i >= b.length) return [out, b.slice(i)]; out.push([b[i], b.slice(j, j + l)]); i = j + l; }
}

/** One relay. Dials, listens on one topic, and redials for ever. */
class Line {
  constructor(url, topic, hear) { Object.assign(this, { url, topic, hear }); this.up = false; this.fails = 0; this.dial(); }
  dial() {
    clearTimeout(this.timer); this.timer = 0; this.drop(); this.at = Date.now(); let w; try { w = this.w = new WebSocket(this.url, 'mqtt'); } catch { return this.again(); }
    w.binaryType = 'arraybuffer'; let rest = new Uint8Array(0); const mine = (f) => (e) => { if (this.w === w) f(e); };
    w.onopen = mine(() => w.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str(id() + id())])));
    w.onmessage = mine((e) => { if (!(e.data instanceof ArrayBuffer)) return; this.at = Date.now(); const b = new Uint8Array(rest.length + e.data.byteLength); b.set(rest); b.set(new Uint8Array(e.data), rest.length); const [ps, left] = unpack(b); rest = left.length > 65536 ? new Uint8Array(0) : left;
      for (const [h, p] of ps) { if (h === 0x20) { if (p[1]) return this.again(); w.send(packet(0x82, [0, 1, ...str(this.topic), 0])); } else if (h === 0x90) { this.up = true; this.fails = 0; } else if (h >> 4 === 3) { const n = p[0] * 256 + p[1] + 2 + (h & 6 ? 2 : 0); this.hear(dec.decode(p.slice(n)), this); } } });
    w.onclose = w.onerror = mine(() => this.again());
  }
  drop() { this.up = false; const w = this.w; this.w = null; if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch { /* it never opened */ } } }
  again() { this.drop(); if (!this.timer) this.timer = setTimeout(() => this.dial(), Math.min(1000 * 1.6 ** this.fails++, 10000)); }
  say(topic, text) { if (this.up) try { this.w.send(packet(0x30, [...str(topic), ...enc.encode(text)])); } catch { this.again(); } }
  /** Once a second. A line that has gone quiet is asked, then replaced. */
  check() { if (!this.w) return; const q = Date.now() - this.at; if (q > (this.up ? 25000 : 10000)) this.again(); else if (this.up && q > 9000 && !(Math.round(q / 1000) % 5)) try { this.w.send(packet(0xc0, [])); } catch { this.again(); } }
  end() { clearTimeout(this.timer); this.timer = 1; this.drop(); }
}

/** `on`: open, data(m), fail(why), unsure, free() (may a new guest take over?).
 *  Returns {send, close}. */
export function connect({ code, host, on, options = {} }) {
  const me = id(), base = `2us/v1/${code}/`, mine = base + (host ? 'h' : 'g'), theirs = base + (host ? 'g' : 'h'), t0 = Date.now(), seen = new Set(), owed = new Map();
  let them = null, heard = 0, n = 0, newest = 0, best = null, dead = false, asked = false, ever = false;
  const lines = (options.relays ?? RELAYS).map((u) => new Line(u, mine, hear)), all = (o) => { const t = JSON.stringify({ f: me, ...o }); lines.forEach((l) => l.say(theirs, t)); };
  const met = (f) => { them = f; seen.clear(); owed.clear(); newest = 0; heard = Date.now(); on.open?.(); };
  function hear(text, line) {
    if (dead || text.length > 2000) return; let q; try { q = JSON.parse(text); } catch { return; } if (!q || typeof q !== 'object' || typeof q.f !== 'string' || q.f === me || q.f.length > 16 || (q.to && q.to !== me)) return;
    if (q.knock) { if (!host) return; if (them && them !== q.f && !(Date.now() - heard > FREE && on.free?.())) return all({ to: q.f, full: 1 }); const fresh = them !== q.f; if (fresh) met(q.f); all({ to: q.f, hello: 1 }); return; }
    if (!q.to) return; if (!host && !them) { if (q.full) return fail('full'); met(q.f); } if (q.f !== them) return; heard = Date.now(); if (q.ack) return void owed.delete(q.ack);
    if (!Number.isInteger(q.n) || !q.m || typeof q.m !== 'object') return; if (!LOOSE[q.m.k]) all({ to: them, ack: q.n }); if (seen.has(q.n)) return; seen.add(q.n); best = line; if (seen.size > 400) for (const k of seen) { if (seen.size < 300) break; seen.delete(k); }
    if (q.n < newest && LOOSE[q.m.k]) return; newest = Math.max(newest, q.n); on.data?.(q.m);
  }
  const beat = setInterval(() => {
    lines.forEach((l) => l.check()); ever ||= lines.some((l) => l.up); const t = Date.now() - t0; if (!ever && t > DEAD) return fail('network'); for (const o of owed.values()) all(o);
    if (!host && !them) { all({ knock: 1 }); if (t > PATIENCE) return fail('nobody'); if (!asked && ever && t > NOBODY) { asked = true; on.unsure?.(); } }
  }, 1000);
  /** Back from another app: the sockets may be dead without knowing it. */
  const back = () => { if (!document.hidden) lines.forEach((l) => { if (!l.up || Date.now() - l.at > 3000) { l.fails = 0; l.dial(); } }); };
  document.addEventListener('visibilitychange', back); addEventListener('online', back);
  function fail(w) { if (dead) return; close(); on.fail?.(w); }
  function close() { dead = true; clearInterval(beat); document.removeEventListener('visibilitychange', back); removeEventListener('online', back); lines.forEach((l) => l.end()); }
  return { lines, close, send(m) { if (dead || !them) return; const o = { to: them, n: ++n, m }; if (!LOOSE[m.k]) { owed.set(n, o); if (owed.size > 40) owed.delete(owed.keys().next().value); } if (m.k === 'at' && best?.up) best.say(theirs, JSON.stringify({ f: me, ...o })); else all(o); } };
}
