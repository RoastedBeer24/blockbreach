// 사람의 동작. 뼈를 직접 움직인다: 발은 디딘 자리에서 거꾸로 셈하고, 두 손은 총을 쥔 자리를 따라간다.
import * as THREE from "three";
import { JOINTS } from "../art/model/people";
import { POINTS } from "../art/model/guns";
import { GUNS, type GunId } from "../sim/arms";
import { clamp, damp, lerp, wrap } from "../sim/math";
import { buttArc } from "./fit";
import { COUNT, P as J } from "../sim/ragdoll";
import { gripAt, inward, leapLen, overAt, overFoot, overQ, railAt } from "../sim/rope";
import { facing, holdAt, type Perch } from "../sim/ladder";
import { live } from "../sim/shock";
import { tuck } from "../sim/tools";
import type { Actor } from "../sim/world";

const U = 1 / 16, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), DOWN = V(0, -1, 0);
/** 긴 총을 겨눌 때 몸통을 트는 각. 왼어깨가 앞으로 나온다. */
const BLADE = 0.42;
const THIGH = 6.4 * U, SHIN = 6.2 * U, ARM = 4.6 * U, FORE = 5.6 * U, SHOULDER = V(3.9 * U, 7.2 * U, 0.2 * U);
export class Rig {
  readonly root = new THREE.Object3D(); private b: Record<string, THREE.Object3D> = {}; private at: THREE.Vector3[]; readonly mats: THREE.Matrix4[]; readonly gun = new THREE.Matrix4(); gunOn = false; readonly head = V();
  private s = { crouch: 0, kneel: 0, hands: 0, cuff: 0, cower: 0, ready: 0, run: 0, amp: 0, fall: 0, stun: 0, ache: 0, grab: 0, held: 0, blade: 0, down: 0, feed: 0, cant: 0, sit: 0, sip: 0, mend: 0, dx: 0, dz: -1, y: 0, first: true, roll: 0, by: 0, from: 0, to: 0, step: 0, px: 0, pz: 0, lx: 0, lz: 0, look: 0, /** 걸음의 때. 지나온 길을 조금씩 더한다: 온 길을 지금의 보폭으로 나누면 빠르기가 바뀔 때마다 발이 튄다 */ ph: 0, dist: 0, hit: 0, near: 0, port: 0, shock: 0, lie: 0, go: 0, stoop: 0, load: 0, idle: 0, hy: 0.872 }; private ft = [0, 1].map(() => ({ x: 0, y: 0, z: 0, k: 1, /** 앞 장면의 자리 (몸의 좌표)와 거기서 이어 오는 어긋남 */ lx: 0, ly: 0.09, lz: 0, ex: 0, ey: 0, ez: 0, on: -1 }));
  /** 사람을 메거나 드는 중: 잡을 자리들(무릎 둘, 엉덩이 둘, 세계)과 굽힌 정도. hold는 아직 잡으려고 숙이는 중 */ load: { at: THREE.Vector3[]; stoop: number; hold: boolean } | null = null;
  constructor() {
    this.at = JOINTS.map((j) => V(...j.pivot).multiplyScalar(U));
    JOINTS.forEach((j, i) => { const o = new THREE.Object3D(); o.rotation.order = "YXZ"; o.position.copy(this.at[i]); if (j.parent) o.position.sub(this.at[JOINTS.findIndex((q) => q.name === j.parent)]); (j.parent ? this.b[j.parent] : this.root).add(o); this.b[j.name] = o; });
    this.mats = JOINTS.map(() => new THREE.Matrix4());
  }
  private leg(side: "R" | "L", hipY: number, x: number, y: number, z: number, toe = 0): void {
    // 엉덩이에서 발목까지. 무릎은 앞(-Z)으로 굽는다
    const sx = side === "R" ? 1 : -1, hx = 1.75 * U * sx, dx = x - hx, dy = y - hipY, h = Math.min(Math.hypot(dy, z), THIGH + SHIN - 0.004), a = Math.atan2(-z, -dy), c = (THIGH * THIGH + h * h - SHIN * SHIN) / (2 * THIGH * h), k = Math.acos(clamp(c, -1, 1)), e = Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - h * h) / (2 * THIGH * SHIN), -1, 1));
    this.b[`leg${side}`].rotation.set(a + k, 0, clamp(dx / Math.max(0.3, h), -0.6, 0.6)); this.b[`shin${side}`].rotation.set(-(Math.PI - e), 0, 0); this.b[`foot${side}`].rotation.set(-(a + k) + (Math.PI - e) + toe, 0, 0);
  }
  /** 줄에서 벽을 디딘 두 발 (세계의 자리). 디딘 발은 그 자리에 붙어 있고, 몸이 지나가면 하나씩 떼어 옮긴다 */ private feet: { x: number; y: number; d: number; fx: number; fy: number; t: number }[] | null = null; private lean = 0; private give = 0; private giveV = 0; private flew = false; private hipAt = V();
  /** 줄에 매달린 몸. 엉덩이를 줄에 걸고 뒤로 기대 벽을 딛는다. */
  private hangOn(a: Actor, x: number, y: number, z: number, dt: number): void {
    const r = a.rope!, A = r.a, o = A.out, S = a.size, by = this.s.by, hip = this.b.hips, over = r.s === "over" || r.s === "back", q = overQ(r), seg = (k: number, p: number, e: number) => { const u = clamp((k - p) / (e - p)); return u * u * (3 - 2 * u); }, k = r.s === "in" ? clamp(r.t / leapLen(r.pow)) : 0;
    // 몸이 벽에 닿을 때 무릎이 받아 준다
    if (r.s === "hang" && r.off > 0.05) this.flew = true; else if (this.flew) { this.flew = false; if (r.s === "hang") this.giveV = 1.5; } this.giveV += (-this.give * 120 - this.giveV * 13) * dt; this.give = clamp(this.give + this.giveV * dt, -0.05, 0.16);
    const lean = over ? 0.42 * seg(q, 0.74, 1) : r.s === "hang" ? 0.42 + Math.min(0.14, r.off * 0.3) - Math.max(0, r.pow) * 0.1 : 0.34 + 0.08 * (1 - seg(k, 0, 0.1)) + 0.42 * seg(k, 0.3, 0.56) - 1.0 * seg(k, 0.78, 0.96); this.lean = lean;
    this.root.rotation.set(lean, by, 0, "YXZ"); const H = V(x, y + 0.86 * S, z - o * this.give); this.hipAt.copy(H); this.root.position.copy(H).sub(V(0, 0.86 * S, 0).applyEuler(this.root.rotation)); hip.position.set(0, 0.86, 0); hip.rotation.set(0, 0, 0);
    const inv = Q().setFromEuler(this.root.rotation).invert(), D = (z - A.wall) * o, F = inward(A), cs = Math.cos(by), sn = Math.sin(by), rest = y + 0.5;
    if (!this.feet) this.feet = [1, -1].map((g) => ({ x: x + o * g * 0.16, y: rest, d: 0.1, fx: 0, fy: 0, t: 1 }));
    this.feet.forEach((f, i) => {
      const g = i ? -1 : 1, other = this.feet![1 - i]; let fx: number, fy: number, fd: number, toe = 1.2 - lean; void F;
      if (over) { const lead = g === -r.turn, u = overFoot(q, lead, { d: D, h: y - A.top }), fl = seg(q, 0.76, 0.94), sx = cs * g * 0.13 - sn * u.ahead, walk = q < 0.2 ? Math.max(0, Math.sin(q * 62 + (lead ? 0 : Math.PI))) * 0.05 : 0; fx = x + sx * (1 - fl) + o * g * 0.16 * fl; fy = A.top + u.h + walk; fd = u.d + (q < 0.2 ? 0 : 0); toe = (1.2 - lean) * fl + 0.25 * Math.sin(clamp((q - 0.2) / 0.6) * Math.PI) * (1 - fl); f.x = fx; f.y = fy; f.d = fd; f.t = 1; }
      else if (r.s === "hang") {
        const wx = x + o * g * 0.16, wy = rest + Math.sin(a.id * 3 + i * 2) * 0.03;
        if (r.off > 0.03) { const e = 1 - Math.exp(-12 * dt); f.x += (wx - f.x) * e; f.y += (wy - 0.1 - f.y) * e; f.d = 0.1 + r.off * (i ? 0.72 : 0.9); f.t = 1; f.fy = 99; }
        else { if (f.fy === 99) { f.fy = f.y; f.d = 0.1; } if (f.t >= 1 && (Math.abs(f.y - wy) > 0.16 || Math.abs(f.x - wx) > 0.14) && (other.t >= 1 || Math.abs(f.y - wy) > 0.34)) { f.t = 0; f.fx = f.x; f.fy = f.y; }
          if (f.t < 1) { f.t = Math.min(1, f.t + dt / 0.18); const u = f.t * f.t * (3 - 2 * f.t); f.x = f.fx + (wx + clamp(r.vl * 0.12, -0.14, 0.14) - f.fx) * u; f.y = f.fy + (wy + clamp(r.vy * 0.11, -0.2, 0.16) - f.fy) * u; f.d = 0.1 + Math.sin(f.t * Math.PI) * 0.12; } }
        fx = f.x; fy = f.y; fd = f.d;
      } else { // 벽을 차고, 무릎을 모았다가, 두 발을 뻗어 창을 깨고, 내려선다
        const push = seg(k, 0.1, 0.24), tuck = seg(k, 0.24, 0.4), out = seg(k, 0.42, 0.56), land = seg(k, 0.76, 0.93), mid = (p: number, u: number, v: number, w: number) => p + (u - p) * tuck + (v - (p + (u - p) * tuck)) * out + (w - (v * out + (p + (u - p) * tuck) * (1 - out))) * land;
        const f0 = mid(0.68, 0.36, 0.73 - (i ? 0.05 : 0), g > 0 ? 0.3 : -0.1), v0 = mid(-0.34, -0.3, -0.14 - (i ? 0.07 : 0), (r.to!.y + 0.09 - (y + 0.86 * S)) / S); fx = f.x + (x + o * g * 0.13 - f.x) * push; fy = f.y + (H.y + v0 * S - f.y) * push; fd = f.d + (D - f0 * S - f.d) * push; toe = (1.2 - lean) * (1 - land) + land * -lean;
      }
      const p = V(fx, fy, A.wall + o * fd).sub(this.root.position).applyQuaternion(inv).divideScalar(S); this.leg(g > 0 ? "R" : "L", 0.86, p.x, p.y, p.z, toe);
    });
  }
  /** 발을 얹은 사다리 (stage.ts가 알려 준다) */ perch: Perch | null = null;
  /** 사다리에 오른 몸: 두 발이 단을 번갈아 딛는다. 몸은 사다리 쪽으로 조금 숙인다. */
  private stepOn(a: Actor, x: number, y: number, z: number): void {
    const p = this.perch!, S = a.size, lean = -0.1, hip = this.b.hips, sw = (holdAt(p, y, 1).foot.y - holdAt(p, y, -1).foot.y) * 0.12; this.root.rotation.set(lean, this.s.by, sw, "YXZ"); const H = V(x, y + 0.9 * S, z); this.root.position.copy(H).sub(V(0, 0.86 * S, 0).applyEuler(this.root.rotation)); hip.position.set(0, 0.86, 0); hip.rotation.set(0, 0, 0); const inv = Q().setFromEuler(this.root.rotation).invert();
    for (const g of [1, -1] as const) { const f = holdAt(p, y, g).foot, q = V(f.x, f.y + 0.09 * S, f.z).sub(this.root.position).applyQuaternion(inv).divideScalar(S); this.leg(g > 0 ? "R" : "L", 0.86, q.x, q.y, q.z, -lean - 0.1); }
  }
  /** 허리와 난간 사이의 줄 위, 손이 닿는 자리. */
  private ropeHand(a: Actor): THREE.Vector3 { const r = a.rope!, A = r.a, e = V(A.x + r.lat * 0.97, A.top + 0.925, A.wall + A.out * 0.03), w = this.hipAt.clone().add(V(0, 0.06, -A.out * 0.16)); return w.add(e.sub(w).normalize().multiplyScalar(0.5)); }
  private tmp = { a: V(), b: V(), c: V(), d: V(), q: Q(), r: Q(), m: new THREE.Matrix4() };
  /** 손을 target(가슴 뼈의 좌표)으로 뻗는다. pole은 팔꿈치가 향하는 쪽. */
  private arm(side: "R" | "L", target: THREE.Vector3, pole: THREE.Vector3): void {
    const { a, b, c, d, q, r } = this.tmp, S = a.copy(SHOULDER); if (side === "L") S.x *= -1; b.copy(target).sub(S); const L = Math.min(b.length(), ARM + FORE - 0.003); b.normalize();
    const cos = clamp((ARM * ARM + L * L - FORE * FORE) / (2 * ARM * L), -1, 1), sin = Math.sqrt(1 - cos * cos); c.copy(pole).addScaledVector(b, -pole.dot(b)).normalize();
    d.copy(b).multiplyScalar(cos).addScaledVector(c, sin); q.setFromUnitVectors(DOWN, d); this.b[`arm${side}`].quaternion.copy(q);
    const elbow = d.multiplyScalar(ARM), f = c.copy(b).multiplyScalar(L).sub(elbow).normalize(); r.copy(q).invert(); f.applyQuaternion(r); this.b[`fore${side}`].quaternion.setFromUnitVectors(DOWN, f);
  }
  /** 수갑을 채우는 정도 0..1: 오른손, 왼손 차례로 등 뒤로 돌아간다 */ bind = 0; /** 붕대를 감는 중 */ mend = false; private rise = 0;
  /** 몸에서 총구까지 벽이 있는가: 파묻히는 길이 (미터) */ probe: ((a: Actor, muzzle: THREE.Vector3) => number) | null = null;
  sipping = false; /** 두 손이 뻗는 곳 (세계의 좌표)과 뻗은 정도 */ want: { L: THREE.Vector3 | null; R: THREE.Vector3 | null; l: number; r: number } | null = null; /** 탄창이 총에서 빠져 있다 */ out = false; /** 빠진 탄창을 왼손에 쥐고 있다 */ inHand = false; /** 그 탄창의 행렬 */ readonly box = new THREE.Matrix4();
  /** 멜빵에 걸린 총. */
  /** 왼손이 잡은 방패 손잡이 (세계의 자리)와 든 정도 */ brace: { p: THREE.Vector3; k: number } | null = null;
  hang(): THREE.Matrix4 { const s = Math.sin(this.root.position.x * 3.1 + this.root.position.z * 2.7) * 0.05 * this.s.amp; return new THREE.Matrix4().compose(V(0.06, 0.3, -0.3), Q().setFromEuler(new THREE.Euler(-1.36 + s, 0.16, -1.42 + s, "YXZ")), V(1, 1, 1)).premultiply(this.b.spine.matrixWorld); }
  /** 장전하는 왼손의 자리 (가슴 뼈의 좌표). 탄창을 뽑아 가슴의 주머니로 가져가고, 새것을 꺼내 물린다. G는 총의 행렬. */
  private feed(R: number, mag: readonly number[], one: boolean, G: THREE.Matrix4): THREE.Vector3 {
    const at = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(G), m = V(mag[0] * 0.01, mag[1] * 0.01 - 0.05, mag[2] * 0.01), on = at(m.x, m.y, m.z), low = at(m.x - 0.03, m.y - 0.15, m.z + 0.03), pouch = one && mag[2] < 0 ? at(-0.05, 0.03, -0.14) : V(-0.12, 0.17, -0.3), port = at(0, -0.05, mag[2] * 0.01 - 0.01), K: [number, THREE.Vector3][] = one ? [[0, port], [0.28, pouch], [0.4, pouch], [0.7, port], [0.86, at(0, -0.02, mag[2] * 0.01 - 0.05)], [1, port]] : [[0, at(m.x, 0.02, -0.3)], [0.14, on], [0.2, on], [0.3, low], [0.42, pouch], [0.52, pouch], [0.66, low], [0.75, on], [0.8, on], [0.88, at(-0.06, 0.05, -0.06)], [1, at(m.x, 0.02, -0.3)]];
    let i = 0; while (i < K.length - 2 && K[i + 1][0] < R) i++; const k = clamp((R - K[i][0]) / (K[i + 1][0] - K[i][0])), p = K[i][1].clone().lerp(K[i + 1][1], k * k * (3 - 2 * k));
    this.out = !one && R > 0.2 && R < 0.75; this.inHand = this.out && (R < 0.4 || R > 0.54); if (this.inHand) { const o = V(0, 0, 0).applyMatrix4(G), t = p.clone().sub(on); void o; this.box.makeTranslation(t.x, t.y, t.z).multiply(G); } return p;
  }
  /** 아픈 자리 (가슴 뼈의 좌표). */
  private sore(a: Actor, sx: number): THREE.Vector3 { const z = a.painZone; return z === "head" ? V(sx * 0.12, 0.72, -0.16) : z === "arm" ? V(0.2 + sx * 0.05, 0.2, -0.16) : z === "belly" ? V(sx * 0.07, 0.03, -0.2) : z === "leg" ? V(0.1 + sx * 0.08, -0.22, -0.28) : V(sx * 0.07, 0.3, -0.2); }
  /** 든 것이나 매달린 꼴이 바뀔 때: 앞 모습에서 새 모습으로 짧게 잇는다 */ private mode = ""; private mix = 0; private was: THREE.Matrix4[] = []; private wasAt = V(); private spot: [number, number, number] = [0, 0, 0];
  private from: THREE.Matrix4[] = []; private lay = 0;
  /** 쓰러진 몸: 관절의 자리에서 뼈마다의 방향을 거꾸로 셈한다. 처음 잠깐은 서 있던 모습에서 이어 간다. */
  private limp(a: Actor, dt: number): void {
    const p = a.rag!.p, g = (i: number) => V(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), S = a.size, mid = (x: THREE.Vector3, y: THREE.Vector3) => x.clone().add(y).multiplyScalar(0.5); void COUNT;
    if (!this.lay) this.from = this.mats.map((m) => m.clone()); this.lay = Math.min(1, this.lay + dt / 0.16); const k = this.lay * this.lay * (3 - 2 * this.lay);
    const sR = g(J.shR), sL = g(J.shL), hR = g(J.hiR), hL = g(J.hiL), hd = g(J.head), sm = mid(sR, sL), hm = mid(hR, hL), up = sm.clone().sub(hm).normalize(), ref = V(), M = (n: string, at: THREE.Vector3, y: THREE.Vector3, x0: THREE.Vector3) => {
      const i = JOINTS.findIndex((j) => j.name === n), Y = y.clone().normalize(), Z = V().crossVectors(x0, Y); if (Z.lengthSq() < 1e-5) Z.copy(ref); Z.normalize(); const X = V().crossVectors(Y, Z), m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(at); m.scale(V(S, S, S)); m.multiply(new THREE.Matrix4().makeTranslation(-this.at[i].x, -this.at[i].y, -this.at[i].z)); const o = this.mats[i]; if (k >= 1 || !this.from[i]) o.copy(m); else for (let q = 0; q < 16; q++) o.elements[q] = this.from[i].elements[q] + (m.elements[q] - this.from[i].elements[q]) * k; return m;
    };
    const rs = sR.clone().sub(sL).normalize(), rh = hR.clone().sub(hL).normalize(); ref.crossVectors(rs, up).normalize(); const HM = M("hips", hm.clone().addScaledVector(up, (0.4 / 16) * S), up, rh); const SM = M("spine", hm.clone().addScaledVector(up, (1.4 / 16) * S), up, rs); const nk = this.at[JOINTS.findIndex((j) => j.name === "head")].clone().applyMatrix4(SM), on = (n: string, m: THREE.Matrix4) => this.at[JOINTS.findIndex((j) => j.name === n)].clone().applyMatrix4(m), to = (a: THREE.Vector3, b: THREE.Vector3, L: number) => a.clone().addScaledVector(b.clone().sub(a).normalize(), L * S); // 뼈의 길이는 늘 같다: 관절이 벌어져도 팔다리가 늘어나지 않는다
    M("head", nk, hd.clone().sub(nk), rs);
    for (const [q, sh, el, ha] of [["R", J.shR, J.elR, J.haR], ["L", J.shL, J.elL, J.haL]] as const) { const A = on(`arm${q}`, SM), B = to(A, g(el), 4.6 / 16), C = to(B, g(ha), 4.2 / 16), u = A.clone().sub(B), v = B.clone().sub(C); M(`arm${q}`, A, u, rs); M(`fore${q}`, B, v, rs); M(`hand${q}`, C, v, rs); }
    for (const [q, h, kn, ft] of [["R", J.hiR, J.knR, J.ftR], ["L", J.hiL, J.knL, J.ftL]] as const) { const A = on(`leg${q}`, HM), B = to(A, g(kn), THIGH), C = to(B, g(ft), SHIN), v = B.clone().sub(C); M(`leg${q}`, A, A.clone().sub(B), rh); M(`shin${q}`, B, v, rh); M(`foot${q}`, C, v, rh); }
    this.gunOn = false; this.head.copy(hd);
  }
  /** 손목의 자리 (세계). 서 있든 쓰러졌든 그려진 뼈에서 읽는다. */
  hand(sd: "R" | "L"): THREE.Vector3 { return this.joint(`hand${sd}`); }
  joint(n: string): THREE.Vector3 { const i = JOINTS.findIndex((j) => j.name === n); return this.at[i].clone().applyMatrix4(this.mats[i]); }
  /** 왼팔에 감은 지혈대의 자리: 팔뚝의 가운데. */
  band(out: THREE.Matrix4): void { const h = this.joint("handL"), e = this.joint("foreL"), z = e.clone().sub(h).normalize(), x = V().crossVectors(V(0, 1, 0), z).normalize(), y = V().crossVectors(z, x); out.makeBasis(x, y, z).setPosition(h.lerp(e, 0.5)); out.scale(V(1.75, 1.75, 1.3)); }
  /** 수갑이 걸리는 자리: 등 뒤의 두 손목 사이. */
  wrists(out: THREE.Matrix4): void { const p = this.hand("R"), q = this.hand("L"), z = q.clone().sub(p).normalize().negate(), y = V(0, 1, 0), x = V().crossVectors(y, z).normalize(); y.crossVectors(z, x); out.makeBasis(x, y, z).setPosition(p.lerp(q, 0.5).addScaledVector(z, 0.055)); out.scale(V(1.15, 1.15, 1.15)); }
  update(a: Actor, x: number, y: number, z: number, t: number, dt: number, gun: string | null): void {
    if (a.rag) { this.rise = 1; return this.limp(a, dt); } if (this.rise === 1) this.from = this.mats.map((m) => m.clone()); this.lay = 0; const drink = gun?.startsWith("drink_") || gun === "cup" ? gun : null; if (drink || a.rope?.s === "over" || a.rope?.s === "back" || a.rung !== undefined || a.zap || this.load) gun = null;
    const s = this.s, b = this.b, D = (k: "crouch" | "kneel" | "hands" | "cuff" | "cower" | "ready" | "run" | "amp" | "stun" | "ache" | "grab" | "held" | "sit" | "sip" | "blade" | "down" | "feed" | "cant" | "mend" | "near" | "port" | "shock" | "go" | "stoop" | "load" | "idle", to: number, r = 9) => (s[k] = s.first ? to : damp(s[k], to, r, dt)), dead = a.pose === "dead" || a.pose === "down";
    const sp = Math.hypot(a.vx, a.vz), P = gun ? POINTS[gun] : null;
    D("crouch", a.crouch); D("kneel", a.pose === "kneel" || a.pose === "cuffed" || a.pose === "cower" || (!!a.zap && (a.zap.how === "sink" ? a.zap.t > 0.45 && a.zap.t < a.zap.end - 0.5 : a.zap.how !== "stay" && a.zap.t > a.zap.end - 1.2 && a.zap.lie < 0.8)) || (a.pain > 0 && a.painZone === "leg" && a.painK > 0.35) ? 1 : 0, a.pain > 0 ? 8 : 4.4); D("hands", a.pose === "hands" || a.pose === "kneel" ? 1 : 0, 8); D("cuff", a.pose === "cuffed" ? 1 : 0, 7); D("cower", a.pose === "cower" ? 1 : 0, 7); D("ready", a.aiming && !a.run ? 1 : 0, 10); D("run", clamp((sp - 2.8) / 1.4, 0, 1)); D("amp", clamp(sp / 2.4, 0, 1.15), 11); D("ache", a.pain > 0 && !dead ? 0.45 + 0.55 * a.painK : 0, a.pain > 0 ? 16 : 5); D("mend", this.mend && !dead ? 1 : 0, 7); D("sit", a.seat ? a.seat.k : 0, 20); D("sip", drink && this.sipping ? 1 : 0, 7); D("blade", P && !P.pistol && gun !== "ram" && gun !== "halligan" && gun !== "charge" && gun !== "picks" && a.aiming && !a.run && a.grab < 0 && !dead ? 1 : 0, 9); D("down", a.swap > 0.1 || (a.climb && a.climb.t > 0) ? 1 : 0, 14); D("cant", a.pt > 0.3 && !a.run ? 1 : 0, 11); D("feed", a.reload > 0 && !dead ? 1 : 0, 11); D("grab", a.grab >= 0 && !dead ? 1 : 0, 8); D("held", a.pose === "held" ? 1 : 0, 8); D("stun", a.stun > 0.3 && !dead && !a.zap ? 1 : 0, 9); D("shock", !dead && live(a) ? 1 : 0, 26); D("go", clamp((sp - 0.12) / 0.5), sp > 0.3 ? 9 : 20); D("stoop", this.load && !dead ? this.load.stoop : 0, 11); D("load", this.load && !this.load.hold && !dead ? 1 : 0, 7); D("idle", sp < 0.1 && a.pose === "stand" && !a.seat && !a.rope && !a.aiming && !this.load ? 1 : 0, 2.5); s.y = s.first || Math.abs(y - s.y) > 0.6 ? y : damp(s.y, y, 14, dt);
    // 하체는 상체를 바로 따라가지 않는다. 서서 돌면 버티다가 발을 하나씩 떼어 옮기고, 걸을 때는 가는 쪽으로 틀어진다
    const climb = a.climb && a.climb.t > 0 ? Math.sin(clamp(a.climb.t) * Math.PI) : 0; if (s.first) { s.by = a.yaw; s.dist = a.dist; s.ph = a.id * 1.7; }
    const mode = `${gun ?? ""}|${a.rope?.s ?? ""}|${a.rung ?? ""}|${!!a.climb}|${!!a.seat}|${!!a.zap && a.zap.lie > 0.1}`; if (this.mode !== mode) { if (this.mode && !this.rise && !s.first) { this.mix = 1; this.was = this.mats.map((m) => m.clone()); const far = Math.hypot(x - this.spot[0], y - this.spot[1], z - this.spot[2]) > 0.15; if (far) this.wasAt.set(x, y, z); else this.wasAt.set(...this.spot); /* 자리까지 옮겨졌으면 앞 모습을 그 자리에 두고 이어 간다 */ } this.mode = mode; } this.spot = [x, y, z];
    if (sp > 0.3) { let rel = wrap(Math.atan2(-a.vx, -a.vz) - a.yaw); if (Math.abs(rel) > 1.8) rel = wrap(rel + Math.PI); s.by += wrap(a.yaw + clamp(rel, -0.85, 0.85) * 0.8 - s.by) * (1 - Math.exp(-9 * dt)); s.step = 0; }
    else if (!dead) { const off = wrap(a.yaw - s.by); if (s.step <= 0 && Math.abs(off) > (s.kneel > 0.5 ? 0.2 : 0.62)) { s.step = 1; s.from = s.by; } if (s.step > 0) { s.to = a.yaw; s.step = Math.max(0, s.step - dt / 0.46); const k = 1 - s.step; s.by = s.from + wrap(s.to - s.from) * k * k * (3 - 2 * k); } }
    if (a.rung !== undefined && this.perch && !dead) s.by = facing(this.perch); else if (a.rope && !dead) s.by = inward(a.rope.a) + (a.rope.s === "over" || a.rope.s === "back" ? overAt(a.rope, overQ(a.rope)).yaw : 0); else if (a.seat) s.by = a.seat.go > 0.6 ? s.by + wrap(a.seat.yaw - s.by) * Math.min(1, dt * 9) : a.yaw; else if (!dead) { const off = wrap(a.yaw - s.by); if (Math.abs(off) > 1.15) s.by = a.yaw - Math.sign(off) * 1.15; } const turn = wrap(a.yaw - s.by), twist = dead ? 0 : a.seat ? clamp(turn, -1.4, 1.4) * 0.25 : turn, by = s.by;
    { const c = Math.cos(by), n = Math.sin(by), ax = (a.vx - s.px) / Math.max(dt, 0.004), az = (a.vz - s.pz) / Math.max(dt, 0.004); s.px = a.vx; s.pz = a.vz; s.lx = damp(s.lx, clamp((ax * c - az * n) * 0.02, -0.16, 0.16), 8, dt); s.lz = damp(s.lz, clamp((ax * n + az * c) * 0.02, -0.16, 0.16), 8, dt); }
    if (sp > 0.25) { const c = Math.cos(by), n = Math.sin(by), lx = (a.vx * c - a.vz * n) / sp, lz = (a.vx * n + a.vz * c) / sp; s.dx = damp(s.dx, lx, 8, dt); s.dz = damp(s.dz, lz, 8, dt); }
    s.first = false; s.fall = dead ? Math.min(1, s.fall + dt / 0.86) : 0; const ez = (k: number) => k * k * (3 - 2 * k), g1 = ez(clamp(s.fall / 0.42)), f = clamp((s.fall - 0.24) / 0.6) ** 2 * (3 - 2 * clamp((s.fall - 0.24) / 0.6)), up = 1 - g1, slump = g1 * (1 - f);
    // 걸음: 디딘 발은 몸이 지나가는 만큼 그대로 뒤로 흐른다(미끄러지지 않는다). 뒤꿈치로 딛고 발끝으로 민다. 한 바퀴의 길이는 발소리의 간격(0.72, 1.05) 둘과 같다
    const went = a.dist - s.dist, cyc = lerp(1.44 * (0.62 + 0.38 * clamp(sp / 2.2)), 2.1, s.run) * (1 - 0.22 * Math.abs(s.dx)), st = lerp(0.62, 0.36, s.run), ph = (s.ph += went > 0 && went < 0.6 ? (went / cyc) * Math.PI * 2 : 0), amp = s.go * up * (1 - s.kneel), breath = Math.sin(t * 1.7 + a.id) * (0.005 + s.idle * 0.002), shift = Math.sin(t * 0.43 + a.id * 1.9), sway = s.idle * up * Math.sign(shift) * Math.abs(shift) ** 0.5;
    s.dist = a.dist; const low = Math.max(s.crouch * (0.3 + 0.25 * tuck(a)), s.blade * 0.035, s.stoop * 0.34, s.load * 0.04), nom = (0.872 - low - s.run * 0.05 - amp * 0.018) * (1 - s.kneel) * (1 - g1) + 0.5 * s.kneel * (1 - g1) + 0.42 * g1 - s.cower * 0.05 - climb * 0.12 + (a.seat ? (a.seat.y + 0.09 - 0.872) * s.sit : 0);
    this.root.position.set(x, s.y, z); this.root.scale.setScalar(a.size); const limp = a.legs > 0.2 ? a.legs * s.amp : 0; this.root.rotation.set(0, by, 0, "YXZ"); const hipT = Math.sin(ph) * (0.12 + s.run * 0.05) * s.amp * up;
    const hip = b.hips, cb = Math.cos(by), sb = Math.sin(by), rest = s.sit > 0.01 || climb > 0 || g1 > 0 || !!a.rope || a.rung !== undefined, walking = sp > 0.3, F = ([1, -1] as const).map((g, i) => {
      const R = g > 0, p = ph + (R ? 0 : Math.PI); let raise = 0, toe = 0, slack = 0;
      const stand = { x: g * 0.125, z: R ? 0.06 + s.crouch * 0.12 + s.blade * 0.1 : -0.05 - s.crouch * 0.14 - s.blade * 0.1 }, kx = g * 0.12, kz = 0.3, kn = clamp(s.kneel * 1.8 - (R ? 0.8 : 0)); if (a.wrap > 0) { stand.x = g * 0.062; stand.z = g * 0.015; } if (s.stoop > 0.01) { stand.x += g * 0.05 * s.stoop; stand.z += (R ? 0.06 : -0.1) * s.stoop; }
      if (s.step > 0) { const k = 1 - s.step, u = clamp((k - (R ? 0.06 : 0.5)) / 0.42), q = wrap(s.from + wrap(s.to - s.from) * u - by), c = Math.cos(q), n = Math.sin(q), X = stand.x; stand.x = X * c + stand.z * n; stand.z = -X * n + stand.z * c; raise = Math.sin(u * Math.PI) * 0.075; toe = -0.3 * Math.sin(u * Math.PI); }
      if (climb) { const u = R ? climb : climb * 0.8; raise += u * 0.42; stand.z += (R ? -0.2 : 0.16) * u; }
      if (s.sit) { stand.x += g * 0.03 * s.sit; stand.z = stand.z * (1 - s.sit) + (-0.44 - (R ? 0.05 : 0)) * s.sit; }
      const o = { x: stand.x, y: 0.09 + raise, z: stand.z, toe, slack, kn }, f = this.ft[i];
      if (amp > 0.001) {
        const w = 1 - st, c = p / (Math.PI * 2) - Math.round(p / (Math.PI * 2)), h = (st * cyc) / 2 / a.size, fw = clamp(-s.dz * 1.3); let d: number, y = 0, r: number;
        if (Math.abs(c) < w / 2) { // 떠서 앞으로 나간다
          const u = (c + w / 2) / w, m = -2 * h * (w / st) * 0.6, u2 = u * u, u3 = u2 * u; d = (2 * u3 - 3 * u2 + 1) * -h + (u3 - 2 * u2 + u) * m + (-2 * u3 + 3 * u2) * h + (u3 - u2) * m; y = Math.sin(Math.PI * u ** 0.8) * (0.055 + s.run * 0.17) + 0.085 * (1 - u) ** 3 * fw; r = lerp(-0.62 - s.run * 0.25, 0.28 - s.run * 0.16, u * u * (3 - 2 * u)); slack = Math.sin(u * Math.PI) * 0.3;
        } else { const v = ((c - w / 2 + 1) % 1) / st; d = h - 2 * h * v; const off = clamp((v - 0.58) / 0.42), on = clamp(1 - v / 0.16); r = (0.28 - s.run * 0.16) * on - (0.62 + s.run * 0.25) * off * off; y = 0.085 * off * off * fw + 0.012 * on; }
        o.x = lerp(o.x, g * (0.1 - s.run * 0.03) + s.dx * d, amp); o.z = lerp(o.z, s.dz * d, amp); o.y = lerp(o.y, 0.09 + y, amp); o.toe = lerp(o.toe, r * fw, amp); o.slack = slack * amp;
      }
      // 멈출 때: 디딘 발은 그 자리에 두고, 하나씩 떼어 선 자리로 모은다
      if (walking || rest || s.kneel > 0.3) { f.k = walking ? 0 : 1; const X = o.x * a.size, Z = o.z * a.size; f.x = x + X * cb + Z * sb; f.z = z - X * sb + Z * cb; f.y = o.y; }
      else if (f.k < 1) { const X = (f.x - x) / a.size, Z = (f.z - z) / a.size, lx = X * cb - Z * sb, lz = X * sb + Z * cb, far = Math.hypot(lx - stand.x, lz - stand.z); if (far > 0.6) { f.k = 1; f.on = -2; } else { const other = this.ft[1 - i], first = f.y > other.y + 0.004 || (Math.abs(f.y - other.y) <= 0.004 && R); if (first || other.k > 0.75 || far < 0.05) f.k = Math.min(1, f.k + dt / 0.26); const e = f.k * f.k * (3 - 2 * f.k); o.x = lerp(lx, stand.x, e); o.z = lerp(lz, stand.z, e); o.y = 0.09 + (f.y - 0.09) * (1 - e) + Math.sin(f.k * Math.PI) * Math.min(0.06, far * 0.3) + raise; o.toe = -0.25 * Math.sin(f.k * Math.PI) * clamp(far * 4); o.slack = Math.sin(f.k * Math.PI) * 0.2; } }
      // 걷다 서고 서다 걷는 순간에도 발은 앞 장면의 자리에서 이어진다
      const now = walking ? 1 : rest ? 2 : 0; if (f.on !== now && f.on !== -1) { const d = Math.hypot(f.lx - o.x, f.lz - o.z); if (d < 0.9) { f.ex = f.lx - o.x; f.ey = f.ly - o.y; f.ez = f.lz - o.z; } } f.on = now; const e = Math.exp(-11 * dt); f.ex *= e; f.ey *= e; f.ez *= e; o.x += f.ex; o.y = Math.max(o.y + f.ey, 0.05); o.z += f.ez; o.slack += Math.hypot(f.ex, f.ez) * 0.6; f.lx = o.x; f.ly = o.y; f.lz = o.z;
      return o;
    });
    // 엉덩이는 두 다리가 닿는 높이까지만 오른다: 걸음마다 저절로 오르내린다
    const sx = Math.cos(ph) * (0.022 - s.run * 0.008) * s.amp * up + sway * 0.03, sz = s.stoop * 0.12; let hy = nom; if (!rest) F.forEach((o, i) => { if (o.kn > 0.1) return; hy = Math.min(hy, o.y + o.slack + Math.sqrt(Math.max(0.04, (THIGH + SHIN - 0.006) ** 2 - (o.x - sx - (i ? -1 : 1) * 1.75 * U) ** 2 - (o.z - sz) ** 2))); }); s.hy = rest || Math.abs(hy - s.hy) > 0.3 ? hy : damp(s.hy, hy, 30, dt); const hipY = s.hy;
    hip.position.set(sx, hipY + 0.028, sz); hip.rotation.set(0, hipT, Math.sin(ph) * 0.035 * s.amp + sway * 0.045); const hq = Q().setFromEuler(hip.rotation).invert();
    F.forEach((o, i) => { const g = i ? -1 : 1, kn = o.kn, q = V(lerp(o.x, g * 0.12, kn), lerp(o.y, 0.1, kn) + Math.sin(kn * Math.PI) * 0.05, lerp(o.z, 0.3, kn)).sub(hip.position).applyQuaternion(hq); this.leg(i ? "L" : "R", -0.025, q.x, q.y, q.z, lerp(o.toe, -0.9, kn)); });
    const onRope = !!a.rope && !dead; if (onRope) this.hangOn(a, x, y, z, dt); else this.feet = null; const onRung = a.rung !== undefined && !!this.perch && !dead; if (onRung) this.stepOn(a, x, y, z);
    // 상체
    const pitch = a.pitch * (1 - s.kneel), lean = -a.lean * 0.34, hit = (s.hit = damp(s.hit, a.hit, 34, dt)) * 0.22, sn = Math.sin(a.hitDir - a.yaw), cs = Math.cos(a.hitDir - a.yaw);
    b.spine.position.set(0, 1 * U + breath, 0); b.spine.rotation.set(Math.sin(t * 1.7 + a.id + 0.5) * 0.012 - s.stoop * 0.85 - s.load * 0.14 * (1 - s.stoop) - 0.06 - s.run * 0.2 - s.crouch * 0.16 + pitch * 0.3 - s.cower * 0.75 + (0.16 - Math.sin(s.sit * Math.PI) * 0.75) * s.sit - s.stun * 0.35 - s.ache * (a.painZone === "belly" ? 0.6 : a.painZone === "leg" ? 0.3 : 0.16) + Math.sin(t * 9 + a.id) * 0.03 * s.ache + hit * cs * (1 + s.ache * 0.8) - slump * 0.55 - climb * 0.5 + s.lz * 0.9 + s.held * 0.1 - s.blade * 0.07, twist - hipT * (1 + (1 - s.ready) * 0.7) - s.blade * BLADE + (P && !P.pistol && a.swing >= 0 ? buttArc(a.swing).y * 0.62 - buttArc(a.swing).k * 0.35 : 0), limp * 0.16 * Math.sin(ph) + lean - hit * sn * 0.7 - s.lx * 0.7 - Math.sin(ph) * 0.055 * s.amp - sway * 0.075 + s.load * (1 - s.stoop) * 0.07);
    if (onRope) { const r = a.rope!, q = overQ(r); b.spine.rotation.x += r.s === "hang" ? -0.16 : r.s === "in" ? -0.3 * clamp(r.t / 0.2) : -0.42 * Math.sin(clamp(q / 0.9) * Math.PI); b.spine.rotation.z += r.s === "over" || r.s === "back" ? r.turn * -0.16 * Math.sin(clamp((q - 0.15) / 0.6) * Math.PI) : 0; }
    if (s.shock > 0.01) { const q = s.shock; b.spine.rotation.x += (0.2 + Math.sin(t * 71 + a.id) * 0.05 + Math.sin(t * 113) * 0.025) * q; b.spine.rotation.z += Math.sin(t * 89 + a.id) * 0.045 * q; b.spine.rotation.y += Math.sin(t * 61) * 0.03 * q; } // 등이 젖혀지고 잘게 떨린다
    b.head.rotation.set(s.shock * (0.34 + Math.sin(t * 97) * 0.06) + (onRope ? this.lean * -0.55 : 0) + pitch * 0.55 - s.blade * 0.03 + s.crouch * 0.12 + s.run * 0.14 - s.cower * 0.35 - s.cuff * 0.35 - s.mend * 0.18 - s.stun * 0.2 + s.sip * 0.22 - s.ache * (a.painZone === "head" ? -0.1 : 0.35) - slump * 0.35 + climb * 0.3, 0, -lean * 0.4 - s.blade * 0.13 + sway * 0.03 + s.load * 0.16); if (a.wrap > 0 && !dead && s.kneel < 0.5) { b.spine.rotation.z += Math.sin(t * 3.1 + a.id) * 0.1; b.spine.rotation.x -= 0.16 + Math.sin(t * 2.3) * 0.06; } /* 발이 묶여 몸으로 중심을 잡는다 */ b.head.rotation.x += s.stoop * 0.3 + s.load * 0.1;
    // 팔: 가슴 뼈의 좌표에서 목표를 잡는다 (가슴 뼈의 축은 높이 15.4)
    const { a: _a } = this.tmp; void _a; const T = V(), EL = V(-0.5, -1, 0.35), ER = V(0.55, -1, 0.35), free = 1 - Math.max(s.hands, s.cuff, s.cower, s.stun, f); this.gunOn = !!P && free > 0.4;
    this.out = this.inHand = false;
    if (P && !dead) {
      // 쥔 자리: 겨눌 때는 눈앞, 아니면 가슴 아래로 늘어뜨린다
      const long = !P.pistol, r = s.ready, hold = long ? V(0.075, 0.44 + r * 0.075, -0.17 - r * 0.03) : V(0.03 + (1 - r) * 0.05, 0.2 + r * 0.33, -0.27 - r * 0.13), tilt = (1 - r) * (long ? -0.55 : -0.7) - s.run * 0.25, rl = 0, far = P.left[2] < -40, L = GUNS[gun as GunId], one = !!L?.single, R = a.reload > 0 && L ? clamp(1 - a.reload / ((a.dry && L.dry ? L.dry : L.reload) * (a.side === "cop" ? 1 : 1.2))) : -1; if (far) hold.z += 0.09 * r + 0.03;
      if (this.brace) hold.x += 0.07 * this.brace.k; if (gun === "halligan") { const q = t * 2.6; hold.set(0.12, 0.2, -0.12 - Math.max(0, Math.sin(q)) * 0.05); } if (gun === "ram") { const sw = Math.max(0, Math.sin((t % 1.1) / 1.1 * Math.PI * 2 - 0.6)); hold.set(0.12, 0.02, 0.06 - sw * 0.42 + 0.1); } const kick = a.kickP * 0.6, e = new THREE.Euler((gun === "ram" ? -0.05 : tilt) + pitch * 0.62 + s.crouch * 0.1 + s.run * 0.05 + kick * 0.5 + 0.06 + rl, gun === "ram" ? 0 : (1 - r) * (long ? 0.62 : 0.3), gun === "ram" ? 0 : (1 - r) * 0.12, "YXZ"), q = Q().setFromEuler(e); hold.z += a.kickP * 0.9; hold.y += (Math.abs(Math.sin(ph)) - 0.5) * 0.02 * s.amp; hold.x += Math.sin(ph) * 0.012 * s.amp; hold.y += pitch * 0.12;
      if (s.feed > 0.01) { const k = s.feed, b = Math.sin(clamp((R - 0.72) / 0.08) * Math.PI) * 0.03; hold.lerp(V(0.13, 0.3 + b, -0.2), k); q.slerp(Q().setFromEuler(new THREE.Euler(0.3 + b * 3, 0.42, one ? -0.75 : -0.5, "YXZ")), k); } // 장전: 총을 눈앞으로 들고 기울여 탄창 자리를 내 쪽으로
      if (gun === "halligan") q.setFromEuler(new THREE.Euler(0.05, Math.sin(t * 5.2) * 0.22, 0)); else if (gun === "charge") { hold.set(0.02, 0.24, -0.44); q.identity(); } else if (gun === "picks") { hold.set(0.04 + Math.sin(t * 7) * 0.003, 0.22, -0.36); q.setFromEuler(new THREE.Euler(0.1, 0, Math.sin(t * 9) * 0.1)); }
      if (s.cant > 0.01) { q.multiply(Q().setFromEuler(new THREE.Euler(0, 0, 0.66 * s.cant))); hold.y -= 0.03 * s.cant; hold.x += 0.03 * s.cant; }
      if (s.down > 0.01) { hold.lerp(long ? V(0.1, 0.1, -0.2) : V(0.27, -0.2, 0), s.down); q.slerp(Q().setFromEuler(new THREE.Euler(long ? -1.15 : -1.5, long ? 0.4 : 0, 0)), s.down); } // 바꿔 들 때는 내렸다가 올린다
      if (s.blade > 0.01) { const T = Q().setFromEuler(new THREE.Euler(0, BLADE * s.blade, 0)); hold.lerp(V(0.155, hold.y - 0.005, far ? -0.13 : -0.17), s.blade).applyQuaternion(T); q.premultiply(T); hold.x += 0.02 * s.blade; } // 몸을 튼 만큼 총은 앞을 본다. 개머리판은 오른어깨에
      if (a.swing >= 0 && long && gun !== "ram") { const c = buttArc(a.swing), T = Q().setFromEuler(new THREE.Euler(0.1 * c.y, 2.25 * c.y, 0)); hold.lerp(V(0.02, 0.44, -0.36), c.y); hold.z += c.k * 0.1; hold.y += c.k * 0.04; q.premultiply(T); } else if (a.swing >= 0) { const f = Math.sin(clamp(a.swing / 0.5) * Math.PI); hold.z -= f * 0.24; hold.y += f * 0.06; }
      if (s.grab > 0.01) { hold.lerp(V(0.36, 0.6, -0.26), s.grab); q.slerp(Q().setFromEuler(new THREE.Euler(0.05, 1.35, 0.1, "YXZ")), s.grab); } // 총구를 인질의 머리에 댄다
      if (this.probe) { // 총구가 벽에 닿을 만큼 가까우면 총을 몸에 붙여 아래로 내린다
        let pen = 0; if (P.muzzle && a.swing < 0) { const ahead = a.aiming ? 0 : 0.2, m = V(P.muzzle[0] * 0.01, P.muzzle[1] * 0.01, P.muzzle[2] * 0.01 - ahead).applyQuaternion(q).add(hold).applyMatrix4(b.spine.matrixWorld); pen = this.probe(a, m); D("near", clamp(pen / (0.07 + ahead * 0.7)), pen > 0 ? 11 : 5); } else D("near", 0, 6); // 다가가면서 미리 내린다
        if (s.near > 0.01) { // 내린 총구가 책상이나 선반에 걸리면 반대로 세워 든다
          const dn = long ? V(0.17, 0.17, -0.13) : V(0.14, 0.16, -0.17), dq = Q().setFromEuler(new THREE.Euler(long ? -1.42 : -1.25, long ? 0.1 : 0, 0, "YXZ")), m = V(P.muzzle[0] * 0.01, P.muzzle[1] * 0.01, P.muzzle[2] * 0.01).applyQuaternion(dq).add(dn).applyMatrix4(b.spine.matrixWorld), stuck = pen > 0 && this.probe(a, m) > 0.02; if (pen > 0) D("port", stuck ? 1 : 0, 9);
          dn.lerp(long ? V(0.13, 0.26, -0.12) : V(0.1, 0.42, -0.16), s.port); dq.slerp(Q().setFromEuler(new THREE.Euler(1.56, long ? 0.16 : 0, 0, "YXZ")), s.port); hold.lerp(dn, s.near); q.slerp(dq, s.near); }
      }
      this.tmp.m.compose(hold, q, V(1, 1, 1)); this.arm("R", T.set(0.01, -0.02, 0.045).applyMatrix4(this.tmp.m), ER);
      const l = P.left[1] < -30 ? V(-0.22, 0.05, -0.18) : R >= 0 && P.mag ? this.feed(R, P.mag, one, this.tmp.m) : V(P.left[0] * 0.01 - 0.01, P.left[1] * 0.01 - 0.03, Math.max(P.left[2], -39) * 0.01 + (long ? 0.03 : 0)).applyMatrix4(this.tmp.m); if (s.grab > 0.01) l.lerp(V(0.1, 0.3, -0.47), s.grab); if (s.ache > 0.02) l.lerp(this.sore(a, -1), Math.min(1, s.ache * 1.4)); // 왼손으로 상처를 누른다
      if (this.brace) l.lerp(this.brace.p.clone().applyMatrix4(new THREE.Matrix4().copy(b.spine.matrixWorld).invert()), this.brace.k);
      if (onRope) { this.root.updateMatrixWorld(true); l.copy(this.ropeHand(a)).applyMatrix4(new THREE.Matrix4().copy(b.spine.matrixWorld).invert()); if (a.rope!.s === "in") l.lerp(V(-0.16, 0.34, -0.34), clamp((a.rope!.t / leapLen(a.rope!.pow) - 0.5) / 0.12)); } // 왼손은 줄을 쥔다. 창을 지날 때 놓고 얼굴 앞을 막는다
      this.arm("L", l, s.grab > 0.5 ? V(-1, -0.2, -0.3) : EL);
      this.gun.copy(this.tmp.m);
    } else {
      const ezb = (o: number) => { const q = clamp((this.bind - o) / 0.26); return q * q * (3 - 2 * q); }, sw = Math.sin(ph) * 0.24 * s.amp, m = (sx: number) => { const k = V(sx * 0.27, -0.13 + Math.abs(sw) * 0.05, -0.04 + (sx > 0 ? sw : -sw)); k.lerp(V(sx * 0.33 + Math.sin(t * 11 + a.id) * 0.006, 0.86 + Math.sin(t * 9.3 + sx + a.id) * 0.008, -0.12), s.hands * (1 - s.kneel)); k.lerp(V(sx * 0.13, 0.76, 0.13), s.hands * s.kneel); k.lerp(V(sx * 0.055, 0.02, 0.235), Math.max(s.cuff, ezb(sx > 0 ? 0.1 : 0.48))); k.lerp(V(sx * 0.15, 0.72, -0.1), s.cower); k.lerp(V(sx * 0.1, 0.36, -0.26), s.held); k.lerp(V(sx * 0.16, -0.06, -0.34), s.sit * (1 - s.hands)); if (drink && sx > 0) k.lerp(V(0.2, 0.2, -0.3), 1).lerp(V(0.06, 0.6, -0.24), s.sip); if (s.mend > 0.01) { const u = t * 5.2; k.lerp(sx < 0 ? V(0.05, 0.24 + Math.sin(u * 0.5) * 0.008, -0.33) : V(-0.03 + Math.cos(u) * 0.055, 0.31 + Math.sin(u) * 0.06, -0.25 - Math.sin(u) * 0.045), s.mend); } if (s.ache > 0.02) k.lerp(this.sore(a, sx), Math.min(1, s.ache * 1.4)); k.lerp(V(sx * 0.12, 0.68, -0.2), s.stun); if (s.shock > 0.01) k.lerp(V(sx * (0.25 + Math.sin(t * 83 + sx) * 0.012), 0.16 + Math.sin(t * 101 + sx * 2) * 0.016, -0.17 + Math.sin(t * 67 + sx) * 0.014), s.shock); else if (a.zap) k.lerp(V(sx * 0.34, sx > 0 ? 0.3 : 0.05, -0.05), s.lie); if (f) k.lerp(V(sx * (0.42 + 0.06 * (a.id % 3)), sx > 0 ? 0.62 : 0.1, -0.02 + (a.fall ? 0.06 : 0)), f); return k; };
      if (onRope) { this.root.updateMatrixWorld(true); const g = gripAt(a.rope!, x, y, z), h = railAt(a.rope!, x, z); this.want = { L: V(g.x, g.y, g.z), R: V(h.p.x, h.p.y, h.p.z), l: 1, r: h.k }; } if (onRung) { this.root.updateMatrixWorld(true); const R = holdAt(this.perch!, y, 1).hand, L = holdAt(this.perch!, y, -1).hand; this.want = { R: V(R.x, R.y, R.z), L: V(L.x, L.y, L.z), r: 1, l: 1 }; } if (this.load && !onRope) { const [kR, kL, hR, hL] = this.load.at, leg = kR.clone().add(kL).multiplyScalar(0.5), hp = hR.clone().add(hL).multiplyScalar(0.5), q = s.stoop, low = 1 - clamp(q * 1.6), sd = V(Math.cos(a.yaw), 0, -Math.sin(a.yaw)), fw = V(-Math.sin(a.yaw), 0, -Math.cos(a.yaw)), thigh = hp.clone().lerp(leg, 0.72); this.want = { R: thigh.clone().addScaledVector(fw, 0.15 * low).addScaledVector(sd, 0.03 + 0.12 * (1 - low)), L: hp.clone().lerp(leg, 0.55 * low).addScaledVector(sd, -0.1 - 0.06 * (1 - low)).addScaledVector(fw, 0.06 * low), r: this.load.hold ? q : Math.max(s.load, q), l: (this.load.hold ? q : Math.max(s.load, q)) * (1 - 0.85 * s.go * low) }; } const inv = this.want ? new THREE.Matrix4().copy(b.spine.matrixWorld).invert() : null, reach = (k: THREE.Vector3, w: THREE.Vector3 | null, q: number) => (inv && w ? k.lerp(w.clone().applyMatrix4(inv), q) : k); const out = s.hands || s.cower ? 1.2 : 0.4; this.arm("R", reach(m(1), this.want?.R ?? null, this.want?.r ?? 0), V(out, s.hands > 0.5 ? 0.1 : -0.6, s.cuff > 0.5 ? 0.3 : 0.6)); this.arm("L", reach(m(-1), this.want?.L ?? null, this.want?.l ?? 0), V(-out, s.hands > 0.5 ? 0.1 : -0.6, s.cuff > 0.5 ? 0.3 : 0.6));
    }
    if (drink && !dead) { const p = V(0, -0.02, -0.03).applyMatrix4(new THREE.Matrix4().copy(b.spine.matrixWorld).invert().multiply(b.handR.matrixWorld)); void p; this.gunOn = true; const h = V(0.2, 0.2, -0.3).lerp(V(0.06, 0.6, -0.24), s.sip); if (this.want?.R) h.lerp(this.want.R.clone().applyMatrix4(new THREE.Matrix4().copy(b.spine.matrixWorld).invert()), this.want.r); this.gun.compose(h.add(V(-0.045 - 0.05 * s.sip, -0.06 + 0.09 * s.sip, -0.05 - 0.1 * s.sip)), Q().setFromEuler(new THREE.Euler(s.sip * 1.8, 0, 0)), V(1, 1, 1)); }
    if (f > 0) {
      // 쓰러진다: 맞은 쪽에 따라 뒤로 눕거나 앞으로 엎어진다. 몸의 가운데가 선 자리에 오게 당긴다
      const dir = a.fall ? -1 : 1; this.root.rotation.set(dir * (Math.PI / 2) * f, by, Math.sin(a.id * 3) * 0.15 * f, "YXZ"); const n = Math.sin(by), c = Math.cos(by); this.root.position.x += -dir * n * 0.85 * f; this.root.position.z += -dir * c * 0.85 * f; this.root.position.y += 0.15 * f + Math.sin(f * Math.PI) * 0.12;
      const v = 1 - f, w = ((a.id * 7) % 5) / 5; b.legR.rotation.x = (0.35 + w * 0.5) * f + b.legR.rotation.x * v; b.shinR.rotation.x = -(0.6 + w * 0.7) * f + b.shinR.rotation.x * v; b.legL.rotation.x = 0.08 * f + b.legL.rotation.x * v; b.shinL.rotation.x = -(0.15 + (1 - w) * 0.4) * f + b.shinL.rotation.x * v; b.legL.rotation.z = -0.14 * f; b.legR.rotation.z = 0.12 * f; b.head.rotation.y = 0.5 * f * (a.id % 2 ? 1 : -1); hip.position.y = hipY * (1 - f) + 0.875 * f + 0.028; b.footR.rotation.x = b.footL.rotation.x = -0.4 * f;
    } else if (a.zap && a.zap.lie > 0.001) { // 감전되어 뻣뻣하게 넘어간다: 발을 축으로 통나무처럼. 누운 몸의 가운데가 선 자리에 온다
      const q = a.zap.lie, up = a.zap.t > a.zap.end - 1.2, k = up ? q * q * (3 - 2 * q) : q ** 1.7, dir = a.zap.how === "front" ? -1 : 1, n = Math.sin(by), c = Math.cos(by), hop = !up && q >= 1 ? Math.max(0, 1 - (a.zap.t - 0.83) / 0.16) : 0; s.lie = k; this.root.rotation.set(dir * ((Math.PI / 2) * k - Math.sin(hop * Math.PI) * 0.06), by, 0, "YXZ"); this.root.position.x += -dir * n * 0.8 * q * a.size; this.root.position.z += -dir * c * 0.8 * q * a.size; this.root.position.y += 0.13 * k; b.head.rotation.y = s.shock > 0.5 ? 0 : 0.55 * k * (a.id % 2 ? 1 : -1);
      if (s.shock > 0.01) for (const sd of ["R", "L"] as const) { const g = sd === "R" ? 1 : -1; b[`leg${sd}`].rotation.x += Math.sin(t * 79 + g) * 0.03 * s.shock; b[`foot${sd}`].rotation.x -= 0.45 * k; } else if (!up) { b.legR.rotation.x += 0.22 * k; b.shinR.rotation.x -= 0.45 * k; } else b.footR.rotation.x = b.footL.rotation.x -= 0.4 * k;
    } else { s.lie = 0; s.look = damp(s.look, a.aiming || sp > 0.4 || s.kneel > 0.4 ? 0 : Math.sin(t * 0.37 + a.id * 2.1) * 0.5 * (Math.sin(t * 0.21 + a.id) > -0.2 ? 1 : 0), 2.5, dt); b.head.rotation.y = a.seat ? clamp(turn * 0.75, -1.1, 1.1) : s.look + s.blade * BLADE; }
    this.root.updateMatrixWorld(true);
    JOINTS.forEach((j, i) => this.mats[i].copy(b[j.name].matrixWorld).multiply(this.tmp.m.makeTranslation(-this.at[i].x, -this.at[i].y, -this.at[i].z)));
    if (this.rise > 0) { this.rise = Math.max(0, this.rise - dt / 0.35); const q = 1 - this.rise, k = q * q * (3 - 2 * q); this.mats.forEach((o, i) => { for (let e = 0; e < 16; e++) o.elements[e] = this.from[i].elements[e] + (o.elements[e] - this.from[i].elements[e]) * k; }); }
    this.gun.premultiply(b.spine.matrixWorld);
    if (this.mix > 0) { this.mix = Math.max(0, this.mix - dt / 0.22); const q = 1 - this.mix, k = q * q * (3 - 2 * q), mv = [x - this.wasAt.x, y - this.wasAt.y, z - this.wasAt.z], h = JOINTS.findIndex((j) => j.name === "handR"), inv = this.mats[h].clone().invert(); this.mats.forEach((o, i) => { for (let e = 0; e < 16; e++) { const w = this.was[i].elements[e] + (e > 11 && e < 15 ? mv[e - 12] : 0); o.elements[e] = w + (o.elements[e] - w) * k; } }); this.gun.premultiply(inv.premultiply(this.mats[h])); } if (this.inHand && this.out) this.box.premultiply(b.spine.matrixWorld); this.head.setFromMatrixPosition(b.head.matrixWorld); void wrap;
  }
}
