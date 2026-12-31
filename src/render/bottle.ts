// 속이 비치는 페트병: 투명한 겉, 두른 상표 띠, 기울여도 수평을 지키고 출렁이며 목으로 흘러 나가는 음료.
import * as THREE from "three";
import { FONT } from "../art/model/gunkit";
/** 옆모습 (센티미터: 반지름, 높이). 목은 뚜껑 밑으로 이어진다. */
const SIDE: [number, number][] = [[0, 0.25], [2.5, 0], [3.15, 0.35], [3.42, 1.1], [3.42, 4.1], [3.12, 4.7], [3.12, 5.1], [3.46, 5.3], [3.46, 12.7], [3.12, 12.95], [3.3, 13.5], [2.95, 14.4], [2.1, 15.6], [1.62, 16.3], [1.62, 18.1]];
const turn = (k: number, cap: boolean) => new THREE.LatheGeometry([...SIDE.map(([r, y]) => new THREE.Vector2(Math.max(0, r - k) * 0.01, (y + (y < 1 ? k : 0)) * 0.01)), ...(cap ? [new THREE.Vector2(0, 0.181)] : [])], 24);
/** 상표 띠의 그림: 초록 바탕에 노란 번개와 이름. 앞뒤에 하나씩. */
function band(): THREE.DataTexture {
  const W = 176, H = 58, px = new Uint8Array(W * H * 4), set = (x: number, y: number, c: number[]) => { if (x >= 0 && y >= 0 && x < W && y < H) px.set([c[0], c[1], c[2], 255], ((H - 1 - y) * W + x) * 4); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = ((x % 88) - 44) / 44, v = y / H, bolt = v > 0.52 && Math.abs(u + 0.02 - (v > 0.76 ? 0.1 : -0.06) - (0.76 - v) * 0.9) < 0.1; set(x, y, y < 3 || y > H - 4 ? [18, 92, 48] : y < 5 || y > H - 6 ? [236, 236, 230] : bolt ? [250, 214, 40] : (x + y) % 17 === 0 ? [36, 140, 74] : [28, 128, 66]); }
  for (const cx of [44, 132]) for (const [l, y0] of [["GATO", 9], ["RACE", 21]] as const) [...l].forEach((ch, i) => { const g = FONT[ch]; for (let r = 0; r < 5; r++) for (let q = 0; q < 3; q++) if ((+g[r] >> (2 - q)) & 1) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) set(cx - 15 + i * 8 + q * 2 + a, y0 + r * 2 + b, [244, 244, 240]); });
  const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
