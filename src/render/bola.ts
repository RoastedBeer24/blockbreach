// BolaWrap의 줄: 옆으로 펼쳐져 날아가고, 걸리면 두 다리를 감고, 빗나가면 바닥에 떨어져 남는다.
import * as THREE from "three";
import type { V3 } from "../sim/math";
import type { World } from "../sim/world";
import { CORD } from "../sim/bola";
import { ambient } from "./material";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), LINE = new THREE.Color(0xd8e24a), END = new THREE.Color(0x8d949c), SPEED = 62;
interface Fly { a: THREE.Vector3; b: THREE.Vector3; t: number; len: number; rest: boolean; m: THREE.InstancedMesh }
export class Cords {
  readonly root = new THREE.Group(); private box = new THREE.BoxGeometry(1, 1, 1); private fly: Fly[] = []; private loops = new Map<number, THREE.InstancedMesh>(); private lying: THREE.InstancedMesh[] = [];
  private strip(n: number): THREE.InstancedMesh { const m = new THREE.InstancedMesh(this.box, new THREE.MeshBasicMaterial(), n); m.frustumCulled = false; this.root.add(m); return m; }
  /** i번째 마디를 두 점 사이에 놓는다. */
  private seg(m: THREE.InstancedMesh, i: number, a: THREE.Vector3, b: THREE.Vector3, w: number, c: THREE.Color, light: number): void { const d = b.clone().sub(a), L = Math.max(0.001, d.length()); m.setMatrixAt(i, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.divideScalar(L)), V(w, w, L + w))); m.setColorAt(i, c.clone().multiplyScalar(light)); }
  private light(p: THREE.Vector3): number { return Math.min(1, 0.16 + ambient(p.x, p.y, p.z) * 1.1); }
  shoot(from: THREE.Vector3, to: V3, rest: boolean): void { const a = from.clone(), b = V(to.x, to.y, to.z), m = this.strip(10); this.fly.push({ a, b, t: 0, len: Math.max(0.07, a.distanceTo(b) / SPEED), rest, m }); }
  update(w: World, dt: number, legs: (id: number) => THREE.Vector3[] | null, floor: (p: THREE.Vector3) => number): void {
    this.fly = this.fly.filter((f) => {
      f.t += dt; const k = Math.min(1, f.t / f.len), d = f.b.clone().sub(f.a).setY(0).normalize(), s = V(-d.z, 0, d.x), c = f.a.clone().lerp(f.b, k), open = Math.min(1, (k * f.a.distanceTo(f.b)) / 2.6), L = this.light(c);
      if (f.t > f.len) { this.root.remove(f.m); f.m.dispose(); if (f.rest) this.fall(c.addScaledVector(d, -0.25), s, floor); return false; }
      const P = Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return c.clone().addScaledVector(s, u * CORD * 0.5 * open).addScaledVector(d, -(1 - u * u) * 0.3 * open); }); for (let i = 0; i < 8; i++) this.seg(f.m, i, P[i], P[i + 1], 0.007, LINE, L); for (const [i, p] of [[8, P[0]], [9, P[8]]] as const) this.seg(f.m, i, p.clone().addScaledVector(d, -0.03), p.clone().addScaledVector(d, 0.03), 0.018, END, L); f.m.instanceMatrix.needsUpdate = true; if (f.m.instanceColor) f.m.instanceColor.needsUpdate = true; return true;
    });
    const seen = new Set<number>(); for (const a of w.actors) {
      if (a.wrap <= 0) continue; const P = legs(a.id); if (!P) continue; seen.add(a.id); let m = this.loops.get(a.id); if (!m) this.loops.set(a.id, (m = this.strip(22))); m.visible = true;
      // 두 정강이를 함께 묶는 네모난 고리 넷과 늘어진 끝
      const [kR, kL, fR, fL] = P, L = this.light(kR), S = a.size, top = kR.clone().add(kL).multiplyScalar(0.5), low = fR.clone().add(fL).multiplyScalar(0.5), up = top.clone().sub(low).normalize(), x = kR.clone().sub(kL); x.addScaledVector(up, -x.dot(up)); if (x.lengthSq() < 1e-6) x.set(Math.cos(a.yaw), 0, -Math.sin(a.yaw)); x.normalize(); const z = V().crossVectors(x, up), strain = Math.sin(w.t * 5 + a.id) * 0.006;
      let n = 0; for (let i = 0; i < 4; i++) { const u = 0.3 + i * 0.17, r = kR.clone().lerp(fR, 1 - u), l = kL.clone().lerp(fL, 1 - u), c = r.clone().add(l).multiplyScalar(0.5), hx = Math.abs(r.clone().sub(l).dot(x)) / 2 + 0.103 * S, hz = 0.108 * S, tilt = (i % 2 ? 1 : -1) * 0.02, C = ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([p, q]) => c.clone().addScaledVector(x, p * hx).addScaledVector(z, q * hz).addScaledVector(up, p * tilt + q * 0.008 + strain)); for (let j = 0; j < 4; j++) this.seg(m, n++, C[j], C[(j + 1) % 4], 0.009, LINE, L); }
      for (const s of [1, -1]) { const p = low.clone().lerp(top, 0.34 + s * 0.08).addScaledVector(x, s * 0.15 * S).addScaledVector(z, -0.11 * S), q = p.clone().add(V(x.x * s * 0.03, -0.13, x.z * s * 0.03)); q.y = Math.max(q.y, floor(p) + 0.012); this.seg(m, n++, p, q, 0.008, LINE, L); this.seg(m, n++, q, q.clone().add(V(0, 0.045, 0)), 0.018, END, L); this.seg(m, n++, p, p.clone().addScaledVector(up, 0.02), 0.013, LINE, L); }
      m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    for (const [id, m] of this.loops) if (!seen.has(id) && m.visible) { m.visible = false; const P = legs(id); if (P) this.fall(P[2].clone().add(P[3]).multiplyScalar(0.5), V(0.8, 0, 0.6), floor); }
  }
  /** 바닥에 구불구불 늘어진 줄. */
  private fall(p: THREE.Vector3, s: THREE.Vector3, floor: (p: THREE.Vector3) => number): void {
    const y = floor(p); if (y < -5) return; const m = this.strip(18), d = V(-s.z, 0, s.x), seed = p.x * 7 + p.z * 3, P = Array.from({ length: 17 }, (_, i) => { const u = i / 8 - 1, q = p.clone().addScaledVector(s, u * 0.62).addScaledVector(d, Math.sin(u * 5 + seed) * 0.16 + Math.sin(u * 11 + seed) * 0.05); q.y = y + 0.008; return q; }), L = this.light(V(p.x, y + 0.3, p.z));
    for (let i = 0; i < 16; i++) this.seg(m, i, P[i], P[i + 1], 0.008, LINE, L); for (const [i, q] of [[16, P[0]], [17, P[16]]] as const) this.seg(m, i, q, q.clone().addScaledVector(s, 0.055), 0.018, END, L); m.instanceMatrix.needsUpdate = true; this.lying.push(m); if (this.lying.length > 12) { const o = this.lying.shift()!; this.root.remove(o); o.dispose(); }
  }
  clear(): void { for (const m of [...this.fly.map((f) => f.m), ...this.loops.values(), ...this.lying]) { this.root.remove(m); m.dispose(); } this.fly = []; this.loops.clear(); this.lying = []; }
}
