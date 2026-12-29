// Two ways a real headset differs from the emulator, put back in. A new refresh
// rate is only confirmed once frames are arriving, and the picture goes into a
// buffer of the headset's own that can only be drawn to during a frame.
window.likeQuest = () => {
  // What may not be done to that buffer, and what a headset says if you try.
  let broke = 0; const G = WebGL2RenderingContext.prototype, ours = new WeakSet(), err = G.getError, at = (g, t) => g.getParameter(t === g.READ_FRAMEBUFFER ? g.READ_FRAMEBUFFER_BINDING : g.DRAW_FRAMEBUFFER_BINDING); window.inside = false;
  for (const k of ['framebufferTexture2D', 'framebufferRenderbuffer', 'framebufferTextureLayer', 'getFramebufferAttachmentParameter']) { const f = G[k]; G[k] = function (t, ...a) { const b = at(this, t); if (b && ours.has(b) && !inside) { broke = this.INVALID_OPERATION; return null; } return f.call(this, t, ...a); }; }
  G.getError = function () { const e = broke; broke = 0; return e || err.call(this); };
  let frames = 0, waiting = []; const S = XRSession.prototype, L = XRWebGLLayer.prototype, raf = S.requestAnimationFrame, bufs = new WeakMap(), ends = new WeakMap();
  Object.defineProperty(S, 'supportedFrameRates', { configurable: true, get: () => new Float32Array([72, 90, 120]) });
  S.updateTargetFrameRate = () => new Promise((r) => { waiting.push([frames + 3, r]); });
  const buffer = (l) => { let b = bufs.get(l); if (!b) { const gl = document.querySelector('#gl').getContext('webgl2'), was = gl.getParameter(gl.TEXTURE_BINDING_2D), t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, gl.canvas.width, gl.canvas.height); gl.bindTexture(gl.TEXTURE_2D, was); bufs.set(l, b = { gl, t, f: gl.createFramebuffer() }); ours.add(b.f); } return b; };
  const attach = (b, t) => { const g = b.gl, was = g.getParameter(g.FRAMEBUFFER_BINDING); g.bindFramebuffer(g.FRAMEBUFFER, b.f); inside = true; g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); inside = false; g.bindFramebuffer(g.FRAMEBUFFER, was); };
  Object.defineProperty(L, 'framebuffer', { configurable: true, get() { return buffer(this).f; } });
  S.requestAnimationFrame = function (f) { return raf.call(this, (t, x) => { frames++; const l = this.renderState.baseLayer, b = l && buffer(l); if (b) attach(b, b.t); f(t, x); if (b) { const g = b.gl, r = g.getParameter(g.READ_FRAMEBUFFER_BINDING), d = g.getParameter(g.DRAW_FRAMEBUFFER_BINDING), sc = g.isEnabled(g.SCISSOR_TEST), w = g.canvas.width, h = g.canvas.height; g.disable(g.SCISSOR_TEST); g.bindFramebuffer(g.READ_FRAMEBUFFER, b.f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, null); g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.COLOR_BUFFER_BIT, g.NEAREST); if (sc) g.enable(g.SCISSOR_TEST); g.bindFramebuffer(g.READ_FRAMEBUFFER, r); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, d); attach(b, null); } waiting = waiting.filter(([n, ok]) => (frames >= n ? (ok(), false) : true)); }); };
};
