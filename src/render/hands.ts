// 눈앞의 손. 손목의 자리와 손가락이 향하는 쪽, 마디마다 굽은 정도를 받아 뼈의 행렬을 셈한다.
import * as THREE from "three";
import { FINGERS, HAND_BONES, type Finger } from "../art/model/gear";

const RAD = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** 손가락: [벌림, 첫 마디, 둘째, 셋째] (도). 엄지: [벌림, 들림, 비틀림, 둘째, 셋째]. */
export interface Curl { index: number[]; middle: number[]; ring: number[]; pinky: number[]; thumb: number[] }
/** 쥔 자리. at 손목(cm), f 손가락이 뻗는 쪽, p 손바닥이 보는 쪽. */
export interface Hold { at: number[]; f: number[]; p: number[]; c: Curl }
const fist = (a: number, b: number, c: number, s = 0): Pick<Curl, "middle" | "ring" | "pinky"> => ({ middle: [s, a, b, c], ring: [0, a + 3, b, c], pinky: [-s, a + 6, b, c] });
export const CURL = {
  /** 권총 손잡이: 검지는 방아쇠에 */ trigger: { index: [4, 26, 44, 20], ...fist(78, 88, 50), thumb: [12, 46, 0, -34, -8] } as Curl,
  /** 검지를 몸통 옆에 곧게 */ indexed: { index: [2, 4, 6, 4], ...fist(78, 88, 50), thumb: [12, 46, 0, -34, -8] } as Curl,
  /** 총열 덮개를 아래에서 감싼다 */ clamp: { index: [2, 62, 42, 26], ...fist(64, 44, 28, 1), thumb: [17, 30, 0, -8, -8] } as Curl,
  /** 두 손으로 쥔 권총의 왼손 */ cup: { index: [2, 70, 62, 34], ...fist(72, 66, 36), thumb: [14, -4, 60, 6, 4] } as Curl,
  /** 탄창 */ mag: { index: [3, 58, 52, 24], ...fist(62, 58, 26), thumb: [44, 30, -20, 10, 8] } as Curl,
  /** 집기 */ pinch: { index: [0, 48, 48, 22], middle: [0, 52, 50, 24], ring: [0, 66, 62, 30], pinky: [0, 72, 66, 34], thumb: [26, 44, 10, 12, 12] } as Curl,
  /** 엄지와 두 손가락 끝으로 집기: 엄지가 벌어지지 않고 마주 본다 */ tips: { index: [0, 46, 48, 22], middle: [1, 50, 50, 24], ring: [0, 70, 72, 34], pinky: [0, 76, 78, 38], thumb: [-4, 50, 0, 14, 12] } as Curl,
  /** 편 손바닥 */ flat: { index: [6, 8, 10, 6], middle: [1, 8, 10, 6], ring: [-3, 10, 12, 6], pinky: [-9, 14, 14, 8], thumb: [40, 8, 0, 6, 6] } as Curl,
  /** 탄창 바닥을 치는 손바닥: 엄지를 붙인다 */ slap: { index: [3, 12, 14, 8], middle: [1, 12, 14, 8], ring: [-1, 14, 16, 8], pinky: [-4, 18, 18, 10], thumb: [6, 18, 0, 14, 12] } as Curl,
  /** 걸쇠에 건 손 */ hook: { index: [0, 50, 74, 40], ...fist(54, 78, 42), thumb: [34, 34, 0, 24, 16] } as Curl,
  /** 주먹 */ fist: { index: [0, 84, 92, 56], ...fist(84, 92, 56), thumb: [30, 62, 20, 40, 30] } as Curl,
};
/** 쥔 자리를 행렬로. */
export function wrist(h: Pick<Hold, "at" | "f" | "p">): THREE.Matrix4 {
  const F = V(...(h.f as [number, number, number])).normalize(), P = V(...(h.p as [number, number, number])); P.addScaledVector(F, -P.dot(F)).normalize(); const Z = F.clone().negate(), Y = P.clone().negate(), X = V().crossVectors(Y, Z);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(h.at[0] * 0.01, h.at[1] * 0.01, h.at[2] * 0.01);
}
export const mixCurl = (a: Curl, b: Curl, k: number): Curl => { const o = {} as Curl; for (const f of Object.keys(a) as Finger[]) o[f] = a[f].map((v, i) => v + (b[f][i] - v) * k); return o; };
const at = new Map(HAND_BONES.map((b, i) => [b.name, { i, p: b.pivot }]));
/** 팔뚝이 내려가는 기울기의 한계와, 손목이 편하게 꺾이는 각과 끝까지 꺾인 각 (라디안) */
const LOW = -0.42, SOFT = 28 * RAD, HARD = 60 * RAD;
/** 손목에서 팔꿈치까지, 팔꿈치에서 어깨까지 (미터). 실제 사람의 길이다 */
const FORE = 0.28, UPPER = 0.31;
const E = new THREE.Euler(), T = new THREE.Matrix4(), R = new THREE.Matrix4();
/** 손 하나의 뼈를 놓는다. elbow는 팔꿈치의 자리(미터). */
export function layHand(out: THREE.Matrix4[], side: "R" | "L", palm: THREE.Matrix4, c: Curl, elbow: THREE.Vector3): void {
  const m = side === "R" ? 1 : -1; out[at.get(`palm${side}`)!.i].copy(palm);
  for (const f of Object.keys(FINGERS) as Finger[]) {
    const q = FINGERS[f], J = palm.clone(), y = f === "thumb" ? -0.5 : 0, k = c[f]; J.multiply(T.makeTranslation(q.x * m * 0.01, y * 0.01, q.z * 0.01));
    if (f === "thumb") J.multiply(R.makeRotationFromEuler(E.set(-k[1] * RAD, k[0] * m * RAD, -k[2] * m * RAD, "YXZ"))); else J.multiply(R.makeRotationFromEuler(E.set(-k[1] * RAD, k[0] * m * RAD, 0, "YXZ")));
    for (let i = 0; i < 3; i++) { if (i) J.multiply(T.makeTranslation(0, 0, -q.len[i - 1] * 0.01)).multiply(R.makeRotationX(-k[(f === "thumb" ? 2 : 1) + i] * RAD)); const b = at.get(`${f}${i + 1}${side}`)!; out[b.i].copy(J).multiply(T.makeTranslation(-b.p[0] * 0.01, -b.p[1] * 0.01, -b.p[2] * 0.01)); }
  }
  // 팔뚝과 위팔: elbow는 동작마다 적은 어깨 쪽의 자리로, 눈 아래의 진짜 어깨를 그쪽으로 조금 옮긴다. 가까우면 팔꿈치를 아래로 굽히고, 손이 더 멀면 팔을 늘이지 않고 어깨가 따라 나간다 (화면 밖이라 보이지 않는다)
  const w = V().setFromMatrixPosition(palm), far = V(m * 0.2, -0.3, -0.09).lerp(elbow, 0.2).sub(w), d = Math.max(0.01, far.length()), dir = far.divideScalar(d), F = FORE, U = UPPER, D = Math.min(d, FORE + UPPER - 0.012), sh = w.clone().addScaledVector(dir, D), up = V(0, 1, 0).transformDirection(palm); up.y += 0.35;
  const bend = Math.acos(Math.max(-1, Math.min(1, (F * F + D * D - U * U) / (2 * F * D)))), pole = V(m * 0.42, -1, 0.1); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const Z = dir.clone().multiplyScalar(Math.cos(bend)).addScaledVector(pole, Math.sin(bend)).normalize();
  // 손목은 사람만큼만 꺾인다. 더 꺾일 자리면 팔뚝을 손등 쪽으로 돌리고, 팔꿈치와 어깨가 따라간다
  { const back = V().setFromMatrixColumn(palm, 2).normalize(), c0 = Math.max(-1, Math.min(1, back.dot(Z))), a = Math.acos(c0); if (a > SOFT) { const b = SOFT + (HARD - SOFT) * (1 - Math.exp(-(a - SOFT) / (HARD - SOFT))), side = Z.clone().addScaledVector(back, -c0); if (side.lengthSq() > 1e-8) { side.normalize(); Z.copy(back).multiplyScalar(Math.cos(b)).addScaledVector(side, Math.sin(b)); } } }
  // 손목보다 먼저인 것: 팔은 늘 화면 아래에서 올라온다. 옆이나 위에서 나오면 떠 보인다
  if (Z.y > LOW) { Z.y = LOW + (Z.y - LOW) * 0.2; Z.normalize(); }
  const joint = w.clone().addScaledVector(Z, F);
  const lay = (name: string, at0: THREE.Vector3, z: THREE.Vector3) => { const X = V().crossVectors(up, z).normalize(), Y = V().crossVectors(z, X); out[at.get(name)!.i].makeBasis(X, Y, z).setPosition(at0); }; lay(`fore${side}`, w, Z); lay(`upper${side}`, joint, sh.sub(joint).normalize());
}