let shell: THREE.BufferGeometry | null = null, juice: THREE.BufferGeometry | null = null, wrap: THREE.BufferGeometry | null = null, label: THREE.DataTexture | null = null;
const HEAD = "varying vec3 vL, vN, vE; void main() { vL = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -v.xyz; gl_Position = projectionMatrix * v; }";
export class Bottle {
  readonly root = new THREE.Group(); private liq: THREE.ShaderMaterial; private inv = new THREE.Matrix4();
  constructor(color: readonly number[]) {
    shell ??= turn(0, false); juice ??= turn(0.14, true); wrap ??= new THREE.CylinderGeometry(0.03485, 0.03485, 0.072, 24, 1, true).rotateY(-Math.PI / 2).translate(0, 0.09, 0); label ??= band();
    // 음료: 빛이 비쳐 가장자리는 짙고 가운데는 환하다. 수면과 벽이 만나는 데는 밝은 테가 생긴다. 마시는 동안(uGulp) 공기 방울이 위로 오른다
    this.liq = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { uU: { value: new THREE.Vector3(0, 1, 0) }, uL: { value: 0.07 }, uC: { value: new THREE.Vector3(color[0] / 255, color[1] / 255, color[2] / 255) }, uT: { value: 0 }, uGulp: { value: 0 }, uWob: { value: 0 } }, vertexShader: HEAD,
      fragmentShader: `uniform vec3 uU, uC; uniform float uL, uT, uGulp, uWob; varying vec3 vL, vN, vE; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        void main() { vec3 q = vL - vec3(0.0, 0.088, 0.0), sx = normalize(cross(uU, vec3(0.31, 0.2, 0.93))), sz = cross(sx, uU); float a = dot(q, sx), b = dot(q, sz), wave = (sin(a * 150.0 + uT * 9.0) + sin(b * 130.0 - uT * 8.0)) * (0.0002 + 0.0016 * uWob), d = dot(q, uU); if (d > uL + wave) discard;
          vec3 e = normalize(vE), n = normalize(vN); if (!gl_FrontFacing) { float g = 0.5 + 0.5 * sin(a * 120.0 + uT * 5.0) * sin(b * 110.0 - uT * 4.0); gl_FragColor = vec4(mix(uC, vec3(1.0, 0.97, 0.9), 0.24 + 0.2 * g * (0.3 + uWob) + 0.45 * smoothstep(0.0035, 0.0, uL - d)), 0.94); return; }
          float f = abs(dot(n, e)), thick = f; vec3 c = mix(uC * uC * 0.62, uC * 1.12, pow(thick, 0.7)); c += uC * 0.22 * smoothstep(0.05, -0.08, d); c = mix(c, vec3(1.0, 0.98, 0.92), smoothstep(0.0028, 0.0004, uL + wave - d) * 0.6);
          if (uGulp > 0.01) { vec2 p = vec2(atan(q.z, q.x) * 3.2, d * 110.0 - uT * 13.0); for (int k = 0; k < 2; k++) { vec2 i = floor(p), g = fract(p) - 0.5; float r = h(i + float(k) * 7.0); if (r > 0.62) { float s = length((g - vec2(h(i + 2.0) - 0.5, h(i + 4.0) - 0.5) * 0.5) * vec2(0.7, 1.0)) / (0.1 + 0.2 * h(i + 6.0)); c = mix(c, vec3(1.0, 0.94, 0.8), smoothstep(1.0, 0.7, s) * (0.25 + 0.6 * smoothstep(0.4, 0.9, s)) * uGulp); } p = p * 1.6 + 5.0; } }
          float s = pow(max(0.0, dot(n, normalize(vec3(-0.35, 0.75, 0.55) + e))), 26.0); gl_FragColor = vec4(c + s * 0.4, 0.86 + 0.12 * (1.0 - f)); }` });
    const glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: HEAD, fragmentShader: "varying vec3 vL, vN, vE; void main() { vec3 n = normalize(vN), e = normalize(vE); float rib = 0.5 + 0.5 * sin(vL.y * 900.0), f = pow(1.0 - abs(dot(n, e)), 2.2), s = pow(max(0.0, dot(n, normalize(vec3(-0.4, 0.7, 0.6) + e))), 34.0), k = smoothstep(0.05, 0.0, abs(n.x + 0.6) - 0.035) * 0.34 + smoothstep(0.03, 0.0, abs(n.x - 0.72) - 0.02) * 0.2; float low = smoothstep(0.045, 0.012, vL.y) * rib * 0.07; gl_FragColor = vec4(vec3(0.88, 0.95, 0.99), 0.05 + f * 0.46 + s * 0.65 + k + low); }" });
    const paper = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tMap: { value: label } }, vertexShader: "varying vec2 q; varying vec3 vN, vE; void main() { q = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -v.xyz; gl_Position = projectionMatrix * v; }", fragmentShader: "uniform sampler2D tMap; varying vec2 q; varying vec3 vN, vE; void main() { vec3 n = normalize(vN), e = normalize(vE); if (!gl_FrontFacing) { gl_FragColor = vec4(vec3(0.62, 0.68, 0.64) * (0.55 + 0.35 * abs(dot(n, e))), 1.0); return; } vec3 c = texture2D(tMap, q).rgb * (0.62 + 0.34 * max(0.0, n.y * 0.3 + n.z * 0.7 - n.x * 0.2)); float s = pow(max(0.0, dot(n, normalize(vec3(-0.4, 0.7, 0.6) + e))), 30.0); gl_FragColor = vec4(c + s * 0.3, 1.0); }" });
    const a = new THREE.Mesh(juice, this.liq), b = new THREE.Mesh(shell, glass), c = new THREE.Mesh(wrap, paper); a.renderOrder = 8; b.renderOrder = 9; for (const m of [a, b, c]) m.frustumCulled = false; this.root.add(a, b, c); this.root.matrixAutoUpdate = false;
  }
  /** M은 병의 행렬, up은 그 좌표에서의 위쪽(출렁이면 기운다), left는 남은 양 0..1. */
  set(M: THREE.Matrix4, up: THREE.Vector3, left: number, dt = 0, gulp = 0, wob = 0): void { this.root.matrix.copy(M); this.root.matrixWorldNeedsUpdate = true; const u = this.liq.uniforms; u.uT.value += dt; u.uGulp.value = gulp; u.uWob.value = Math.min(1, wob); this.level(up.clone().transformDirection(this.inv.copy(M).invert()), left); }
  level(u: THREE.Vector3, left: number): void { const e = 0.088 * Math.abs(u.y) + 0.032 * Math.sqrt(Math.max(0, 1 - u.y * u.y)); (this.liq.uniforms.uU.value as THREE.Vector3).copy(u); this.liq.uniforms.uL.value = left <= 0.01 ? -9 : e * (left * 0.86 * 2 - 1); }
}
