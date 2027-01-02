// 현장으로 가는 밤거리: 승합차의 뒷창으로 멀어지는 길, 건물, 가로등, 서 있는 차, 뒤따르는 순찰차, 창에 맺힌 비.
// 96미터짜리 거리 하나를 셋 이어 돌려 쓴다. 차는 가만히 있고 거리가 뒤(+Z)로 흐른다.
import * as THREE from "three";
import { geometry, loadModel, textureOf } from "./models";

const LEN = 96, GAP = 48, LOW = -0.72; /** 가로등의 자리: x, 처음 z */ const POLES: [number, number][] = [[4.5, 12], [-8.1, 36]], HIGH = 5.1;
const U = { uD: { value: 0 }, uBend: { value: 0 }, uBase: { value: new THREE.Vector3() }, uWet: { value: 0 }, uDay: { value: 0 }, uBrake: { value: 0 }, uTail: { value: new THREE.Vector4(0, 0, 18, 0) }, uBeacon: { value: new THREE.Color(0, 0, 0) } };
const LIT = /* glsl */ `uniform vec3 uBase, uBeacon; uniform vec4 uTail; uniform float uD, uWet, uBrake, uDay; varying vec3 vW, vN;
  float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1131, 0.0973)); p += dot(p, p.yzx + 33.3); return fract((p.x + p.y) * p.z); }
  vec3 pole(int k, float z) { float x = k == 0 ? ${POLES[0][0].toFixed(1)} : ${POLES[1][0].toFixed(1)}, o = k == 0 ? ${POLES[0][1].toFixed(1)} : ${POLES[1][1].toFixed(1)}; return vec3(x + (k == 0 ? -1.1 : 1.1), ${HIGH.toFixed(2)}, z - (mod(z - uD - o + ${(GAP / 2).toFixed(1)}, ${GAP.toFixed(1)}) - ${(GAP / 2).toFixed(1)})); }
  vec3 lit(vec3 p, vec3 n) {
    vec3 s = vec3(0.016, 0.021, 0.036) * (0.7 + 0.3 * n.y); if (uDay > 0.5) return vec3(0.62, 0.72, 0.9) * (0.8 + 0.35 * n.y) + vec3(2.3, 2.1, 1.75) * max(0.0, dot(n, normalize(vec3(0.5, 0.7, -0.4))));
    for (int k = 0; k < 2; k++) { vec3 v = pole(k, p.z) - p; float q = dot(v, v), d = sqrt(q); v /= d; s += vec3(1.0, 0.74, 0.44) * (0.3 + 0.7 * max(0.0, dot(v, n))) * smoothstep(0.05, 0.75, v.y) * 15.0 / (q + 9.0); }
    { vec3 v = vec3(uTail.x, 0.9, uTail.y + 2.0) - p; float q = dot(v, v); s += uBeacon * (0.3 + 0.7 * max(0.0, dot(normalize(v), n))) * 7.0 / (q + 7.0); }
    { vec3 v = p - vec3(uTail.x, 0.0, uTail.y - 1.0); float d = length(v); v /= d; s += vec3(1.0, 0.96, 0.86) * uTail.z * smoothstep(0.84, 0.99, -v.z) * (0.25 + 0.75 * max(0.0, -dot(v, n))) * 9.0 / (d * d * 0.5 + 9.0); }
    { vec3 v = vec3(0.0, 0.1, 2.3) - p; float q = dot(v, v); s += vec3(1.0, 0.05, 0.02) * (0.05 + uBrake * 0.5) * (0.4 + 0.6 * max(0.0, dot(normalize(v), n))) * 2.5 / (q + 1.5); }
    return s;
  }
  vec3 done(vec3 c, float d) { c = mix(c, mix(vec3(0.011, 0.014, 0.025), vec3(0.36, 0.5, 0.66), uDay), 1.0 - exp(-d * (0.011 - 0.006 * uDay))); c *= 1.5; c = c * (1.0 + c * 0.18) / (1.0 + c * 0.62); return pow(max(c, 0.0), vec3(1.0 / 2.2)); }`;
