// Screen-space finish: soft glow around everything bright, a light vignette and grade, and a colour split on hits and dashes.
// Also the bullet holes, which are world-space but purely cosmetic.
import * as THREE from 'three';

const VERT = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.ok = renderer.capabilities.isWebGL2 && !!renderer.extensions.has('EXT_color_buffer_float');
    if (!this.ok) return;
    const rt = (depth) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.main = rt(true); this.a = rt(false); this.b = rt(false); this.c = rt(false); this.d = rt(false);
    const mk = (uniforms, frag) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false });
    this.bright = mk({ t: { value: null } }, 'varying vec2 v; uniform sampler2D t; void main(){ vec3 c = min(texture2D(t, v).rgb, vec3(4.0)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.42, 1.0, l), 1.0); }');
    this.blur = mk({ t: { value: null }, d: { value: new THREE.Vector2() } }, `varying vec2 v; uniform sampler2D t; uniform vec2 d;
      void main(){ vec3 c = texture2D(t, v).rgb * 0.227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * 0.316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }`);
    this.mix = mk({ t: { value: null }, g1: { value: null }, g2: { value: null }, split: { value: 0 }, hurt: { value: 0 }, oc: { value: 0 }, time: { value: 0 } }, `varying vec2 v; uniform sampler2D t, g1, g2; uniform float split, hurt, oc, time;
      void main(){ vec2 q = v - 0.5; float r2 = dot(q, q); vec2 o = q * r2 * split;
        vec3 c = split > 0.001 ? vec3(texture2D(t, v + o).r, texture2D(t, v).g, texture2D(t, v - o).b) : texture2D(t, v).rgb;
        c += texture2D(g1, v).rgb * 0.45 + texture2D(g2, v).rgb * 0.55;
        c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.12);
        c *= 1.0 - r2 * (0.75 + hurt * 0.6);
        c = mix(c, c * vec3(1.12, 1.02, 0.86), oc * 0.8);
        c = c / (1.0 + max(max(c.r, max(c.g, c.b)) - 1.0, 0.0) * 0.6);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(v * 917.0 + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018; }`);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mix); this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.resize();
  }
  resize() {
    if (!this.ok) return;
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(4, s.x), h = Math.max(4, s.y);
    this.main.setSize(w, h);
    for (const t of [this.a, this.b]) t.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
    for (const t of [this.c, this.d]) t.setSize(Math.max(2, w >> 3), Math.max(2, h >> 3));
  }
  _pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, o) {
    const r = this.r;
    if (!this.ok || !o.on) { r.setRenderTarget(null); r.render(scene, camera); return; }
    r.setRenderTarget(this.main); r.render(scene, camera);
    this.calls = r.info.render.calls; // before the full-screen passes overwrite it
    this.bright.uniforms.t.value = this.main.texture; this._pass(this.bright, this.a);
    const bl = (from, to, x, y) => { this.blur.uniforms.t.value = from.texture; this.blur.uniforms.d.value.set(x / from.width, y / from.height); this._pass(this.blur, to); };
    bl(this.a, this.b, 1, 0); bl(this.b, this.a, 0, 1); bl(this.a, this.c, 1, 0); bl(this.c, this.d, 0, 1.4); bl(this.d, this.c, 1.4, 0);
    const u = this.mix.uniforms; u.t.value = this.main.texture; u.g1.value = this.a.texture; u.g2.value = this.c.texture;
    u.split.value += ((o.hurt * 0.09 + o.dash * 0.07) - u.split.value) * 0.35; u.hurt.value = o.hurt; u.oc.value = o.oc; u.time.value = o.t % 10;
    this._pass(this.mix, null);
  }
}

// one instanced draw call for every hole. Fresh ones glow in the tracer's colour and cool to soot.
export class BulletHoles {
  constructor(scene, n) {
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
    const gr = g.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1;
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + 0.4; g.beginPath(); g.moveTo(16, 16); g.lineTo(16 + Math.cos(a) * (9 + i % 3 * 2), 16 + Math.sin(a) * (9 + i % 2 * 4)); g.stroke(); }
    this.n = n; this.i = 0; this.hot = [];
    this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), n);
    this.m.frustumCulled = false; this.m.renderOrder = 1; this.o = new THREE.Object3D(); this.col = new THREE.Color(); this.v = new THREE.Vector3();
    for (let k = 0; k < n; k++) this.m.setColorAt(k, this.col.setRGB(0, 0, 0));
    this.clear(); scene.add(this.m);
  }
  clear() { this.o.scale.setScalar(0); this.o.updateMatrix(); for (let k = 0; k < this.n; k++) this.m.setMatrixAt(k, this.o.matrix); this.m.instanceMatrix.needsUpdate = true; this.hot.length = 0; }
  add(p, d, W, size, hex) {
    if (W.barrier) { const c = W.cell_of(p.x + d.x * 0.1, p.z + d.z * 0.1); if (W.in_bounds(c.cx, c.cz) && W.is_solid(c.cx, c.cz) && !'#B'.includes(W.rows[c.cz][c.cx])) return; }
    const floor = W.floor_at(p.x, p.z), n = this.v.set(0, 0, 0);
    if (Math.abs(p.y - floor) < 0.12) n.y = 1; else if (p.y > W.ceil_at(p.x, p.z) - 0.15) n.y = -1;
    else {
      // which cell face did it land on: the one it is closest to
      const fx = (p.x - W.ox) / 4, fz = (p.z - W.oz) / 4;
      if (Math.abs(fx - Math.round(fx)) < Math.abs(fz - Math.round(fz))) n.x = -Math.sign(d.x) || 1; else n.z = -Math.sign(d.z) || 1;
    }
    const o = this.o; o.position.set(p.x + n.x * 0.012, p.y + (n.y ? n.y * 0.012 - (n.y > 0 ? 0.04 : -0.04) : 0), p.z + n.z * 0.012);
    o.up.set(0, 1, 0); if (n.y) o.rotation.set(-n.y * Math.PI / 2, 0, 0); else o.rotation.set(0, n.x ? n.x * Math.PI / 2 : n.z > 0 ? 0 : Math.PI, 0);
    o.rotateZ(Math.random() * 6.28); o.scale.setScalar(size * (0.8 + Math.random() * 0.5)); o.updateMatrix();
    const k = this.i++ % this.n; this.m.setMatrixAt(k, o.matrix); this.m.instanceMatrix.needsUpdate = true;
    this.hot = this.hot.filter((h) => h.k !== k); this.hot.push({ k, t: 0.7, c: this.col.setHex(hex).toArray() });
  }
  update(dt) {
    if (!this.hot.length) return;
    for (const h of this.hot) { h.t -= dt; const q = Math.max(0, h.t / 0.7) ** 2 * 2.2; this.m.setColorAt(h.k, this.col.setRGB(0.02 + h.c[0] * q, 0.015 + h.c[1] * q, 0.012 + h.c[2] * q)); }
    this.m.instanceColor.needsUpdate = true; this.hot = this.hot.filter((h) => h.t > 0);
  }
}
