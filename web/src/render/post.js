// The finishing pass. HDR scene -> bloom pyramid -> one composite that does
// focus, speed, Doppler, misregistration, grain and tone together, so nothing
// is sampled twice and phones stay cool.
import * as THREE from 'three';

const TRI = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
// With a room around it: which way each pixel looks, from where the game hangs.
const VSR = 'varying vec2 vUv; varying vec3 vRay; uniform mat4 lens; void main(){ vUv=position.xy*.5+.5; vRay=(lens*vec4(position.xy,1.,0.)).xyz; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });

export class Post {
  constructor(renderer, { samples = 4, depth = true, room = false } = {}) {
    this.r = renderer; this.levels = [];
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    this.quad = new THREE.Mesh(TRI, null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, ...(depth && { depthTexture: new THREE.DepthTexture(4, 4) }) });
    this.down = pass(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=1./(1.+l*.12); } return min(c,vec3(24.)); }
      void main(){ vec3 c=s(vec2(0))*.25+(s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.125+(s(vec2(2,0))+s(vec2(-2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625;
        gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = pass(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      vec3 s(float x,float y){ return texture2D(t,vUv+vec2(x,y)*px).rgb; }
      void main(){ vec3 c=s(0.,0.)*4.+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.); gl_FragColor=vec4(c/16.*k,1.); }`,
    { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.u = {
      t: { value: null }, d: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, asp: { value: 1 }, res: { value: new THREE.Vector2() },
      near: { value: 0.3 }, far: { value: 1000 }, time: { value: 0 }, bloom: { value: 0.5 },
      vp: { value: new THREE.Vector2(0.5, 0.5) }, speed: { value: 0 }, doppler: { value: 0 }, fringe: { value: 0.3 }, glitch: { value: 0 },
      focus: { value: 10 }, dof: { value: 0 }, white: { value: 0 }, fade: { value: 0 }, sat_: { value: 1 }, vig: { value: 1 }, danger: { value: 0 }, bars: { value: 0 }, expo: { value: 1 }, paper: { value: 1 }, lens: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, there: { value: 1 }, leak: { value: 0 }, solid: { value: 0 },
    };
    this.comp = pass(/* glsl */`
      varying vec2 vUv; uniform sampler2D t,d,b0,b1,b2;
      #ifdef ROOM
      varying vec3 vRay; uniform vec3 eye; uniform float there,leak,solid;
      // The game fills a shell around where you started, 150 degrees across and
      // rather less up and down, and thins into the room at its edge. The shell
      // has a size, so its edge stays put in the room when you move.
      float shell(){ vec3 r=normalize(vRay); float b=dot(eye,r), h=b*b-dot(eye,eye)+1.; vec3 p=normalize(eye+r*max(-b+sqrt(max(h,0.)),.01));
        vec2 a=vec2(atan(p.x,-p.z)/1.309,(asin(clamp(p.y,-1.,1.))+.10)/.96); return (1.-smoothstep(mix(.70,.22,leak),mix(1.12,.98,leak),length(a)))*there; }
      #endif
      uniform vec2 res,vp; uniform float asp,near,far,time,bloom,speed,doppler,fringe,glitch,focus,dof,white,fade,sat_,vig,danger,bars,expo,paper;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float z(vec2 uv){ float n=texture2D(d,uv).r*2.-1.; return 2.*near*far/(far+near-n*(far-near)); }
      vec3 look(vec2 uv){
        if(dof<.01) return texture2D(t,uv).rgb;
        float dz=z(uv), c=clamp(abs(dz-focus)/(dz+focus*.4)*dof*1.5-.06,0.,1.);
        vec3 a=texture2D(t,uv).rgb, s1=texture2D(b0,uv).rgb, s2=texture2D(b1,uv).rgb;
        return c<.5?mix(a,s1,c*2.):mix(s1,s2,c*2.-1.);
      }
      vec3 tone(vec3 x){ // filmic shoulder that keeps the inks saturated
        x*=expo; vec3 a=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
        float l=max(x.r,max(x.g,x.b)), m=l*(2.51*l+.03)/(l*(2.43*l+.59)+.14); return clamp(mix(a,x/max(l,1e-4)*m,.45),0.,1.);
      }
      void main(){
        #ifdef ROOM
        float e=shell(); if(e<.004&&solid<.004){ gl_FragColor=vec4(0.); return; } // only your room this way: nothing to work out
        #endif
        vec2 uv=vUv;
        if(glitch>.003){ // tape tears, not confetti squares
          float row=floor(uv.y*38.), tk=floor(time*24.); float g=h(vec2(row,tk)); float g2=h(vec2(floor(uv.y*7.),tk+3.));
          uv.x+=(step(.72,g)*(g-.86)*.28+step(.6,g2)*(g2-.8)*.10)*min(glitch,1.);
          if(glitch>1.){ float w=min(glitch-1.,1.), tb=floor(time*15.); // a machine went: blocks slip, the frame loses its hold
            vec2 b=floor(uv*vec2(9.*asp,14.)); float n=h(b+tb*7.3), m=h(vec2(floor(uv.y*5.),tb));
            if(n>.80) uv+=(vec2(h(b+tb+1.),h(b+tb+2.))-.5)*vec2(.34,.12)*w; if(m>.62) uv.x+=(m-.8)*.7*w; uv.y=fract(uv.y+step(.72,h(vec2(tb,4.)))*(h(vec2(tb,8.))-.5)*.22*w); uv.x=abs(1.-abs(1.-uv.x)); }
        }
        vec2 to=(uv-vp)*vec2(asp,1.); float r=length(to);
        // radial speed: nothing at the vanishing point, everything at the edge
        vec3 c; float k=speed*smoothstep(.16,1.05,r);
        vec2 fr=(uv-.5)*(.0016+.0055*glitch)*fringe*smoothstep(.12,.8,length(uv-.5))+vec2(max(glitch-1.,0.)*.022,0.);
        if(k>.004){ c=vec3(0.); float w=0., j=h(gl_FragCoord.xy+fract(time)*61.)-.5;
          for(int i=0;i<7;i++){ float f=(float(i)+j)/7.; vec2 p=uv-(uv-vp)*k*.17*f; float q=1.-f*.55; c+=texture2D(t,p).rgb*q; w+=q; } c/=w;
          c.r=mix(c.r,texture2D(t,uv+fr).r,.4); c.b=mix(c.b,texture2D(t,uv-fr).b,.4);
        } else { c=look(uv); if(dof<.3){ c.r=texture2D(t,uv+fr).r; c.b=texture2D(t,uv-fr).b; } }
        vec3 bl=texture2D(b0,uv).rgb*.30+texture2D(b1,uv).rgb*.32+texture2D(b2,uv).rgb*.38;
        c=mix(c,bl,bloom*.34)+max(bl-.55,0.)*bloom*.42;
        // relativistic beaming: brighter and bluer ahead, dimmer and redder aside
        if(doppler>.001){ float a=smoothstep(1.05,0.,r); vec3 blue=vec3(.80,.93,1.30), red=vec3(1.16,.88,.80);
          c*=mix(vec3(1.),mix(red,blue,a)*mix(.80,1.16,a),doppler); }
        float l=dot(c,vec3(.25,.62,.13)); c=mix(vec3(l),c,sat_*1.06);
        vec2 q=vUv-.5; c*=1.-vig*smoothstep(.28,.98,length(q*vec2(mix(1.,asp,.35),1.)))*.62;
        c=mix(c,c*vec3(1.4,.5,.5)+vec3(.05,0.,.004),danger*smoothstep(.24,.72,length(q)));
        c=tone(c); c=pow(c,vec3(1./2.2));
        // paper: laid fibre and grain, multiplied in like real stock
        float gr=h(gl_FragCoord.xy+floor(time*18.)*17.)-.5, fb=h(vec2(floor(gl_FragCoord.x*.5),floor(gl_FragCoord.y*.12)))-.5;
        c*=1.+(gr*.055+fb*.018)*paper; c+=gr*mix(.004,.012,paper);
        c=mix(c,vec3(.965,.93,.86),white); c=mix(c,vec3(.055,.038,.085),fade);
        if(glitch>1.){ float w=min(glitch-1.,1.), tb=floor(time*15.); c*=1.-.28*w*step(.5,fract(gl_FragCoord.y/(res.y/240.))); vec2 b=floor(vUv*vec2(9.*asp,14.)); float n=h(b+tb*3.1); if(n>.93) c=mix(c,n>.97?1.-c:c.gbr*1.15,.85*w); }
        c*=step(bars*.5,vUv.y)*step(vUv.y,1.-bars*.5);
        #ifdef ROOM
        // When a run is over the room comes back: the edge draws in, and the dark
        // goes first, so what still glows is left hanging in the air.
        float s=clamp(e+gr*.012,0.,1.)*mix(1.,mix(.14,.52,e*e)+.48*smoothstep(.12,.7,max(c.r,max(c.g,c.b))),leak); s=mix(s,1.,solid); gl_FragColor=vec4(c*s,s);
        #else
        gl_FragColor=vec4(c,1.);
        #endif
      }`, this.u, room ? { vertexShader: VSR, defines: { ROOM: 1 } } : {});
  }
  size(w, h, scale) {
    const W = Math.max(2, Math.round(w * scale)), H = Math.max(2, Math.round(h * scale));
    if (W === this.W && H === this.H) return;
    this.W = W; this.H = H; this.rt.setSize(W, H);
    this.levels.forEach((l) => l.dispose()); this.levels = [];
    let x = W, y = H;
    for (let i = 0; i < 6; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); this.levels.push(new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, depthBuffer: false })); }
    this.u.res.value.set(W, H); this.u.asp.value = W / H;
  }
  #draw(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  dispose() { this.rt.dispose(); this.levels.forEach((l) => l.dispose()); for (const m of [this.down, this.up, this.comp]) m.dispose(); }
  render(scene, cam, target = null) {
    const { r, levels: L } = this;
    r.autoClear = true; r.setRenderTarget(this.rt); r.render(scene, cam);
    r.autoClear = false;
    let src = this.rt.texture, w = this.W, h = this.H;
    L.forEach((l, i) => { const u = this.down.uniforms; u.t.value = src; u.px.value.set(1 / w, 1 / h); u.first.value = i ? 0 : 1; this.#draw(this.down, l); src = l.texture; w = l.width; h = l.height; });
    for (let i = L.length - 1; i > 2; i--) { const u = this.up.uniforms; u.t.value = L[i].texture; u.px.value.set(1 / L[i].width, 1 / L[i].height); u.k.value = 0.85; this.#draw(this.up, L[i - 1]); }
    const u = this.u; u.t.value = this.rt.texture; u.d.value = this.rt.depthTexture; u.b0.value = L[0].texture; u.b1.value = L[1].texture; u.b2.value = L[2].texture;
    u.near.value = cam.near; u.far.value = cam.far;
    this.#draw(this.comp, target);
  }
}