const bendy = `uniform float uBend; uniform vec3 uBase; varying vec3 vW, vN; vec4 put(vec3 p) { vW = p; float z = max(0.0, p.z); p.x += uBend * z * z; return projectionMatrix * viewMatrix * vec4(p + uBase, 1.0); }`;
/** 상자로 지은 거리. 색은 꼭짓점에, 빛은 셰이더가 셈한다. kind: 0 여느 것, 1 빛나는 것, 2 길 */
const blocks = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({ uniforms: U, vertexShader: `attribute vec3 tone; attribute float kind; varying vec3 vC, vP; varying float vK; ${bendy} void main() { vC = tone; vK = kind; vP = position; vN = normal; vec3 p = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = put(p); }`,
  fragmentShader: `varying vec3 vC, vP; varying float vK; ${LIT} void main() { vec3 n = vN, a = vC; float d = length(vW);
    if (vK > 0.5 && vK < 1.5) { gl_FragColor = vec4(done(a, d * 0.45), 1.0); return; }
    a *= 0.8 + 0.4 * h3(floor(vP * 8.0 + n * 0.01)) * exp(-d * 0.03); vec3 c = a * lit(vW, n);
    if (vK > 1.5) { vec3 R = normalize(vW - vec3(0.0, 1.2, 0.0)); R.y = -R.y; float g = 0.12 + uWet * 0.75, r = h3(floor(vP * 6.0)) * 0.05; for (int k = 0; k < 2; k++) { vec3 o = pole(k, vW.z + 14.0) - vW, v = normalize(o), m = v - R; c += smoothstep(${(GAP / 2).toFixed(1)}, ${(GAP / 3).toFixed(1)}, abs(o.z - 14.0)) * vec3(1.0, 0.74, 0.44) * exp(-(m.x * m.x * 160.0 + m.y * m.y * 7.0)) * (g + r) * 0.5; } vec3 v = normalize(vec3(uTail.x, 0.15, uTail.y - 2.0) - vW), m = v - R; c += (vec3(1.0, 0.95, 0.85) * uTail.z * 0.6 + uBeacon) * exp(-(m.x * m.x * 130.0 + m.y * m.y * 9.0)) * g; }
    gl_FragColor = vec4(done(c, d), 1.0); }` });
