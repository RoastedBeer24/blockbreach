// 테이저의 전선과 불꽃: 총구에서 몸에 꽂힌 두 침까지 가는 구리선이 늘어지고, 전기가 흐르는 동안 침에서 불꽃이 튄다.
import * as THREE from "three";
import { clamp, type V3 } from "../sim/math";
import type { Actor, World } from "../sim/world";
import type { FxLayer } from "./fx";

const N = 18;
interface Loose { m: THREE.Line; a: THREE.Vector3; b: THREE.Vector3; t: number; life: number }
export class Wires {
  readonly root = new THREE.Group(); private pool: THREE.Line[] = []; private loose: Loose[] = []; private spark = new Map<number, number>(); private held = new Map<number, [THREE.Vector3, THREE.Vector3[]]>();
  private line(): THREE.Line { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xe0c48c, transparent: true, opacity: 0.9, depthWrite: false })); l.frustumCulled = false; l.visible = false; this.root.add(l); return l; }
  private lay(l: THREE.Line, a: THREE.Vector3, b: THREE.Vector3, sag: number, t: number, seed: number, glow: number): void {
    const p = l.geometry.getAttribute("position") as THREE.BufferAttribute, L = a.distanceTo(b); for (let i = 0; i < N; i++) { const k = i / (N - 1), e = Math.sin(k * Math.PI), w = e * 0.012 * Math.sin(k * 19 + seed * 5 + t * 3) * Math.min(1, L); p.setXYZ(i, a.x + (b.x - a.x) * k + w, a.y + (b.y - a.y) * k - e * sag * (0.05 + L * 0.03) + w * 0.5, a.z + (b.z - a.z) * k - w); } p.needsUpdate = true; l.visible = true;
    const m = l.material as THREE.LineBasicMaterial; m.color.setHex(glow > 0.5 ? 0xbfe4ff : 0xe0c48c);
  }
  /** 막히거나 빗나간 침: 날아간 선이 그 자리에서 힘없이 떨어진다. */
  fell(a: THREE.Vector3, b: V3, spread: number): void { for (const s of [-1, 1]) this.loose.push({ m: this.line(), a: a.clone(), b: new THREE.Vector3(b.x + s * spread * 0.4, b.y + s * spread, b.z), t: 0, life: 1.5 }); }
  /** muzzle: 그 사람의 테이저 총구. probe: 맞은 몸에서 두 침의 자리. */
  update(w: World, dt: number, t: number, fx: FxLayer, muzzle: (a: Actor) => THREE.Vector3 | null, probe: (a: Actor, i: number) => THREE.Vector3 | null, floor: (p: THREE.Vector3) => number): void {
    let n = 0; for (const b of w.actors) {
      const z = b.zap, was = this.held.get(b.id); if (!z || !z.wire) { if (was) { this.held.delete(b.id); for (const q of was[1]) this.loose.push({ m: this.line(), a: was[0], b: q, t: 0.25, life: 1.5 }); } this.spark.delete(b.id); if (!z) continue; }
      const on = z.t < z.len, by = w.actors[z.by], P = [0, 1].map((i) => probe(b, i)); if (!P[0] || !P[1]) continue; const fire = on && Math.random() < 0.55;
      if (z.wire && by) { const a = muzzle(by); if (a) { const go = clamp(z.t / 0.07); P.forEach((p, i) => { const l = (this.pool[n++] ??= this.line()), q = a.clone().lerp(p!, go), s = a.clone().add(new THREE.Vector3(0, i ? -0.008 : 0.008, 0)); this.lay(l, s, q, 1, t, i + b.id, fire && Math.random() < 0.5 ? 1 : 0); }); this.held.set(b.id, [a, P as THREE.Vector3[]]); } }
      const s = (this.spark.get(b.id) ?? 0) - dt; if (on && s <= 0) { const p = P[Math.random() < 0.5 ? 0 : 1]!.clone(); if (z.lie > 0.6) p.set(p.x + (Math.random() - 0.5) * 0.4, p.y + 0.2 + Math.random() * 0.1, p.z + (Math.random() - 0.5) * 0.4); /* 엎드리면 침이 몸 밑에 깔린다: 등에서 튄다 */ fx.spawn("zap", p, 0.42 + Math.random() * 0.34, { roll: Math.random() * 6 }); fx.flash(p, 0x86b8ff, 1.9, 1.5 + Math.random() * 0.8, 0.05); this.spark.set(b.id, 0.06 + Math.random() * 0.13); } else this.spark.set(b.id, s);
    }
    for (; n < this.pool.length; n++) this.pool[n].visible = false;
    for (const q of this.loose) { q.t += dt; const v = Math.max(0, q.t - 0.12), d = v * v * 4.9, drop = (p: THREE.Vector3) => { const g = floor(p); return Math.max(g > -5 ? g + 0.012 : p.y - 3, p.y - d); }, a = q.a.clone(), b = q.b.clone().lerpVectors(q.a, q.b, clamp(q.t / 0.07)); b.y = drop(b); this.lay(q.m, a, b, 1 + v * 3, t, q.life, 0); (q.m.material as THREE.LineBasicMaterial).opacity = 0.9 * clamp((q.life - q.t) / 0.5); }
    this.loose = this.loose.filter((q) => { if (q.t < q.life) return true; this.root.remove(q.m); q.m.geometry.dispose(); (q.m.material as THREE.Material).dispose(); return false; });
  }
  clear(): void { for (const q of this.loose) this.root.remove(q.m); this.loose = []; this.held.clear(); for (const l of this.pool) l.visible = false; }
}
