// 야간투시경의 그림. 장면을 밝기 그대로 받아 두었다가 증폭하고, 번짐과 초점과 두 대롱의 테를 입힌다. 쓰고 있을 때만 돈다.
import * as THREE from "three";
const QUAD = "varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const pass = (u: Record<string, THREE.IUniform>, f: string) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: QUAD, fragmentShader: f, depthTest: false, depthWrite: false });
const LUM = "vec3(0.3, 0.5, 0.2)";
export class Night {
  readonly world = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) }); readonly near = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 });
  private a = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); private b = this.a.clone(); private scene = new THREE.Scene(); private cam = new THREE.Camera(); private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private pick = pass({ tW: { value: null }, tN: { value: null }, uG: { value: 1 } }, `uniform sampler2D tW, tN; uniform float uG; varying vec2 q; void main() { vec4 n = texture2D(tN, q); float L = mix(dot(texture2D(tW, q).rgb, ${LUM}), dot(n.rgb, ${LUM}), n.a) * uG; gl_FragColor = vec4(min(9.0, max(0.0, L - 1.1))); }`);
  private blur = pass({ t: { value: null }, d: { value: new THREE.Vector2() } }, "uniform sampler2D t; uniform vec2 d; varying vec2 q; void main() { float s = texture2D(t, q).r * 0.16; for (int i = 1; i < 7; i++) { float k = float(i), w = exp(-k * k * 0.075) * 0.145; s += (texture2D(t, q + d * k).r + texture2D(t, q - d * k).r) * w; } gl_FragColor = vec4(s); }");
  private out = pass({ tW: { value: this.world.texture }, tN: { value: this.near.texture }, tH: { value: this.a.texture }, tD: { value: this.world.depthTexture }, uPx: { value: new THREE.Vector2() }, uG: { value: 1 }, uT: { value: 0 }, uOn: { value: 1 }, uGlare: { value: 0 }, uAsp: { value: 1.7 }, uNF: { value: new THREE.Vector2(0.04, 140) } }, `
    uniform sampler2D tW, tN, tH, tD; uniform vec2 uPx, uNF; uniform float uG, uT, uOn, uGlare, uAsp; varying vec2 q;
    float h(vec2 p) { vec3 v = fract(vec3(p.xyx) * 0.1031); v += dot(v, v.yzx + 33.33); return fract((v.x + v.y) * v.z); }
    float far(vec2 p) { float z = texture2D(tD, p).r * 2.0 - 1.0; return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
    void main() {
      // 두 대롱: 화면의 높이를 1로 잰 좌표에서 원 둘이 겹친다. 가장자리에서 상이 살짝 휜다
      vec2 c = (q - 0.5) * vec2(uAsp, 1.0); float r1 = length(c - vec2(-0.21, 0.0)), r2 = length(c - vec2(0.21, 0.0)), r = min(r1, r2), edge = smoothstep(0.505, 0.468, r); if (edge <= 0.0) { gl_FragColor = vec4(0.004, 0.007, 0.006, 1.0); return; }
      vec2 m = c - vec2(r1 < r2 ? -0.21 : 0.21, 0.0); float bend = smoothstep(0.3, 0.5, r); vec2 p = q - m / vec2(uAsp, 1.0) * bend * bend * 0.045;
      // 초점은 먼 데 맞아 있다. 가까운 것과 손에 든 총은 흐리다
      float z = far(p), soft = smoothstep(1.5, 0.35, z) * 3.2 + bend * 1.6, L = 0.0, W = 0.0; for (int i = 0; i < 8; i++) { float a = float(i) * 2.4, s = sqrt((float(i) + 0.5) / 8.0); vec2 o = vec2(cos(a), sin(a)) * s * soft * uPx; L += dot(texture2D(tW, p + o).rgb, ${LUM}); W += 1.0; } L /= W;
      vec4 n = vec4(0.0); for (int i = 0; i < 14; i++) { float a = float(i) * 2.4, s = sqrt((float(i) + 0.5) / 14.0); n += texture2D(tN, p + vec2(cos(a), sin(a)) * s * 4.2 * uPx); } n /= 14.0; L = L * (1.0 - n.a) + dot(n.rgb, ${LUM}) * 0.55;
      L *= uG; float halo = texture2D(tH, p).r; L += halo * 0.55 + uGlare * 0.55;
      L = L / (1.0 + L * 0.62); L *= 1.0 - 0.42 * bend * bend; L = pow(max(L, 0.0), 0.62);
      // 잡티: 증폭이 클수록, 어두울수록 자글거리고 이따금 반짝이는 점이 튄다
      vec2 g = floor(q / uPx); float n1 = h(g + fract(uT * 7.13) * 531.0) + h(floor(g * 0.5) + fract(uT * 3.7) * 211.0) - 1.0, amp = smoothstep(2.0, 18.0, uG) * mix(0.17, 0.035, smoothstep(0.05, 0.6, L)); L += n1 * amp; L += step(0.99985, h(floor(g * 0.5) + floor(uT * 24.0) * 17.0)) * 0.5 * smoothstep(6.0, 18.0, uG); L *= 0.985 + 0.015 * sin(g.x * 1.05) * sin(g.y * 1.05);
      // 켜지는 동안: 가운데서 번쩍 밝아졌다가 자리를 잡는다
      float on = clamp(uOn, 0.0, 1.0), warm = smoothstep(0.0, 0.35, on), flash = smoothstep(0.0, 0.16, on) * smoothstep(0.75, 0.2, on); L = L * warm * smoothstep(-0.1, 0.4, on * 1.4 - r * 0.6) + flash * (0.55 - r * 0.7);
      vec3 col = mix(vec3(0.010, 0.026, 0.026), vec3(0.42, 0.80, 0.74), smoothstep(0.0, 0.62, L)); col = mix(col, vec3(0.93, 1.0, 0.97), smoothstep(0.55, 1.08, L)); col *= mix(0.35, 1.0, clamp(L * 3.0, 0.0, 1.0));
      gl_FragColor = vec4(mix(vec3(0.004, 0.007, 0.006), col, edge), 1.0); }`);
  constructor() { this.quad.frustumCulled = false; this.scene.add(this.quad); }
  size(w: number, h: number): void { if (this.world.width === w && this.world.height === h) return; this.world.setSize(w, h); this.near.setSize(w, h); this.a.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); this.b.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); }
  private run(gl: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void { this.quad.material = m; gl.setRenderTarget(to); gl.render(this.scene, this.cam); }
  finish(gl: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, gain: number, on: number, glare: number, t: number): void {
    const { width: w, height: h } = this.a, p = this.pick.uniforms, u = this.out.uniforms, b = this.blur.uniforms; p.tW.value = this.world.texture; p.tN.value = this.near.texture; p.uG.value = gain; this.run(gl, this.pick, this.a);
    for (const k of [1, 2.6]) { b.t.value = this.a.texture; (b.d.value as THREE.Vector2).set(k / w, 0); this.run(gl, this.blur, this.b); b.t.value = this.b.texture; (b.d.value as THREE.Vector2).set(0, k / h); this.run(gl, this.blur, this.a); }
    u.tH.value = this.a.texture; (u.uPx.value as THREE.Vector2).set(1 / this.world.width, 1 / this.world.height); u.uG.value = gain; u.uT.value = t % 100; u.uOn.value = on; u.uGlare.value = glare; u.uAsp.value = this.world.width / this.world.height; (u.uNF.value as THREE.Vector2).set(cam.near, cam.far); this.run(gl, this.out, null);
  }
}