/** 게임의 모델(차, 나무)을 같은 빛으로 칠한다. */
const painted = (t: THREE.Texture): THREE.ShaderMaterial => new THREE.ShaderMaterial({ uniforms: { ...U, tMap: { value: t } }, vertexShader: `varying vec2 vUv; ${bendy} void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = put((modelMatrix * vec4(position, 1.0)).xyz); }`, fragmentShader: `uniform sampler2D tMap; varying vec2 vUv; ${LIT} void main() { vec3 a = texture2D(tMap, vUv).rgb; a = a * a * (a * 0.305 + 0.695); gl_FragColor = vec4(done(a * lit(vW, normalize(vN)), length(vW)), 1.0); }` });
type RGB = [number, number, number];
class Build {
  p: number[] = []; n: number[] = []; c: number[] = []; k: number[] = []; i: number[] = [];
  box(a: RGB, b: RGB, c: RGB, kind = 0, skip = ""): void {
    const F: [string, RGB, RGB[]][] = [["+x", [1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], ["-x", [-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]], ["+y", [0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], ["+z", [0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], ["-z", [0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]]];
    for (const [f, n, q] of F) { if (skip.includes(f)) continue; const o = this.p.length / 3; for (const e of q) { this.p.push(e[0] ? b[0] : a[0], e[1] ? b[1] : a[1], e[2] ? b[2] : a[2]); this.n.push(...n); this.c.push(...c); this.k.push(kind); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  }
  make(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("tone", new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute("kind", new THREE.Float32BufferAttribute(this.k, 1)); g.setIndex(this.i); return g; }
}
function chunk(): THREE.BufferGeometry {
  const B = new Build(), y = LOW; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) & 0xffff) / 0x10000, mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
  // 길과 선. 길은 굽어야 하므로 잘게 나눈다
  for (let z = 0; z < LEN; z += 4) { B.box([-7.3, y - 0.3, z], [4, y, z + 4], [0.045, 0.047, 0.052], 2, "-x+x-z+z"); for (const [a, b] of [[4, 6.9], [-10.3, -7.3]]) { B.box([a, y - 0.3, z], [b, y + 0.15, z + 4], [0.16, 0.155, 0.15], 0, "-z+z"); B.box([a + (a > 0 ? 0 : 2.85), y, z], [a + (a > 0 ? 0.15 : 3), y + 0.16, z + 4], [0.26, 0.25, 0.24], 0, "-z+z"); } for (const x of [-1.98, -1.74]) B.box([x, y, z], [x + 0.11, y + 0.012, z + 4], [0.5, 0.34, 0.06], 2, "-x+x-z+z"); if (z % 8 === 0) for (const x of [1.78, -5.2]) B.box([x, y, z], [x + 0.11, y + 0.012, z + 2.4], [0.5, 0.5, 0.48], 2, "-x+x-z+z"); }
  const walls: RGB[] = [[0.2, 0.09, 0.065], [0.17, 0.155, 0.13], [0.11, 0.12, 0.14], [0.24, 0.2, 0.15], [0.13, 0.075, 0.06], [0.19, 0.19, 0.18]], warm: RGB = [0.95, 0.6, 0.26], pale: RGB = [0.62, 0.74, 0.9], signs: RGB[] = [[1.3, 0.16, 0.12], [0.1, 0.9, 0.85], [1.2, 0.7, 0.12], [0.3, 0.45, 1.4], [0.2, 1, 0.3]];
  for (const side of [1, -1]) for (let z = 0; z < LEN; ) {
    const w = Math.min(LEN - z, 9 + Math.floor(r() * 4) * 2), last = LEN - z - w < 8, W = last ? LEN - z : w, f = 2 + Math.floor(r() * 4), c = walls[Math.floor(r() * walls.length)], x0 = side > 0 ? 6.9 : -10.3, back = r() < 0.16, X = (a: number, b: number): [number, number] => (side > 0 ? [x0 + a, x0 + b] : [x0 - b, x0 - a]), q = (a: number, b: number, y0: number, y1: number, z0: number, z1: number, col: RGB, k = 0) => { const [p, o] = X(a, b); B.box([p, y + y0, z0], [o, y + y1, z1], col, k); };
    if (back) { q(0.3, 0.5, 0, 1.9, z, z + W, [0.05, 0.055, 0.06]); for (let i = 0; i <= W; i += 2.5) q(0.2, 0.55, 0, 2.1, z + i - 0.06, z + i + 0.06, [0.09, 0.09, 0.095]); z += W; continue; } // 빈터와 울타리
    const H = 3.9 + f * 3.1, e = 0.25 + Math.floor(r() * 2) * 0.35; q(0, 12, 0, H, z + 0.02, z + W - 0.02, c); q(-0.18, 0.1, H - 0.35, H + 0.3, z, z + W, mul(c, 1.5)); q(-0.12, 0.1, 3.6, 3.9, z, z + W, mul(c, 1.4));
    { const open = r() < 0.34, sign = signs[Math.floor(r() * signs.length)]; for (let i = 0.8; i + 2.4 < W; i += 3) { const door = Math.floor(i / 3) === 1; q(-0.05, 0.05, door ? 0 : 0.7, 2.9, z + i, z + i + (door ? 1.2 : 2.4), open ? mul(warm, 0.3 + 0.3 * r()) : [0.03, 0.036, 0.045], open ? 1 : 0); q(-0.09, 0.05, 2.9, 3.1, z + i - 0.1, z + i + 2.5, mul(c, 0.6)); if (!open && r() < 0.6) for (let j = 0; j < 7; j++) q(-0.08, 0.05, 0.3 + j * 0.37, 0.58 + j * 0.37, z + i, z + i + (door ? 1.2 : 2.4), [0.13, 0.135, 0.14]); } if (r() < 0.65) { const a = z + 1.4 + r() * (W - 5); q(-0.9, -0.75, 4.4, 5.3, a, a + 0.14, sign, 1); q(-1, -0.1, 4.3, 5.4, a + 0.03, a + 0.11, [0.05, 0.05, 0.055]); q(-0.95, -0.15, 4.45, 5.25, a, a + 0.14, mul(sign, 0.8), 1); } if (open) q(-0.9, 0.05, 3.1, 3.25, z + 0.6, z + W - 0.6, mul(signs[0], 0.14)); }
    for (let l = 0; l < f; l++) for (let i = 1 + e; i + 1.3 < W - 0.4; i += 2.5) { const on = r() < 0.2, y0 = 4.7 + l * 3.1, col: RGB = on ? mul(r() < 0.75 ? warm : pale, 0.35 + 0.6 * r()) : [0.035, 0.045, 0.062]; q(-0.03, 0.05, y0, y0 + 1.6, z + i, z + i + 1.2, col, on ? 1 : 0); q(-0.12, 0.05, y0 - 0.16, y0, z + i - 0.1, z + i + 1.3, mul(c, 1.35)); q(-0.05, 0.05, y0 + 0.75, y0 + 0.83, z + i, z + i + 1.2, mul(c, 0.7)); }
    z += W;
  }
  for (const [k, [x, o]] of POLES.entries()) for (let z = o; z < LEN; z += GAP) { const u = k ? 1 : -1, d: RGB = [0.06, 0.065, 0.07]; B.box([x - 0.16, y, z - 0.16], [x + 0.16, y + 0.55, z + 0.16], d); B.box([x - 0.07, y, z - 0.07], [x + 0.07, HIGH + 0.3, z + 0.07], d); B.box([Math.min(x, x + u * 1.3), HIGH + 0.2, z - 0.05], [Math.max(x, x + u * 1.3), HIGH + 0.3, z + 0.05], d); B.box([x + u * 1.1 - 0.3, HIGH + 0.06, z - 0.14], [x + u * 1.1 + 0.3, HIGH + 0.2, z + 0.14], [3, 2.3, 1.4], 1); }
  for (const z of [22, 58, 81]) { B.box([4.7, y, z], [5.2, y + 1.05, z + 0.5], [0.05, 0.08, 0.16]); B.box([-7.9, y, z + 9], [-7.65, y + 0.75, z + 9.25], [0.35, 0.05, 0.04]); }
  return B.make();
}
export class Street {
  readonly root = new THREE.Group(); private tiles: THREE.Group[] = []; private tail = new THREE.Group(); private gone: { g: THREE.Group; z: number; v: number; s: THREE.Sprite[] }[] = []; private lamps: THREE.Sprite[] = []; private lights: THREE.Sprite[] = []; private blue: THREE.Sprite[] = []; private d = 0; private v = 1; private back = 19; private glass: THREE.ShaderMaterial; private bend = 0;
  /** 지나가는 가로등이 창으로 들이비치는 정도와, 그 앞뒤 자리 */ pass = 0; at = 0; /** 뒤따르는 차의 경광등 */ readonly beacon = new THREE.Color();
  private constructor(private base: [number, number, number], private tex: THREE.Texture) {
    U.uBase.value.set(...base);
    this.glass = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uRain: { value: 0 }, uGlow: { value: new THREE.Color() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: "varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float uT, uRain; uniform vec3 uGlow; varying vec2 vQ; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4758.5); }
        void main() { float a = 0.05, b = 0.35; if (uRain > 0.5) {
          vec2 g = vQ * 46.0, c = floor(g), f = fract(g) - 0.5; float k = h(c), q = fract(uT * 0.07 + k * 9.0), r = (0.16 + 0.2 * h(c + 5.0)) * step(0.6, k) * (1.0 - q * q), w = length(f - (vec2(h(c + 1.7), h(c + 9.1)) - 0.5) * 0.5) - r; if (r > 0.05 && w < 0.0) { a = 0.42; b = f.y > 0.06 ? 1.5 : 0.25; }
          float x = floor(vQ.x * 20.0), z = h(vec2(x, 3.0)); if (z > 0.5) { float s = 0.1 + 0.22 * h(vec2(x, 8.0)), y = 1.55 - mod(uT * s + z * 7.0, 1.1), wob = sin(floor(vQ.y * 46.0) * 1.3 + x) * 0.16, l = abs(fract(vQ.x * 20.0) - 0.5 + wob), d = vQ.y - y; if (l < 0.17 && d > 0.0 && d < 0.035) { a = 0.5; b = 1.7; } else if (l < 0.11 && d >= 0.035 && d < 0.32) { a = 0.24 * (1.0 - d / 0.32); b = 0.9; } } }
          gl_FragColor = vec4((vec3(0.1, 0.115, 0.14) + uGlow) * b, a); }` });
  }
  static async make(base: [number, number, number], tex: THREE.Texture): Promise<Street> {
    const s = new Street(base, tex), g = chunk(), m = blocks(), [car, cop, tree] = await Promise.all(["car", "patrol", "tree"].map(loadModel)), mats = [car, cop, tree].map((q) => painted(textureOf(q))), geos = [car, cop, tree].map((q) => geometry(q)), one = (i: number, x: number, z: number, turn = 0, y = LOW) => { const o = new THREE.Mesh(geos[i], mats[i]); o.position.set(x, y, z); o.rotation.y = turn; o.frustumCulled = false; return o; };
    for (let i = 0; i < 3; i++) { const t = new THREE.Group(), q = new THREE.Mesh(g, m); q.frustumCulled = false; t.add(q, one(0, 3, 27), one(0, 2.95, 48.5), one(0, 3.05, 88), one(0, -6.3, 19, Math.PI), one(0, -6.35, 66, Math.PI), one(2, 5.9, 36.5, 0.5, LOW + 0.1), one(2, -9.2, 52, 2, LOW + 0.1), one(2, 5.9, 72, 1.2, LOW + 0.1)); s.tiles.push(t); s.root.add(t); }
    s.tail.add(one(1, 0, 0)); s.root.add(s.tail); for (let i = 0; i < 2; i++) { const o = new THREE.Group(); o.add(one(0, 0, 0, Math.PI)); s.root.add(o); s.gone.push({ g: o, z: 30 + i * 70, v: 21 + i * 4, s: [s.spot(0xff2a18), s.spot(0xff2a18)] }); }
    for (let i = 0; i < 8; i++) s.lamps.push(s.spot(0xffc27a)); for (let i = 0; i < 2; i++) { s.lights.push(s.spot(0xfff2dc)); s.blue.push(s.spot(i ? 0x3a6bff : 0xff2a22)); }
    for (const x of [1, -1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.58).translate(x * 0.515, 1.235, 2.005), s.glass); q.position.set(...base); q.renderOrder = 5; q.frustumCulled = false; s.root.add(q); }
    return s;
  }
  private spot(color: number): THREE.Sprite { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.renderOrder = 4; this.root.add(s); return s; }
  private seat(s: THREE.Sprite, x: number, y: number, z: number, size: number, k: number): void { s.visible = k > 0.01 && z > 1; s.position.set(this.base[0] + x + this.bend * z * z, this.base[1] + y, this.base[2] + z); s.scale.setScalar(size); (s.material as THREE.SpriteMaterial).opacity = Math.min(1, k); }
  /** 한낮의 거리인가 */ day = false;
  start(rain: boolean, seed: number, day = false): void { this.day = day; U.uDay.value = day ? 1 : 0;  this.d = 31 + (seed % 7) * GAP * 0.9; this.v = 1; this.back = 19; this.glass.uniforms.uRain.value = rain ? 1 : 0; U.uWet.value = rain ? 1 : 0; }
  /** slow: 달리는 정도 (1이 달림, 0이 섬). */
  step(dt: number, t: number, slow: number): void {
    const was = this.v; this.v = slow; const v = 13 * slow; this.d = (this.d + v * dt) % (LEN * 4); const d = this.d, stop = slow < 0.98 && slow < was + 1e-6 ? 1 : 0;
    this.bend = U.uBend.value = (Math.sin(t * 0.31 + 0.6) * 0.0016 + Math.sin(t * 0.13) * 0.001); U.uD.value = d; U.uBrake.value += (Math.max(stop, slow < 0.02 ? 1 : 0) - U.uBrake.value) * Math.min(1, dt * 12);
    this.tiles.forEach((g, i) => { g.position.z = (d % LEN) + (i - 1) * LEN; }); this.back += ((slow < 0.98 ? 9 : 17 + Math.sin(t * 0.5) * 3) - this.back) * Math.min(1, dt * 0.9); const z = this.back, x = Math.sin(t * 0.7) * 0.12; this.tail.position.set(x, Math.sin(t * 11) * 0.006 * slow, z);
    // 뒤따르는 순찰차: 소리 없이 경광등만 켜고 오다가, 다 오면 끈다
    const lit = slow > 0.9 ? 1 : 0, f = (t * 1.9) % 1, a = f < 0.5 ? (f * 8) % 1 < 0.55 ? 1 : 0.15 : 0, b = f >= 0.5 ? (f * 8) % 1 < 0.55 ? 1 : 0.15 : 0; U.uTail.value.set(x, z, 1, 0); this.beacon.setRGB(a * 1.1 + b * 0.05, a * 0.06 + b * 0.16, a * 0.05 + b * 1.3).multiplyScalar(lit); U.uBeacon.value.copy(this.beacon);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; this.seat(this.lights[i], x + s * 0.66, 0.0, z - 2.32, 1.15, 0.95); this.seat(this.blue[i], x + s * 0.3, 0.84, z - 0.05, 1.7, lit * (i ? b : a)); }
    for (const q of this.gone) { q.z += (v + q.v - 13 * 0.35) * dt; if (q.z > 190) { q.z = -30 - Math.random() * 60; } q.g.position.set(-3.7, 0, q.z); q.g.visible = q.z > 0; q.s.forEach((s, i) => this.seat(s, -3.7 + (i ? 0.62 : -0.62), 0.1, q.z - 2.3, 0.55, 0.85)); }
    let n = 0; for (const [k, [px, o]] of POLES.entries()) for (let i = -1; i < 3; i++) { const lz = ((o + d) % GAP) + i * GAP; this.seat(this.lamps[n++], px + (k ? 1.1 : -1.1), HIGH + 0.05, lz, 1.7 + lz * 0.012, this.day ? 0 : 0.8); }
    // 가로등 하나가 스물네 걸음마다 창으로 들이비친다
    const q = (d + 24 * 4 - 12) % 24; this.at = q; this.pass = Math.exp(-(((q - 4.5) / 3) ** 2)) * (0.15 + 0.85 * slow); if (this.day) this.pass = 1; const G = this.glass.uniforms; G.uT.value = t; (G.uGlow.value as THREE.Color).setRGB(0.5, 0.38, 0.24).multiplyScalar(this.pass).add(new THREE.Color().copy(this.beacon).multiplyScalar(0.16));
  }
}
