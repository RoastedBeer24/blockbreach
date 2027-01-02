// 입은 것: 고른 방탄복, 헬멧, 탄창 주머니, 섬광탄만 그린다. 모델에는 모두 들어 있고, 입지 않은 것은 크기를 0으로 접는다.
import * as THREE from "three";
import { JOINTS, WEAR } from "../art/model/people";
import { like, type VestId, plated } from "../sim/arms";

/** 탄창 주머니의 모양을 빌려 오는 총. */
const pouchOf = (m: string): string => (m === "mp7" || m === "ump45" || m === "thompson" || m === "vector" ? "mp5a5" : m === "sawn" ? "r870" : m === "m590m" || m === "garand" || m === "x95" || m === "wasr10" || m === "aa12" || m === "minimi" || m === "pkm" ? "m4a1" : like(m));
export interface Worn { vest: VestId; helmet: boolean; /** 방탄 면갑 */ face?: boolean; /** 주무기: 탄창 주머니가 따라간다 */ main: string; bangs: number }
/** 이 뼈를 그리는가. */
export function wears(name: string, o: Worn): boolean {
  const v = o.vest; if (name === "plate") return plated(v); if (name === "soft") return v === name; if (name === "bare") return v === "none"; if (name === "helm") return o.helmet; if (name === "visor") return !!o.face; if (name === "hair") return !o.helmet;
  if (name.startsWith("p_")) return plated(v) && name === `p_${pouchOf(o.main)}`; if (name.startsWith("s_")) return !plated(v) && name === `s_${pouchOf(o.main)}`; if (name.startsWith("bang")) return +name[4] < o.bangs; return true;
}
const HOST = WEAR.map((b) => JOINTS.findIndex((j) => j.name === b.parent));
/** 뼈의 행렬을 채운다. hide는 가릴 뼈(앉아서 내려다볼 때의 윗몸). */
export function dress(out: THREE.Matrix4[], mats: THREE.Matrix4[], o: Worn, hide?: RegExp): void {
  out.forEach((q, i) => { const n = JOINTS.length, w = WEAR[i - n], j = i < n ? i : HOST[i - n]; if (hide?.test(JOINTS[j].name) || (w && !wears(w.name, o))) q.makeScale(0, 0, 0); else q.copy(mats[j]); });
}
/** 면갑의 투명한 판 (머리 뼈의 좌표). uC는 금이 간 정도, uL은 밝기. */
export function visorPane(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const g = new THREE.BoxGeometry(5.3 / 16, 3.9 / 16, 0.16 / 16).translate(0, 26.15 / 16, -3.52 / 16), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uL: { value: 1 }, uC: { value: 0 } }, vertexShader: "varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 q; uniform float uL, uC; void main(){ float s = smoothstep(0.07, 0.0, abs(q.x + q.y * 0.5 - 0.42) - 0.05) + 0.6 * smoothstep(0.03, 0.0, abs(q.x + q.y * 0.5 - 0.66) - 0.015); float k = 0.0; for (int i = 0; i < 9; i++) { float f = float(i), a = f * 0.7 + 0.3; vec2 d = q - vec2(0.38, 0.55), e = vec2(cos(a), sin(a)); k = max(k, step(abs(d.x * e.y - d.y * e.x), 0.006) * step(0.0, dot(d, e)) * step(length(d), 0.1 + 0.05 * mod(f * 3.0, 5.0))); } gl_FragColor = vec4(vec3(0.62, 0.72, 0.78) * uL, 0.10 + 0.2 * s + uC * (0.12 + 0.6 * k)); }" }));
  m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 4; return m;
}
/** 헬멧에 단 야간투시경: k는 내려 쓴 정도. */
export function goggle(B: THREE.Matrix4[], head: THREE.Matrix4, k: number): void {
  const u = 1 / 16; B[0].copy(head); B[1].multiplyMatrices(head, new THREE.Matrix4().makeTranslation(0, (29.5 - (1 - k) * 0.2) * u, (-3.9 + (1 - k) * 0.5) * u).multiply(new THREE.Matrix4().makeRotationX((1 - k) * 3.02)).multiply(new THREE.Matrix4().makeTranslation(0, -29.5 * u, 3.9 * u)));
}
