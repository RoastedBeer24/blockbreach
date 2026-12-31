// 속이 비치는 페트병: 투명한 겉과, 마신 만큼 줄고 기울여도 수평을 지키는 음료.
import * as THREE from "three";
/** 옆모습 (센티미터: 반지름, 높이). 목은 뚜껑 밑으로 이어진다. */
const SIDE: [number, number][] = [[0, 0.25], [2.5, 0], [3.15, 0.35], [3.42, 1.1], [3.42, 4.1], [3.12, 4.7], [3.12, 5.1], [3.46, 5.3], [3.46, 12.7], [3.12, 12.95], [3.3, 13.5], [2.95, 14.4], [2.1, 15.6], [1.62, 16.3], [1.62, 18.1]];
const turn = (k: number, cap: boolean) => new THREE.LatheGeometry([...SIDE.map(([r, y]) => new THREE.Vector2(Math.max(0, r - k) * 0.01, (y + (y < 1 ? k : 0)) * 0.01)), ...(cap ? [new THREE.Vector2(0, 0.181)] : [])], 20);
let shell: THREE.BufferGeometry | null = null, juice: THREE.BufferGeometry | null = null;
export class Bottle {
  readonly root = new THREE.Group(); private liq: THREE.ShaderMaterial; private inv = new THREE.Matrix4();
  /** view면 카메라의 좌표에 그린다 (눈앞의 손). */
  constructor(color: readonly number[]) {
    shell ??= turn(0, false); juice ??= turn(0.16, true);
    this.liq = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uU: { value: new THREE.Vector3(0, 1, 0) }, uL: { value: 0.07 }, uC: { value: new THREE.Vector3(color[0] / 255, color[1] / 255, color[2] / 255) } },
      vertexShader: "varying vec3 vL, vN, vE; void main() { vL = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -v.xyz; gl_Position = projectionMatrix * v; }",
      fragmentShader: "uniform vec3 uU, uC; uniform float uL; varying vec3 vL, vN, vE; void main() { float d = dot(vL - vec3(0.0, 0.088, 0.0), uU); if (d > uL) discard; if (!gl_FrontFacing) { gl_FragColor = vec4(mix(uC, vec3(1.0), 0.32), 1.0); return; } vec3 n = normalize(vN), e = normalize(vE); float f = pow(1.0 - abs(dot(n, e)), 2.0), edge = smoothstep(0.004, 0.0, uL - d); gl_FragColor = vec4(uC * (0.62 + 0.3 * abs(n.x + n.y)) + f * 0.12 + edge * 0.25, 1.0); }" });
    const glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: "varying vec3 vN, vE; varying float vY; void main() { vY = position.y; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -v.xyz; gl_Position = projectionMatrix * v; }", fragmentShader: "varying vec3 vN, vE; varying float vY; void main() { vec3 n = normalize(vN), e = normalize(vE); float f = pow(1.0 - abs(dot(n, e)), 2.0), s = pow(max(0.0, dot(n, normalize(vec3(-0.4, 0.7, 0.6) + e))), 30.0), k = smoothstep(0.06, 0.0, abs(n.x + 0.55) - 0.05) * 0.3; gl_FragColor = vec4(vec3(0.86, 0.93, 0.98), 0.1 + f * 0.42 + s * 0.6 + k); }" });
    const a = new THREE.Mesh(juice, this.liq), b = new THREE.Mesh(shell, glass); b.renderOrder = 9; a.frustumCulled = b.frustumCulled = false; this.root.add(a, b); this.root.matrixAutoUpdate = false;
  }
  /** M은 병의 행렬, up은 그 좌표에서의 위쪽, left는 남은 양 0..1. */
  set(M: THREE.Matrix4, up: THREE.Vector3, left: number): void { this.root.matrix.copy(M); this.root.matrixWorldNeedsUpdate = true; this.level(up.clone().transformDirection(this.inv.copy(M).invert()), left); }
  level(u: THREE.Vector3, left: number): void { const e = 0.088 * Math.abs(u.y) + 0.031 * Math.sqrt(Math.max(0, 1 - u.y * u.y)); (this.liq.uniforms.uU.value as THREE.Vector3).copy(u); this.liq.uniforms.uL.value = left <= 0.01 ? -9 : e * (left * 0.86 * 2 - 1); }
}
